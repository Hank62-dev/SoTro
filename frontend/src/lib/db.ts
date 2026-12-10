import Dexie, { type Table } from "dexie";
import { DB_NAME, SETTINGS_ID } from "@/config/constants";
import type { BankCache, DeviceSettings, House, Invoice, Room, SyncKeyRecord, Tombstone } from "@/types";

export class RentBillDB extends Dexie {
  settings!: Table<DeviceSettings, string>;
  houses!: Table<House, string>;
  rooms!: Table<Room, string>;
  invoices!: Table<Invoice, string>;
  tombstones!: Table<Tombstone, string>;
  secrets!: Table<SyncKeyRecord, string>;
  cache!: Table<BankCache, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      settings: "id",
      rooms: "id, roomCode, sortOrder",
      invoices: "id, roomId, billingMonth, status, [roomId+billingMonth]",
    });
    // v2: cache danh sách ngân hàng để dùng offline
    this.version(2).stores({ cache: "id" });
    // v3: nhiều nhà trọ + đồng bộ đám mây
    this.version(3)
      .stores({
        houses: "id, sortOrder",
        rooms: "id, roomCode, sortOrder, houseId",
        invoices: "id, roomId, billingMonth, status, [roomId+billingMonth], [houseId+billingMonth]",
        tombstones: "id",
        secrets: "id",
      })
      .upgrade(async (tx) => {
        // Bản cũ: "settings" chứa luôn thông tin nhà trọ → tách thành 1 House + cấu hình thiết bị.
        const now = Date.now();
        const legacy = (await tx.table("settings").get(SETTINGS_ID)) as
          | (Omit<House, "id" | "sortOrder" | "createdAt" | "updatedAt"> & { isPro?: boolean; licenseKey?: string })
          | undefined;
        const hasRooms = (await tx.table("rooms").count()) > 0;

        let houseId: string | undefined;
        if (legacy?.houseName !== undefined || hasRooms) {
          houseId = crypto.randomUUID();
          const { isPro, licenseKey, ...rest } = legacy ?? {};
          const house: House = {
            houseName: "Nhà trọ",
            bankBin: "",
            bankShortName: "",
            accountNumber: "",
            accountName: "",
            defaultElecPrice: 0,
            defaultWaterPrice: 0,
            defaultServiceFee: 0,
            footerNote: "",
            ...(rest as Partial<House>),
            id: houseId,
            sortOrder: 1,
            createdAt: now,
            updatedAt: now,
          };
          await tx.table("houses").add(house);
          await tx.table("settings").put({ id: SETTINGS_ID, isPro: !!isPro, licenseKey, activeHouseId: houseId } satisfies DeviceSettings);
        }

        await tx.table("rooms").toCollection().modify((r: Room) => {
          r.houseId = houseId!;
          r.updatedAt = r.createdAt ?? now;
        });
        await tx.table("invoices").toCollection().modify((i: Invoice) => {
          i.houseId = houseId!;
          i.updatedAt = i.paidAt ?? i.createdAt ?? now;
        });
      });
  }
}

export const db = new RentBillDB();
