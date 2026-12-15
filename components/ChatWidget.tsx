"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { copyText } from "@/lib/client";
import { useApp } from "./AppProvider";
import { Dolphin, OctoMascot } from "./Decor";
import RichText from "./RichText";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

export default function ChatWidget() {
  const pathname = usePathname();
  const { t } = useLang();
  const { chatIdiom, setChatIdiom, chatRequest, toast, user } = useApp();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Giữ lịch sử chat trong phiên (không mất khi chuyển trang)
  useEffect(() => {
    try {
      const s = sessionStorage.getItem("chengyu:chat");
      if (s) setMessages(JSON.parse(s));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem("chengyu:chat", JSON.stringify(messages.slice(-30)));
    } catch {}
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, open]);

  useEffect(() => {
    if (!chatRequest) return;
    setOpen(true);
    if (chatRequest.text) setInput(chatRequest.text);
    setTimeout(() => inputRef.current?.focus(), 150);
  }, [chatRequest]);

  if (pathname === "/login" || pathname === "/signup" || !user) return null;

  const send = async (textArg?: string) => {
    const text = (textArg ?? input).trim();
    if (!text || busy) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages([...next, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next, idiomId: chatIdiom?.id }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMessages([...next, { role: "assistant", content: acc }]);
      }
      if (!acc) setMessages([...next, { role: "assistant", content: "…" }]);
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setMessages([...next, { role: "assistant", content: "⚠️ " + t("toast.error") }]);
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const quick = [t("chat.q1"), t("chat.q2"), t("chat.q3"), t("chat.q4")];
  const quickFill = (q: string) => {
    const name = chatIdiom?.hanzi;
    if (q === t("chat.q1")) setInput(name ? `Phân biệt ${name} với thành ngữ gần nghĩa của nó` : "Phân biệt 画蛇添足 và 多此一举");
    else if (q === t("chat.q2")) send(name ? `Cho mình 3 ví dụ với ${name} (kèm pinyin và dịch)` : "Cho mình ví dụ với thành ngữ 守株待兔");
    else if (q === t("chat.q3")) setInput(`Kiểm tra giúp mình câu này: `);
    else send(name ? `Kể điển tích của ${name}` : "Kể điển tích của thành ngữ 画蛇添足");
    inputRef.current?.focus();
  };

  return (
    <>
      {/* 2 nút nổi xếp dọc: bong bóng chat + linh vật */}
      <div className={`fixed bottom-5 right-4 z-[90] flex flex-col items-center gap-3 transition ${open ? "pointer-events-none scale-75 opacity-0" : ""}`}>
        <button
          onClick={() => setOpen(true)}
          aria-label="Mở chat AI"
          className="wave-hover relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-sea-500 to-sea-700 text-2xl text-white shadow-xl ring-4 ring-white"
        >
          💬
          <span className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-coral ring-2 ring-white" />
        </button>
        <button
          onClick={() => setOpen(true)}
          aria-label="Cá Heo AI"
          className="wave-hover animate-float relative h-16 w-16 rounded-full bg-gradient-to-br from-fuchsia-100 to-sea-100 p-1 shadow-xl ring-4 ring-white"
        >
          <OctoMascot className="h-full w-full" />
          <span className="ai-badge absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-1.5 text-[10px] font-bold">24/7</span>
        </button>
      </div>

      {open && (
        <section
          aria-label={t("chat.title")}
          className="animate-pop fixed inset-x-2 bottom-2 z-[95] flex h-[78vh] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-sea-200 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[600px] sm:w-[400px]"
        >
          <header className="relative flex items-center gap-3 bg-gradient-to-r from-sea-600 to-cyan-500 px-4 py-3 text-white">
            <div className="h-11 w-11 rounded-full bg-white/90 p-1">
              <OctoMascot className="h-full w-full" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{t("chat.title")}</p>
              <p className="truncate text-xs text-white/85">
                {chatIdiom ? (
                  <>
                    {t("chat.ctx")}: <span className="font-han font-bold">{chatIdiom.hanzi}</span>{" "}
                    <button className="underline" onClick={() => setChatIdiom(null)}>✕</button>
                  </>
                ) : (
                  "Gemini · 成语之洋"
                )}
              </p>
            </div>
            <button title={t("chat.clear")} onClick={() => { abortRef.current?.abort(); setMessages([]); }} className="rounded-full p-2 hover:bg-white/20">🧽</button>
            <button title="Thu nhỏ" onClick={() => setOpen(false)} className="rounded-full p-2 text-lg leading-none hover:bg-white/20">—</button>
          </header>

          <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-gradient-to-b from-sea-50 to-white px-3 py-4 text-sm">
            <div className="flex gap-2">
              <Dolphin className="h-8 w-10 shrink-0" />
              <div className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sea-900 shadow-sm ring-1 ring-sea-100">{t("chat.hello")}</div>
            </div>
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-gradient-to-br from-sea-500 to-sea-700 px-3 py-2 text-white shadow">{m.content}</div>
                </div>
              ) : (
                <div key={i} className="group flex gap-2">
                  <Dolphin className="h-8 w-10 shrink-0" />
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3 py-2 leading-relaxed text-sea-900 shadow-sm ring-1 ring-sea-100">
                    {m.content ? (
                      <>
                        <RichText text={m.content} />
                        {!(busy && i === messages.length - 1) && (
                          <button
                            onClick={async () => { if (await copyText(m.content)) toast(t("toast.copied")); }}
                            className="mt-1 text-xs font-semibold text-sea-600 hover:underline"
                          >
                            📋 {t("chat.copy")}
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="flex items-center gap-1 text-sea-600">
                        {t("chat.typing")}
                        {[0, 1, 2].map((d) => (
                          <span key={d} className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-sea-500" style={{ animationDelay: `${d * 0.15}s` }} />
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              )
            )}
            <div ref={endRef} />
          </div>

          <div className="scrollbar-thin flex gap-2 overflow-x-auto border-t border-sea-100 bg-white px-3 py-2">
            {quick.map((q) => (
              <button key={q} onClick={() => quickFill(q)} disabled={busy} className="shrink-0 rounded-full bg-sea-100 px-3 py-1 text-xs font-semibold text-sea-700 hover:bg-sea-200 disabled:opacity-50">
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); send(); }}
            className="flex items-end gap-2 bg-white px-3 pb-3"
          >
            <textarea
              ref={inputRef}
              value={input}
              rows={1}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
              placeholder={t("chat.ph")}
              className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-sea-200 bg-sea-50 px-3 py-2.5 text-sm outline-none focus:border-sea-500 focus:ring-2 focus:ring-sea-200"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Gửi"
              className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-coral to-coral-dark text-white shadow-md transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12c3-3 5-3 8 0s5 3 8 0" />
                <path d="M14 6l6 6-6 6" />
              </svg>
            </button>
          </form>
        </section>
      )}
    </>
  );
}
