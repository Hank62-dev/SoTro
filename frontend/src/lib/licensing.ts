import { api } from "@/lib/api-client";
import { getDeviceId } from "@/lib/device";
import { activatePro } from "@/lib/repo";

/** Kích hoạt mã Pro cho thiết bị này với server rồi lưu lại trên máy. */
export async function activateLicenseOnThisDevice(licenseKey: string) {
  const normalized = licenseKey.trim().toUpperCase();
  const result = await api.activateLicense(normalized, getDeviceId());
  await activatePro(normalized);
  return result;
}
