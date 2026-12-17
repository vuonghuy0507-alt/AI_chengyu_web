"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { api, lsSet } from "@/lib/client";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "./AppProvider";

import { Icon } from "@/components/pixel/Pixel";
import { SURVEY } from "@/lib/survey";
import Portal from "./Portal";
type Panel = null | "profile" | "rename" | "avatar" | "settings" | "feedback";

export function Avatar({ name, url, size = 36 }: { name: string; url: string | null; size?: number }) {
  const [ok, setOk] = useState(true);
  if (url && ok)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name} onError={() => setOk(false)} className="rounded-sm border-2 border-black object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="grid place-items-center rounded-sm border-2 border-black bg-buoy font-black uppercase text-ink" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {name.slice(0, 1)}
    </span>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Portal>
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-ink/80 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="animate-pop w-full max-w-md rounded-sm border-3 border-black bg-white p-6 shadow-[6px_6px_0_#000]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-black text-sea-900">{title}</h3>
          <button onClick={onClose} className="nb-press grid h-10 w-10 place-items-center rounded-sm border-2 border-black bg-white text-ink shadow-[2px_2px_0_#000]" aria-label="close"><Icon n="close" /></button>
        </div>
        {children}
      </div>
    </div>
    </Portal>
  );
}

export default function UserMenu() {
  const { t, lang, setLang } = useLang();
  const { user, refreshUser, demo, toast, streak, soundOn, toggleSound } = useApp();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [newName, setNewName] = useState("");
  const [fb, setFb] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (!user) return null;
  const sb = createClient();

  const logout = async () => {
    if (sb) await sb.auth.signOut();
    window.location.href = "/login";
  };

  const rename = async () => {
    if (!sb || !newName.trim()) return;
    setBusy(true);
    const { error } = await sb.auth.updateUser({ data: { display_name: newName.trim().slice(0, 40) } });
    setBusy(false);
    if (error) return toast(error.message, "error");
    await refreshUser();
    toast(t("um.renamed"));
    setPanel(null);
  };

  /** Đổi mọi ảnh trình duyệt đọc được thành ảnh vuông 512px (WEBP, dự phòng JPEG) rồi gửi lên máy chủ */
  const toSquare = (file: File) =>
    new Promise<Blob>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const S = 512;
        const c = document.createElement("canvas");
        c.width = S;
        c.height = S;
        const g = c.getContext("2d")!;
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, S, S);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b && b.type === "image/webp" ? resolve(b) : c.toBlob((j) => (j ? resolve(j) : reject(new Error("encode"))), "image/jpeg", 0.88)), "image/webp", 0.88);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("decode"));
      };
      img.src = url;
    });

  const uploadAvatar = async (file: File) => {
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) return toast(t("um.avatarRule"), "error");
    setBusy(true);
    try {
      const blob = await toSquare(file);
      const fd = new FormData();
      fd.append("file", blob, blob.type === "image/webp" ? "avatar.webp" : "avatar.jpg");
      const r = await fetch("/api/avatar", { method: "POST", body: fd });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || String(r.status));
      await sb?.auth.refreshSession();
      await refreshUser();
      toast(t("um.avatarDone"));
      setPanel(null);
    } catch (e) {
      toast((e as Error).message === "decode" ? t("um.avatarRule") : t("um.avatarFail"), "error");
    } finally {
      setBusy(false);
    }
  };

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [stars, setStars] = useState(0);
  const sendFb = async () => {
    if (!fb.trim() && !stars && !Object.keys(answers).length) return;
    setBusy(true);
    try {
      await api("/api/survey", { json: { answers, rating: stars, comment: fb, lang } });
      setFb("");
      setAnswers({});
      setStars(0);
      toast(t("toast.fbSent"));
      setPanel(null);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const item = "flex min-h-11 w-full items-center gap-3 rounded-sm border-2 border-transparent px-3 py-2.5 text-left text-sm font-bold text-ink hover:border-black hover:bg-secondary disabled:opacity-50";
  const joined = user.created_at ? new Date(user.created_at).toLocaleDateString(lang === "zh" ? "zh-CN" : "vi-VN") : "—";

  return (
    <div className="relative" ref={ref} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button onClick={() => setOpen((o) => !o)} className="nb-press flex items-center gap-2 rounded-sm border-2 border-black bg-white py-0.5 pl-0.5 pr-0.5 text-sm font-bold text-ink shadow-[2px_2px_0_#000] sm:pr-2" aria-haspopup="menu" aria-expanded={open}>
        <Avatar name={user.name} url={user.avatar_url} size={34} />
        <span className="hidden max-w-28 truncate lg:inline">{user.name}</span>
        <span className="hidden text-xs sm:inline"><Icon n="chevronDown" /></span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 pt-2">
          <div role="menu" className="animate-pop w-64 rounded-sm border-3 border-black bg-white p-2 shadow-[6px_6px_0_#000]">
            <div className="flex items-center gap-3 border-b-2 border-black px-3 pb-3 pt-2">
              <Avatar name={user.name} url={user.avatar_url} size={42} />
              <div className="min-w-0">
                <p className="truncate font-black text-sea-900">{user.name}</p>
                <p className="truncate text-xs text-deep">{user.email}</p>
              </div>
            </div>
            <div className="pt-1">
              <button className={item} onClick={() => { setPanel("profile"); setOpen(false); }}><Icon n="user" /> {t("um.profile")}</button>
              <button className={item} disabled={demo} onClick={() => { setNewName(user.name); setPanel("rename"); setOpen(false); }}><Icon n="pencil" /> {t("um.rename")}</button>
              <button className={item} disabled={demo} onClick={() => { setPanel("avatar"); setOpen(false); }}><Icon n="image" /> {t("um.avatar")}</button>
              <button className={item} onClick={() => { setPanel("settings"); setOpen(false); }}><Icon n="settings" /> {t("um.settings")}</button>
              <button className={item} onClick={() => { setPanel("feedback"); setOpen(false); }}><Icon n="chat" /> {t("um.feedback")}</button>
              {!demo && <button className={`${item} text-red-700 hover:bg-reef`} onClick={logout}><Icon n="logout" /> {t("nav.logout")}</button>}
            </div>
          </div>
        </div>
      )}

      {panel === "profile" && (
        <Modal title={t("um.profile")} onClose={() => setPanel(null)}>
          <div className="flex items-center gap-4">
            <Avatar name={user.name} url={user.avatar_url} size={72} />
            <div>
              <p className="text-lg font-black text-sea-900">{user.name}</p>
              <p className="text-sm text-deep">{user.email}</p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-sm bg-sea-50 p-3 border-3 border-black"><dt className="text-deep">{t("um.joined")}</dt><dd className="font-bold text-sea-900">{joined}</dd></div>
            <div className="rounded-sm bg-amber-50 p-3 border-3 border-black"><dt className="text-amber-700">{t("um.streak")}</dt><dd className="font-bold text-amber-800"><Icon n="sail" /> {streak?.count ?? 1} · {t("um.best")} {streak?.best ?? 1}</dd></div>
          </dl>
        </Modal>
      )}
      {panel === "rename" && (
        <Modal title={t("um.rename")} onClose={() => setPanel(null)}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} className="w-full rounded-sm border-2 border-black px-4 py-3 outline-none focus:border-primary focus:shadow-[3px_3px_0_#1E90FF]" />
          <button onClick={rename} disabled={busy || !newName.trim()} className="nb-press shadow-[3px_3px_0_#000] mt-4 w-full rounded-sm bg-amber-500 py-3 font-black text-ink disabled:opacity-50 border-2 border-black">{t("f.saveChange")}</button>
        </Modal>
      )}
      {panel === "avatar" && (
        <Modal title={t("um.avatar")} onClose={() => setPanel(null)}>
          <div className="flex flex-col items-center gap-4">
            <Avatar name={user.name} url={user.avatar_url} size={96} />
            <p className="text-center text-sm text-sea-700">{t("um.avatarRule")}</p>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif" className="hidden" onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
            <button onClick={() => fileRef.current?.click()} disabled={busy} className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-amber-500 px-6 py-3 font-black text-ink disabled:opacity-50 border-2 border-black">{busy ? "…" : t("um.choose")}</button>
          </div>
        </Modal>
      )}
      {panel === "settings" && (
        <Modal title={t("um.settings")} onClose={() => setPanel(null)}>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-sm bg-sea-50 p-3 border-3 border-black">
              <span className="font-semibold text-sea-900">{t("um.lang")}</span>
              <div className="flex overflow-hidden rounded-sm bg-white p-0.5 font-bold border-2 border-black">
                {(["vi", "zh"] as const).map((l) => (
                  <button key={l} onClick={() => setLang(l)} className={`rounded-sm px-3 py-1 ${lang === l ? "bg-sea-700 text-white" : "text-sea-700"}`}>{l === "vi" ? "Tiếng Việt" : "中文"}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between rounded-sm bg-sea-50 p-3 border-3 border-black">
              <span className="font-semibold text-sea-900">{t("um.sound")}</span>
              <button onClick={toggleSound} className={`rounded-sm px-4 py-1.5 font-bold ${soundOn ? "bg-sea-700 text-white" : "bg-white text-sea-700 ring-2 ring-black"}`}>{soundOn ? t("um.on") : t("um.off")}</button>
            </div>
            <div className="flex items-center justify-between rounded-sm bg-sea-50 p-3 border-3 border-black">
              <span className="font-semibold text-sea-900">{t("um.replayFish")}</span>
              <button
                onClick={() => {
                  lsSet(`chengyu:daily:${user.id}`, null);
                  toast(t("um.replayDone"), "info");
                }}
                className="nb-press shadow-[3px_3px_0_#000] rounded-sm bg-white px-4 py-1.5 font-bold text-sea-700 border-2 border-black"
              >
                <Icon n="repeat" />
              </button>
            </div>
            <p className="pt-2 text-center text-xs text-deep">
              <Link href="/terms" className="underline">{t("legal.terms")}</Link> · <Link href="/privacy" className="underline">{t("legal.privacy")}</Link>
            </p>
          </div>
        </Modal>
      )}
      {panel === "feedback" && (
        <Modal title={t("um.feedback")} onClose={() => setPanel(null)}>
          <p className="mb-3 text-sm text-ink/80">{t("um.feedbackSub")}</p>
          <div className="scrollbar-thin max-h-[58vh] space-y-4 overflow-y-auto pr-1">
            {SURVEY.map((q, qi) => (
              <fieldset key={q.id} className="rounded-sm border-2 border-black bg-sand p-3">
                <legend className="px-1 text-sm font-black text-ink">
                  {qi + 1}. {lang === "zh" ? q.zh : q.vi}
                </legend>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {q.options.map((o, oi) => {
                    const on = answers[q.id] === oi;
                    return (
                      <button
                        key={oi}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                        className={`min-h-9 rounded-sm border-2 border-black px-2.5 py-1 text-xs font-bold text-ink ${on ? "bg-buoy shadow-[2px_2px_0_#000]" : "bg-white hover:bg-secondary"}`}
                      >
                        {lang === "zh" ? o.zh : o.vi}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <div className="rounded-sm border-2 border-black bg-sand p-3">
              <p className="text-sm font-black text-ink">{t("um.rating")}</p>
              <div className="mt-2 flex gap-1.5" role="radiogroup" aria-label={t("um.rating")}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={stars === n}
                    aria-label={`${n}/5`}
                    onClick={() => setStars(n)}
                    className={`grid h-11 w-11 place-items-center rounded-sm border-2 border-black text-2xl ${n <= stars ? "bg-buoy text-ink shadow-[2px_2px_0_#000]" : "bg-white text-ink/25 hover:bg-secondary"}`}
                  >
                    <Icon n="star" />
                  </button>
                ))}
                <span className="ml-2 self-center text-sm font-black text-ink">{stars ? `${stars}/5` : ""}</span>
              </div>
            </div>
            <label className="block">
              <span className="mb-1 block text-sm font-black text-ink">{t("um.comment")}</span>
              <textarea value={fb} onChange={(e) => setFb(e.target.value)} rows={4} maxLength={2000} placeholder={t("um.commentPh")} className="w-full rounded-sm border-2 border-black bg-white p-3 text-sm text-ink outline-none focus:border-primary" />
            </label>
          </div>
          <button onClick={sendFb} disabled={busy || (!fb.trim() && !stars && !Object.keys(answers).length)} className="nb-press mt-3 w-full rounded-sm border-3 border-black bg-coral py-3 font-black text-ink shadow-[4px_4px_0_#000] disabled:opacity-50">
            {busy ? "..." : t("d.fbSend")}
          </button>
        </Modal>
      )}
    </div>
  );
}
