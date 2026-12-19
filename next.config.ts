import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Đưa dữ liệu nét chữ (hanzi-writer-data) vào serverless function khi deploy Vercel
  outputFileTracingIncludes: {
    "/api/strokes/[char]": ["./node_modules/hanzi-writer-data/*.json"],
  },
  serverExternalPackages: ["opencc-js", "hanviet-pinyin-words"],
};

export default nextConfig;
