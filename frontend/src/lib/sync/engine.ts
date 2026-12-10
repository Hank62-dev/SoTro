import { SYNC_PAYLOAD_FORMAT } from "@/config/constants";
import { ApiError, api, type SyncPullResult } from "@/lib/api-client";
import { db } from "@/lib/db";
import { getDeviceId } from "@/lib/device";
import { getDeviceSettings, patchDeviceSettings } from "@/lib/repo";
import { decrypt, deriveKey, encrypt, fromBase64, newKeyParams, toBase64, WrongPassphraseError } from "@/lib/sync/crypto";
import { mergePayloads, samePayload, type SyncPayload } from "@/lib/sync/merge";

/**
 * Bộ đồng bộ: kéo bản trên mây → giải mã → gộp với dữ liệu trên máy → mã hoá → đẩy lên.
 * Server từ chối ghi nếu bản trên mây đã đổi kể từ lúc kéo (409) → kéo lại và gộp tiếp.
 */

export type SyncPhase =
  | "off" // chưa bật (hoặc không phải Pro)
  | "idle"
  | "syncing"
  | "locked" // cần nhập lại mật khẩu (VD: máy khác đã đổi mật khẩu đồng bộ)
  | "error";

export interface SyncStatus {
  phase: SyncPhase;
  lastSyncedAt?: number;
  error?: string;
}

const MAX_CONFLICT_RETRIES = 3;

// ---------- Trạng thái cho UI (useSyncExternalStore) ----------
let status: SyncStatus = { phase: "off" };
const listeners = new Set<() => void>();

function setStatus(next: SyncStatus) {
  status = next;
  listeners.forEach((l) => l());
}

export const syncStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  getSnapshot: () => status,
};

// ---------- Đọc/ghi dữ liệu trên máy ----------
async function readLocal(): Promise<SyncPayload> {
  return {
    format: SYNC_PAYLOAD_FORMAT,
    houses: await db.houses.toArray(),
    rooms: await db.rooms.toArray(),
    invoices: await db.invoices.toArray(),
    tombstones: await db.tombstones.toArray(),
  };
}

/** Gộp `remote` vào IndexedDB trong một transaction; trả về bản đã gộp. */
async function mergeIntoLocal(remote: SyncPayload | null): Promise<SyncPayload> {
  return db.transaction("rw", [db.houses, db.rooms, db.invoices, db.tombstones], async () => {
    const local = await readLocal();
    if (!remote) return mergePayloads(local, local, SYNC_PAYLOAD_FORMAT);
    const merged = mergePayloads(local, remote, SYNC_PAYLOAD_FORMAT);

    const keep = <T extends { id: string }>(rows: T[]) => new Set(rows.map((r) => r.id));
    const removed = <T extends { id: string }>(before: T[], after: T[]) => {
      const ids = keep(after);
      return before.filter((r) => !ids.has(r.id)).map((r) => r.id);
    };
    await db.invoices.bulkDelete(removed(local.invoices, merged.invoices));
    await db.rooms.bulkDelete(removed(local.rooms, merged.rooms));
    await db.houses.bulkDelete(removed(local.houses, merged.houses));
    await db.houses.bulkPut(merged.houses);
    await db.rooms.bulkPut(merged.rooms);
    await db.invoices.bulkPut(merged.invoices);
    await db.tombstones.bulkPut(merged.tombstones);
    return merged;
  });
}

function parsePayload(json: string): SyncPayload {
  const data = JSON.parse(json) as SyncPayload;
  if (typeof data !== "object" || data.format > SYNC_PAYLOAD_FORMAT)
    throw new Error("Dữ liệu trên mây được tạo bởi phiên bản app mới hơn. Hãy cập nhật app (tải lại trang).");
  return data;
}

async function credentials() {
  const settings = await getDeviceSettings();
  if (!settings.isPro || !settings.licenseKey) return null;
  return { settings, licenseKey: settings.licenseKey, deviceId: getDeviceId() };
}

// ---------- Đồng bộ ----------
let running: Promise<void> | null = null;
let rerun = false;

/** Chạy một lượt đồng bộ. Gọi chồng nhau → gộp thành một lượt chạy thêm sau lượt hiện tại. */
export function syncNow(): Promise<void> {
  if (running) {
    rerun = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        rerun = false;
        await syncOnce();
      } while (rerun);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncOnce() {
  const cred = await credentials();
  if (!cred || !cred.settings.sync) return setStatus({ phase: "off" });
  const keyRecord = await db.secrets.get("sync");
  if (!keyRecord) return setStatus({ phase: "locked", lastSyncedAt: cred.settings.sync.lastSyncedAt });

  setStatus({ ...status, phase: "syncing", error: undefined });
  try {
    for (let attempt = 0; attempt < MAX_CONFLICT_RETRIES; attempt++) {
      const remote = await api.syncPull(cred.licenseKey, cred.deviceId);

      let remotePayload: SyncPayload | null = null;
      if (remote.version > 0) {
        // Máy khác đã tạo lại bản đồng bộ với mật khẩu mới → khoá cũ không dùng được nữa.
        if (remote.keyParams !== keyRecord.keyParams) {
          await db.secrets.delete("sync");
          return setStatus({ phase: "locked", lastSyncedAt: cred.settings.sync.lastSyncedAt });
        }
        remotePayload = parsePayload(await decrypt(keyRecord.key, keyRecord.keyParams, fromBase64(remote.ciphertext!)));
      }

      const merged = await mergeIntoLocal(remotePayload);
      let version = remote.version;
      if (!remotePayload || !samePayload(merged, remotePayload)) {
        try {
          version = (await push(cred, keyRecord.key, keyRecord.keyParams, remote.version, merged)).version;
        } catch (e) {
          if (e instanceof ApiError && e.code === "sync_conflict") continue; // máy khác vừa ghi → kéo lại
          throw e;
        }
      }

      const lastSyncedAt = Date.now();
      await patchDeviceSettings({ sync: { keyParams: keyRecord.keyParams, version, lastSyncedAt } });
      return setStatus({ phase: "idle", lastSyncedAt });
    }
    throw new Error("Dữ liệu đang được sửa liên tục trên máy khác, sẽ thử lại sau");
  } catch (e) {
    if (e instanceof WrongPassphraseError) {
      await db.secrets.delete("sync");
      return setStatus({ phase: "locked", lastSyncedAt: cred.settings.sync.lastSyncedAt });
    }
    setStatus({ phase: "error", lastSyncedAt: cred.settings.sync.lastSyncedAt, error: (e as Error).message });
  }
}

async function push(
  cred: { licenseKey: string; deviceId: string },
  key: CryptoKey,
  keyParams: string,
  baseVersion: number,
  payload: SyncPayload,
) {
  const ciphertext = await encrypt(key, keyParams, JSON.stringify(payload));
  return api.syncPush({ ...cred, baseVersion, keyParams, ciphertext: toBase64(ciphertext) });
}

// ---------- Bật / tắt đồng bộ ----------
/** Xem trên mây đã có bản đồng bộ của mã Pro này chưa (để biết hỏi "tạo mật khẩu" hay "nhập mật khẩu"). */
export async function inspectCloud(): Promise<SyncPullResult> {
  const cred = await credentials();
  if (!cred) throw new Error("Đồng bộ là tính năng bản Pro");
  return api.syncPull(cred.licenseKey, cred.deviceId);
}

async function saveKeyAndSync(key: CryptoKey, keyParams: string, version: number) {
  await db.secrets.put({ id: "sync", key, keyParams });
  await patchDeviceSettings({ sync: { keyParams, version } });
  await syncNow();
}

/** Máy đầu tiên: tạo mật khẩu đồng bộ và đẩy dữ liệu trên máy lên. */
export async function createVault(passphrase: string) {
  const keyParams = newKeyParams();
  await saveKeyAndSync(await deriveKey(passphrase, keyParams), keyParams, 0);
}

/** Máy tiếp theo: nhập mật khẩu đã tạo trên máy khác; dữ liệu hai bên được gộp lại. */
export async function joinVault(passphrase: string, remote: SyncPullResult) {
  if (!remote.keyParams || !remote.ciphertext) throw new Error("Chưa có dữ liệu đồng bộ trên mây");
  const key = await deriveKey(passphrase, remote.keyParams);
  await decrypt(key, remote.keyParams, fromBase64(remote.ciphertext)); // sai mật khẩu → WrongPassphraseError
  await saveKeyAndSync(key, remote.keyParams, remote.version);
}

/**
 * Quên mật khẩu: tạo lại bản trên mây từ dữ liệu của máy này với mật khẩu mới.
 * Dữ liệu chỉ có trên mây (chưa về máy này) sẽ mất; các máy khác phải nhập mật khẩu mới.
 */
export async function resetVault(passphrase: string) {
  const cred = await credentials();
  if (!cred) throw new Error("Đồng bộ là tính năng bản Pro");
  const keyParams = newKeyParams();
  const key = await deriveKey(passphrase, keyParams);
  const remote = await api.syncPull(cred.licenseKey, cred.deviceId);
  const pushed = await push(cred, key, keyParams, remote.version, await mergeIntoLocal(null));
  await saveKeyAndSync(key, keyParams, pushed.version);
}

/** Tắt đồng bộ trên máy này: xoá khoá, giữ nguyên dữ liệu trên máy và trên mây. */
export async function disableSync() {
  await db.secrets.delete("sync");
  await patchDeviceSettings({ sync: undefined });
  setStatus({ phase: "off" });
}
