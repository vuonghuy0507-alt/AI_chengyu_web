"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { api, lsSet } from "@/lib/client";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "./AppProvider";

type Panel = null | "profile" | "rename" | "avatar" | "settings" | "feedback";

export function Avatar({ name, url, size = 36 }: { name: string; url: string | null; size?: number }) {
  const [ok, setOk] = useState(true);
  if (url && ok)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name} onError={() => setOk(false)} className="rounded-full object-cover ring-2 ring-white" style={{ width: size, height: size }} />;
  return (
    <span className="grid place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 font-black uppercase text-white ring-2 ring-white" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {name.slice(0, 1)}
    </span>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="animate-pop w-full max-w-md rounded-[2rem] bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-black text-sea-900">{title}</h3>
          <button onClick={onClose} className="rounded-full px-2 text-2xl text-sea-600" aria-label="close">×</button>
        </div>
        {children}
      </div>
    </div>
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

  const uploadAvatar = async (file: File) => {
    if (!sb) return;
    if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) return toast(t("um.avatarRule"), "error");
    setBusy(true);
    try {
      const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const up = await sb.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
      if (up.error) throw up.error;
      const { data } = sb.storage.from("avatars").getPublicUrl(path);
      const { error } = await sb.auth.updateUser({ data: { avatar_url: data.publicUrl } });
      if (error) throw error;
      await refreshUser();
      toast(t("um.avatarDone"));
      setPanel(null);
    } catch (e) {
      toast(`${t("um.avatarFail")} ${(e as Error).message}`, "error");
    } finally {
      setBusy(false);
    }
  };

  const sendFb = async () => {
    if (!fb.trim()) return;
    setBusy(true);
    try {
      await api("/api/feedback", { json: { content: fb } });
      setFb("");
      toast(t("toast.fbSent"));
      setPanel(null);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-sea-900 hover:bg-sea-50";
  const joined = user.created_at ? new Date(user.created_at).toLocaleDateString(lang === "zh" ? "zh-CN" : "vi-VN") : "—";

  return (
    <div className="relative" ref={ref} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full bg-white/15 py-1 pl-1 pr-1 text-sm font-semibold text-white ring-1 ring-white/40 sm:pr-3" aria-haspopup="menu" aria-expanded={open}>
        <Avatar name={user.name} url={user.avatar_url} size={34} />
        <span className="hidden max-w-28 truncate lg:inline">{user.name}</span>
        <span className="hidden text-xs sm:inline">▾</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 pt-2">
          <div role="menu" className="animate-pop w-64 rounded-2xl bg-white p-2 shadow-2xl ring-1 ring-sea-100">
            <div className="flex items-center gap-3 border-b border-sea-100 px-3 pb-3 pt-2">
              <Avatar name={user.name} url={user.avatar_url} size={42} />
              <div className="min-w-0">
                <p className="truncate font-black text-sea-900">{user.name}</p>
                <p className="truncate text-xs text-sea-600">{user.email}</p>
              </div>
            </div>
            <div className="pt-1">
              <button className={item} onClick={() => { setPanel("profile"); setOpen(false); }}>👤 {t("um.profile")}</button>
              <button className={item} disabled={demo} onClick={() => { setNewName(user.name); setPanel("rename"); setOpen(false); }}>✏️ {t("um.rename")}</button>
              <button className={item} disabled={demo} onClick={() => { setPanel("avatar"); setOpen(false); }}>🖼️ {t("um.avatar")}</button>
              <button className={item} onClick={() => { setPanel("settings"); setOpen(false); }}>⚙️ {t("um.settings")}</button>
              <button className={item} onClick={() => { setPanel("feedback"); setOpen(false); }}>💬 {t("um.feedback")}</button>
              {!demo && <button className={`${item} text-red-600 hover:bg-red-50`} onClick={logout}>🚪 {t("nav.logout")}</button>}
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
              <p className="text-sm text-sea-600">{user.email}</p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-sea-50 p-3"><dt className="text-sea-600">{t("um.joined")}</dt><dd className="font-bold text-sea-900">{joined}</dd></div>
            <div className="rounded-2xl bg-amber-50 p-3"><dt className="text-amber-700">{t("um.streak")}</dt><dd className="font-bold text-amber-800">⛵ {streak?.count ?? 1} · {t("um.best")} {streak?.best ?? 1}</dd></div>
          </dl>
        </Modal>
      )}
      {panel === "rename" && (
        <Modal title={t("um.rename")} onClose={() => setPanel(null)}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} className="w-full rounded-xl border border-sea-200 px-4 py-3 outline-none focus:ring-4 focus:ring-sea-200" />
          <button onClick={rename} disabled={busy || !newName.trim()} className="mt-4 w-full rounded-full bg-amber-500 py-3 font-black text-white disabled:opacity-50">{t("f.saveChange")}</button>
        </Modal>
      )}
      {panel === "avatar" && (
        <Modal title={t("um.avatar")} onClose={() => setPanel(null)}>
          <div className="flex flex-col items-center gap-4">
            <Avatar name={user.name} url={user.avatar_url} size={96} />
            <p className="text-center text-sm text-sea-700">{t("um.avatarRule")}</p>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
            <button onClick={() => fileRef.current?.click()} disabled={busy} className="rounded-full bg-amber-500 px-6 py-3 font-black text-white disabled:opacity-50">{busy ? "…" : t("um.choose")}</button>
          </div>
        </Modal>
      )}
      {panel === "settings" && (
        <Modal title={t("um.settings")} onClose={() => setPanel(null)}>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-2xl bg-sea-50 p-3">
              <span className="font-semibold text-sea-900">{t("um.lang")}</span>
              <div className="flex overflow-hidden rounded-full bg-white p-0.5 font-bold ring-1 ring-sea-200">
                {(["vi", "zh"] as const).map((l) => (
                  <button key={l} onClick={() => setLang(l)} className={`rounded-full px-3 py-1 ${lang === l ? "bg-sea-700 text-white" : "text-sea-700"}`}>{l === "vi" ? "Tiếng Việt" : "中文"}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-sea-50 p-3">
              <span className="font-semibold text-sea-900">{t("um.sound")}</span>
              <button onClick={toggleSound} className={`rounded-full px-4 py-1.5 font-bold ${soundOn ? "bg-sea-700 text-white" : "bg-white text-sea-700 ring-1 ring-sea-200"}`}>{soundOn ? t("um.on") : t("um.off")}</button>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-sea-50 p-3">
              <span className="font-semibold text-sea-900">{t("um.replayFish")}</span>
              <button
                onClick={() => {
                  lsSet(`chengyu:daily:${user.id}`, null);
                  toast(t("um.replayDone"), "info");
                }}
                className="rounded-full bg-white px-4 py-1.5 font-bold text-sea-700 ring-1 ring-sea-200"
              >
                ↺
              </button>
            </div>
            <p className="pt-2 text-center text-xs text-sea-600">
              <Link href="/terms" className="underline">{t("legal.terms")}</Link> · <Link href="/privacy" className="underline">{t("legal.privacy")}</Link>
            </p>
          </div>
        </Modal>
      )}
      {panel === "feedback" && (
        <Modal title={t("um.feedback")} onClose={() => setPanel(null)}>
          <p className="mb-3 text-sm text-sea-700">{t("um.feedbackSub")}</p>
          <textarea value={fb} onChange={(e) => setFb(e.target.value)} rows={5} maxLength={2000} className="w-full rounded-2xl border border-sea-200 p-3 text-sm outline-none focus:ring-4 focus:ring-sea-200" />
          <button onClick={sendFb} disabled={busy || !fb.trim()} className="mt-3 w-full rounded-full bg-amber-500 py-3 font-black text-white disabled:opacity-50">{t("d.fbSend")}</button>
        </Modal>
      )}
    </div>
  );
}
