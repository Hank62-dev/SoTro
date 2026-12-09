import { DEVICE_ID_STORAGE_KEY } from "@/config/constants";

/** DeviceId cố định cho mỗi trình duyệt/thiết bị, dùng để gắn License. */
export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
  }
  return id;
}
