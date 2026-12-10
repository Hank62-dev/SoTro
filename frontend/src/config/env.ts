import { z } from "zod";

/**
 * Cấu hình phía client, đọc từ biến môi trường NEXT_PUBLIC_* (xem .env.example).
 * Next.js chỉ inline được khi tham chiếu tĩnh `process.env.NEXT_PUBLIC_X`, nên phải liệt kê từng biến.
 * Thiếu/sai biến → ném lỗi ngay khi khởi động thay vì chạy với giá trị mặc định ngầm.
 */
const schema = z.object({
  appName: z.string().min(1),
  appShortName: z.string().min(1),
  appDescription: z.string().min(1),
  watermarkText: z.string().min(1),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  apiBaseUrl: z.url(),
  orderPollIntervalMs: z.coerce.number().int().min(1000),
  freeRoomLimit: z.coerce.number().int().min(1),
  // Các biến thêm sau có mặc định để bản deploy cũ không hỏng khi chưa khai báo.
  freeHouseLimit: z.coerce.number().int().min(1).default(1),
  /** Số vòng PBKDF2 khi tạo bản đồng bộ MỚI (bản cũ giữ số vòng đã lưu trong keyParams). */
  syncKdfIterations: z.coerce.number().int().min(100_000).default(600_000),
  syncDebounceMs: z.coerce.number().int().min(500).default(2000),
  /** Chu kỳ kéo dữ liệu từ máy khác khi app đang mở. */
  syncPollIntervalMs: z.coerce.number().int().min(5000).default(30_000),
  syncMinPassphraseLength: z.coerce.number().int().min(6).default(8),
  vietqrBanksApiUrl: z.url(),
  vietqrImageBaseUrl: z.url(),
  vietqrTemplate: z.string().min(1),
  vietqrImageFormat: z.enum(["svg", "png", "jpg"]),
  banksCacheHours: z.coerce.number().positive(),
  transferNoteMaxLength: z.coerce.number().int().min(10).max(50),
  receiptWidthPx: z.coerce.number().int().min(320).max(800),
  receiptPixelRatio: z.coerce.number().min(1).max(4),
});

const parsed = schema.safeParse({
  appName: process.env.NEXT_PUBLIC_APP_NAME,
  appShortName: process.env.NEXT_PUBLIC_APP_SHORT_NAME,
  appDescription: process.env.NEXT_PUBLIC_APP_DESCRIPTION,
  watermarkText: process.env.NEXT_PUBLIC_WATERMARK_TEXT,
  themeColor: process.env.NEXT_PUBLIC_THEME_COLOR,
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL,
  orderPollIntervalMs: process.env.NEXT_PUBLIC_ORDER_POLL_INTERVAL_MS,
  freeRoomLimit: process.env.NEXT_PUBLIC_FREE_ROOM_LIMIT,
  freeHouseLimit: process.env.NEXT_PUBLIC_FREE_HOUSE_LIMIT,
  syncKdfIterations: process.env.NEXT_PUBLIC_SYNC_KDF_ITERATIONS,
  syncDebounceMs: process.env.NEXT_PUBLIC_SYNC_DEBOUNCE_MS,
  syncPollIntervalMs: process.env.NEXT_PUBLIC_SYNC_POLL_INTERVAL_MS,
  syncMinPassphraseLength: process.env.NEXT_PUBLIC_SYNC_MIN_PASSPHRASE_LENGTH,
  vietqrBanksApiUrl: process.env.NEXT_PUBLIC_VIETQR_BANKS_API_URL,
  vietqrImageBaseUrl: process.env.NEXT_PUBLIC_VIETQR_IMAGE_BASE_URL,
  vietqrTemplate: process.env.NEXT_PUBLIC_VIETQR_TEMPLATE,
  vietqrImageFormat: process.env.NEXT_PUBLIC_VIETQR_IMAGE_FORMAT,
  banksCacheHours: process.env.NEXT_PUBLIC_BANKS_CACHE_HOURS,
  transferNoteMaxLength: process.env.NEXT_PUBLIC_TRANSFER_NOTE_MAX_LENGTH,
  receiptWidthPx: process.env.NEXT_PUBLIC_RECEIPT_WIDTH_PX,
  receiptPixelRatio: process.env.NEXT_PUBLIC_RECEIPT_PIXEL_RATIO,
});

if (!parsed.success) {
  throw new Error(
    `Cấu hình môi trường không hợp lệ (xem .env.example):\n${z.prettifyError(parsed.error)}`,
  );
}

export const env = parsed.data;
