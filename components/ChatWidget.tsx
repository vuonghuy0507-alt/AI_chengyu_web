"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { copyText } from "@/lib/client";
import { useApp } from "./AppProvider";
import FisherAvatar from "./ocean/FisherAvatar";
import { detectReplyLang } from "@/lib/langdetect";
import RichText from "./RichText";

import { Icon } from "@/components/pixel/Pixel";
interface Msg {
  role: "user" | "assistant";
  content: string;
}

export default function ChatWidget() {
  const pathname = usePathname();
  const { t, lang } = useLang();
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

  if (["/login", "/signup", "/reset-password", "/terms", "/privacy"].includes(pathname) || !user) return null;
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const replyLang = detectReplyLang(input || lastUser?.content || "", lang).lang;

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
        body: JSON.stringify({ messages: next, idiomId: chatIdiom?.id, uiLang: lang }),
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
    const name = chatIdiom?.hanzi || "画蛇添足";
    if (q === t("chat.q1")) setInput(t("chat.p1").replace("{w}", name));
    else if (q === t("chat.q2")) send(t("chat.p2").replace("{w}", name));
    else if (q === t("chat.q3")) setInput(t("chat.p3"));
    else send(t("chat.p4").replace("{w}", name));
    inputRef.current?.focus();
  };


  return (
    <>
      {/* MỘT nút chat duy nhất: bác ngư dân */}
      <button
        onClick={() => setOpen(true)}
        aria-label={t("chat.title")}
        title={t("chat.title")}
        className={`nb-press fixed bottom-5 right-4 z-[90] h-16 w-16 rounded-full border-3 border-black bg-sky-300 shadow-[4px_4px_0_#000] ${open ? "pointer-events-none opacity-0" : "animate-float"}`}
      >
        <FisherAvatar className="h-full w-full" />
        <span className="animate-blink absolute -right-0.5 -top-0.5 h-4 w-4 rounded-full border-2 border-black bg-coral" />
      </button>

      {open && (
        <section
          aria-label={t("chat.title")}
          className="animate-pop fixed inset-x-2 bottom-2 z-[95] flex h-[78vh] flex-col overflow-hidden rounded-sm border-3 border-black bg-white shadow-[6px_6px_0_#000] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[600px] sm:w-[400px]"
        >
          <header className="relative flex items-center gap-3 border-b-3 border-black bg-deep px-4 py-3 text-white">
            <div className="h-11 w-11 overflow-hidden rounded-full border-2 border-black bg-sky-300">
              <FisherAvatar className="h-full w-full" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{t("chat.title")}</p>
              <p className="truncate text-xs text-secondary">
                {chatIdiom ? (
                  <>
                    {t("chat.ctx")}: <span className="font-han font-bold">{chatIdiom.hanzi}</span>{" "}
                    <button className="align-middle" onClick={() => setChatIdiom(null)}><Icon n="close" title="×" /></button>
                  </>
                ) : (
                  <>{t("chat.replyIn")}: {replyLang === "zh" ? t("lang.zh") : t("lang.vi")}</>
                )}
              </p>
            </div>
            <button title={t("chat.clear")} onClick={() => { abortRef.current?.abort(); setMessages([]); }} className="nb-press grid h-10 w-10 place-items-center rounded-sm border-2 border-black bg-white text-ink shadow-[2px_2px_0_#000]"><Icon n="eraser" /></button>
            <button title={t("common.close")} onClick={() => setOpen(false)} className="nb-press grid h-10 w-10 place-items-center rounded-sm border-2 border-black bg-buoy text-lg font-bold leading-none text-ink shadow-[2px_2px_0_#000]">—</button>
          </header>

          <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-sand px-3 py-4 text-sm">
            <div className="flex gap-2">
              <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full border-2 border-black bg-sky-300"><FisherAvatar className="h-full w-full" /></span>
              <div className="rounded-sm border-2 border-black bg-white px-3 py-2 text-ink shadow-[3px_3px_0_#000]">{t("chat.hello")}</div>
            </div>
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-sm border-2 border-black bg-primary px-3 py-2 text-ink shadow-[3px_3px_0_#000]">{m.content}</div>
                </div>
              ) : (
                <div key={i} className="group flex gap-2">
                  <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full border-2 border-black bg-sky-300"><FisherAvatar className="h-full w-full" /></span>
                  <div className="max-w-[85%] rounded-sm border-2 border-black bg-white px-3 py-2 leading-relaxed text-ink shadow-[3px_3px_0_#000]">
                    {m.content ? (
                      <>
                        <RichText text={m.content} />
                        {!(busy && i === messages.length - 1) && (
                          <button
                            onClick={async () => { if (await copyText(m.content)) toast(t("toast.copied")); }}
                            className="mt-1 text-xs font-bold text-deep hover:underline"
                          >
                            <Icon n="copy" /> {t("chat.copy")}
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="flex items-center gap-1 text-deep">
                        {t("chat.typing")}
                        {[0, 1, 2].map((d) => (
                          <span key={d} className="typing-dot inline-block h-2 w-2 bg-primary" style={{ animationDelay: `${d * 0.15}s` }} />
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              )
            )}
            <div ref={endRef} />
          </div>

          <div className="scrollbar-thin flex gap-2 overflow-x-auto border-t-2 border-black bg-white px-3 py-2">
            {quick.map((q) => (
              <button key={q} onClick={() => quickFill(q)} disabled={busy} className="nb-press shadow-[3px_3px_0_#000] min-h-9 shrink-0 rounded-sm border-2 border-black bg-buoy px-3 py-1 text-xs font-bold text-ink hover:bg-secondary disabled:opacity-50">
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
              className="max-h-28 min-h-11 flex-1 resize-none rounded-sm border-2 border-black bg-sand px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Gửi"
              className="nb-press grid h-11 w-11 place-items-center rounded-sm border-2 border-black bg-coral text-ink shadow-[3px_3px_0_#000] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon n="send" className="h-5 w-5" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
