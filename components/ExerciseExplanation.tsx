"use client";

import type { ReactNode } from "react";
import { useLang } from "@/lib/i18n";

/**
 * #29 — Khối giải thích sau khi "Kiểm tra", dùng chung cho MỌI dạng bài tập (kể cả dạng thêm sau này).
 * Nhận cả 2 bản (vi/zh) và CHỈ hiển thị đúng ngôn ngữ giao diện đang chọn — không hiển thị song song.
 * Thiếu bản đúng ngôn ngữ -> báo "Chưa có giải thích bằng ngôn ngữ này" thay vì trộn ngôn ngữ khác.
 */
export default function ExerciseExplanation({
  isCorrect,
  hanzi,
  pinyin,
  explanationVi,
  explanationZh,
  extraVi,
  extraZh,
}: {
  isCorrect: boolean;
  hanzi?: string;
  pinyin?: string;
  explanationVi?: string;
  explanationZh?: string;
  /** Nội dung phụ (ví dụ, câu dịch) theo từng ngôn ngữ */
  extraVi?: ReactNode;
  extraZh?: ReactNode;
}) {
  const { t, lang } = useLang();
  const zh = lang === "zh";
  const text = (zh ? explanationZh : explanationVi)?.trim();
  const extra = zh ? extraZh : extraVi;
  return (
    <div className={`animate-pop mt-3 rounded-2xl p-4 ring-2 ${isCorrect ? "bg-emerald-50 ring-emerald-300" : "bg-red-50 ring-red-300"}`}>
      <p className={`mb-2 font-black ${isCorrect ? "text-emerald-600" : "text-red-600"}`}>{isCorrect ? `✅ ${t("ex.correct")}` : `❌ ${t("ex.wrong")}`}</p>
      <div className="space-y-1 rounded-xl bg-white/90 p-3">
        {hanzi && (
          <p>
            <span className="text-xs font-bold text-sea-600">{t("ex.answer")}: </span>
            <span className="font-han text-2xl font-black tracking-widest text-sea-900">{hanzi}</span>
          </p>
        )}
        {pinyin && <p className="font-semibold text-sea-700">{pinyin}</p>}
        <p className={`text-sea-900 ${zh ? "font-han" : ""}`}>{text || <span className="italic text-sea-600">{t("ex.noExplain")}</span>}</p>
        {extra}
      </div>
    </div>
  );
}
