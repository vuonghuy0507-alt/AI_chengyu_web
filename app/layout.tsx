import type { Metadata, Viewport } from "next";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/playfair-display/900.css";
import "@fontsource/noto-serif-sc/500.css";
import "@fontsource/noto-serif-sc/900.css";
import "./globals.css";
import AppProvider from "@/components/AppProvider";
import Navbar from "@/components/Navbar";
import ChatWidget from "@/components/ChatWidget";

export const metadata: Metadata = {
  title: "成语之洋 · Đại dương thành ngữ tiếng Trung",
  description: "Tra cứu, lưu flashcard, luyện tập và hỏi AI 24/7 về thành ngữ tiếng Trung cho người Việt.",
};

export const viewport: Viewport = {
  themeColor: "#0288d1",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="antialiased">
        <AppProvider>
          <Navbar />
          <main className="relative">{children}</main>
          <ChatWidget />
        </AppProvider>
      </body>
    </html>
  );
}
