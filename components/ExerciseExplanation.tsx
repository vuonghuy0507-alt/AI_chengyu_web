"use client";

import type { ReactNode } from "react";
import { useLang } from "@/lib/i18n";

import { Icon } from "@/components/pixel/Pixel";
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
    <div className={`animate-pop mt-3 rounded-sm p-4 ring-2 ${isCorrect ? "bg-emerald-50 ring-black" : "bg-red-50 ring-black"}`}>
      <p className={`mb-2 font-black ${isCorrect ? "text-emerald-700" : "text-red-700"}`}>{isCorrect ? <><Icon n="check" /> {t("ex.correct")}</> : <><Icon n="close" /> {t("ex.wrong")}</>}</p>
      <div className="space-y-1 rounded-sm bg-white p-3 border-2 border-black">
        {hanzi && (
          <p>
            <span className="text-xs font-bold text-deep">{t("ex.answer")}: </span>
            <span className="font-han text-2xl font-bold tracking-[0.06em] text-sea-900">{hanzi}</span>
          </p>
        )}
        {pinyin && <p className="font-semibold text-sea-700">{pinyin}</p>}
        <p className={`text-sea-900 ${zh ? "font-han" : ""}`}>{text || <span className="italic text-deep">{t("ex.noExplain")}</span>}</p>
        {extra}
      </div>
    </div>
  );
}
