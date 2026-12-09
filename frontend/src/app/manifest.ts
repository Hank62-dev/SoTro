import type { MetadataRoute } from "next";
import { env } from "@/config/env";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: env.appName,
    short_name: env.appShortName,
    description: env.appDescription,
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "vi",
    background_color: "#ffffff",
    theme_color: env.themeColor,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
