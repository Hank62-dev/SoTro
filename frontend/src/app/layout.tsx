import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { SerwistProvider } from "@serwist/turbopack/react";
import { ThemeProvider } from "next-themes";
import { BottomNav } from "@/components/layout/bottom-nav";
import { SyncProvider } from "@/components/sync/sync-provider";
import { Toaster } from "@/components/ui/sonner";
import { env } from "@/config/env";
import "./globals.css";

// Be Vietnam Pro: thiết kế riêng cho tiếng Việt, dấu rõ, dễ đọc với người lớn tuổi.
const font = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  applicationName: env.appName,
  title: { default: env.appName, template: `%s · ${env.appName}` },
  description: env.appDescription,
  appleWebApp: { capable: true, statusBarStyle: "default", title: env.appShortName },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: env.themeColor,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: next-themes gắn class "dark" lên <html> trước khi React hydrate.
    <html lang="vi" className={`${font.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <SerwistProvider swUrl="/serwist/sw.js">{children}</SerwistProvider>
          <BottomNav />
          <SyncProvider />
          <Toaster position="top-center" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
