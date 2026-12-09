import { z } from "zod";
import { ORDER_STATUS } from "@/config/constants";
import { env } from "@/config/env";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const errorSchema = z.object({ code: z.string(), message: z.string() });

async function request<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${env.apiBaseUrl.replace(/\/+$/, "")}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError(0, "network", "Không kết nối được máy chủ. Kiểm tra mạng và thử lại.");
  }

  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = errorSchema.safeParse(body);
    if (res.status === 429) throw new ApiError(429, "rate_limited", "Thao tác quá nhanh, vui lòng đợi 1 phút.");
    throw new ApiError(res.status, parsed.data?.code ?? "unknown", parsed.data?.message ?? "Có lỗi xảy ra, thử lại sau.");
  }
  return schema.parse(body);
}

const planSchema = z.object({ proPriceVnd: z.number(), maxDevicesPerKey: z.number() });

const createOrderSchema = z.object({
  orderCode: z.string(),
  expiresAt: z.string(),
  payment: z.object({
    bankBin: z.string(),
    bankName: z.string(),
    accountNumber: z.string(),
    accountName: z.string(),
    amount: z.number(),
    transferContent: z.string(),
    qrImageUrl: z.string(),
  }),
});
export type CreateOrderResult = z.infer<typeof createOrderSchema>;

const orderStatusSchema = z.object({
  orderCode: z.string(),
  status: z.enum([ORDER_STATUS.PENDING, ORDER_STATUS.PAID, ORDER_STATUS.EXPIRED]),
  licenseKey: z.string().nullable(),
});

const activateSchema = z.object({ activated: z.boolean(), devicesUsed: z.number(), maxDevices: z.number() });

export const api = {
  getProPlan: () => request("/api/plans/pro", planSchema),
  createOrder: (deviceId: string) =>
    request("/api/orders", createOrderSchema, { method: "POST", body: JSON.stringify({ deviceId }) }),
  getOrderStatus: (orderCode: string, deviceId: string) =>
    request(
      `/api/orders/${encodeURIComponent(orderCode)}/status?deviceId=${encodeURIComponent(deviceId)}`,
      orderStatusSchema,
    ),
  activateLicense: (licenseKey: string, deviceId: string) =>
    request("/api/licenses/activate", activateSchema, {
      method: "POST",
      body: JSON.stringify({ licenseKey, deviceId }),
    }),
};
