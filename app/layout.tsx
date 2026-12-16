import type { Metadata, Viewport } from "next";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/playfair-display/900.css";
import "@fontsource/noto-sans-sc/400.css";
import "@fontsource/noto-sans-sc/700.css";
import "@fontsource/noto-sans-sc/900.css";
import "./globals.css";
import AppProvider, { PageShell } from "@/components/AppProvider";
import OceanBackground from "@/components/ocean/OceanBackground";
import Navbar from "@/components/Navbar";
import ChatWidget from "@/components/ChatWidget";

export const metadata: Metadata = {
  title: "成语之洋 · Đại dương thành ngữ tiếng Trung",
  description: "Tra cứu, lưu thẻ ôn tập, luyện tập và hỏi Bác ngư dân biết tuốt về thành ngữ tiếng Trung cho người Việt.",
};

export const viewport: Viewport = {
  themeColor: "#0369A1",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="antialiased">
        <AppProvider>
          <OceanBackground />
          <Navbar />
          <main className="relative">
            <PageShell>{children}</PageShell>
          </main>
          <ChatWidget />
        </AppProvider>
      </body>
    </html>
  );
}
