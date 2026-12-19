"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { speak } from "@/lib/client";
import { TTS_VOICES } from "@/lib/ttsVoices";
import { Icon } from "@/components/pixel/Pixel";

/**
 * Phòng nghe thử giọng đọc Azure (tạm thời, không có trên thanh công cụ).
 * Nhóm nghe và chọn giọng xong -> mới gắn giọng đó vào toàn web.
 */
const SAMPLES = [
  { text: "口干舌燥", note: "Thành ngữ" },
  { text: "一见钟情", note: "Thành ngữ" },
  { text: "差强人意", note: "Đa âm: 差 đọc chā" },
  { text: "数见不鲜", note: "Đa âm: 数 đọc shuò" },
  { text: "他说了一整天的话，口干舌燥，连水都顾不上喝。", note: "Câu ví dụ" },
];

export default function AudioLab() {
  const { lang } = useLang();
  const zh = lang === "zh";
  const [status, setStatus] = useState<"checking" | "ready" | "nokey" | "error">("checking");
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch(`/api/tts?text=${encodeURIComponent("你好")}&voice=zh-CN-XiaoxiaoNeural`)
      .then(async (r) => {
        if (r.ok) return setStatus("ready");
        const j = await r.json().catch(() => ({}));
        setStatus(j.error === "NO_AZURE" ? "nokey" : "error");
      })
      .catch(() => setStatus("error"));
  }, []);

  const play = async (voice: string, text: string) => {
    const key = `${voice}|${text}|${slow}`;
    setPlaying(key);
    try {
      audio.current?.pause();
      const a = new Audio(`/api/tts?text=${encodeURIComponent(text)}&voice=${voice}&rate=${slow ? "slow" : "normal"}`);
      audio.current = a;
      a.onended = () => setPlaying(null);
      a.onerror = () => setPlaying(null);
      await a.play();
    } catch {
      setPlaying(null);
    }
  };

  const btn = "nb-press min-h-10 rounded-sm border-2 border-black px-3 py-1.5 text-sm font-bold text-ink shadow-[2px_2px_0_#000]";

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-8">
      <div className="content-plate mb-5 p-5">
        <h1 className="font-display text-3xl font-black text-ink">{zh ? "试听发音（Azure）" : "Nghe thử giọng đọc (Azure)"}</h1>
        <p className="mt-2 text-ink">
          {zh
            ? "逐个试听下面的声音，选好后把声音名称告诉 Claude，再正式用于全站。"
            : "Bấm nghe từng giọng với các câu mẫu (gồm cả chữ đa âm để kiểm tra đọc đúng). Chọn xong, hãy nhắn cho Claude tên giọng bạn thích — lúc đó mới gắn vào toàn web."}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={() => setSlow((s) => !s)} aria-pressed={slow} className={`${btn} ${slow ? "bg-coral" : "bg-white"}`}>
            <Icon n="hourglass" /> {slow ? (zh ? "慢速（已开）" : "Đọc chậm: BẬT") : zh ? "慢速（已关）" : "Đọc chậm: TẮT"}
          </button>
          <span
            className={`rounded-sm border-2 border-black px-3 py-1.5 text-sm font-bold ${status === "ready" ? "bg-kelp" : status === "checking" ? "bg-white" : "bg-reef text-white"}`}
          >
            {status === "ready"
              ? zh ? "Azure 已连接" : "Azure đã kết nối"
              : status === "checking"
                ? zh ? "检查中…" : "Đang kiểm tra…"
                : status === "nokey"
                  ? zh ? "尚未配置 AZURE_SPEECH_KEY" : "Chưa có AZURE_SPEECH_KEY / AZURE_SPEECH_REGION trên Vercel"
                  : zh ? "连接 Azure 失败（检查密钥和区域）" : "Không gọi được Azure (kiểm tra lại khóa và vùng)"}
          </span>
        </div>
      </div>

      <section className="water-card mb-5 rounded-sm p-5">
        <h2 className="mb-1 text-lg font-black text-ink">{zh ? "对照：当前浏览器声音" : "Để so sánh: giọng trình duyệt đang dùng"}</h2>
        <p className="mb-3 text-sm text-sea-700">{zh ? "每台设备不同" : "Mỗi máy một kiểu, có máy không có giọng tiếng Trung"}</p>
        <div className="flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button key={s.text} onClick={() => speak(s.text)} className={`${btn} bg-white font-han`}>
              <Icon n="volume" /> {s.text.length > 8 ? s.text.slice(0, 8) + "…" : s.text}
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        {TTS_VOICES.map((v) => (
          <section key={v.id} className="water-card rounded-sm p-5">
            <h2 className="text-lg font-black text-ink">{zh ? v.zh : v.vi}</h2>
            <p className="mb-3 font-mono text-xs text-sea-700">{v.id}</p>
            <div className="flex flex-col gap-2">
              {SAMPLES.map((s) => {
                const on = playing === `${v.id}|${s.text}|${slow}`;
                return (
                  <button
                    key={s.text}
                    disabled={status !== "ready"}
                    onClick={() => play(v.id, s.text)}
                    className={`${btn} flex items-center gap-2 text-left disabled:opacity-50 ${on ? "bg-buoy" : "bg-white"}`}
                  >
                    <Icon n={on ? "volume" : "play"} />
                    <span className="font-han min-w-0 flex-1 truncate text-base">{s.text}</span>
                    <span className="shrink-0 text-xs font-semibold text-sea-700">{s.note}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
