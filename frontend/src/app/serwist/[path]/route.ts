import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

// Revision cho trang offline: dùng commit hiện tại, fallback UUID.
const revision = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() || crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  additionalPrecacheEntries: [
    { url: "/~offline", revision },
    // Các trang chính được precache để mở app offline (ở tầng hầm mất sóng).
    { url: "/", revision },
    { url: "/settings", revision },
    { url: "/backup", revision },
  ],
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
});
