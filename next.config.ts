import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Đưa dữ liệu nét chữ (hanzi-writer-data) vào serverless function khi deploy Vercel
  outputFileTracingIncludes: {
    "/api/strokes/[char]": ["./node_modules/hanzi-writer-data/*.json"],
    // Giọng đọc Kokoro: mô hình (chuẩn bị lúc build) + thư viện gốc của sherpa-onnx
    "/api/tts": ["./tts-model/**/*", "./node_modules/sherpa-onnx-node/**/*", "./node_modules/sherpa-onnx-linux-x64/**/*"],
  },
  serverExternalPackages: ["opencc-js", "hanviet-pinyin-words", "sherpa-onnx-node"],
};

export default nextConfig;
