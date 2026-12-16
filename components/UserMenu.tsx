"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { api, lsSet } from "@/lib/client";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "./AppProvider";

import { Icon } from "@/components/pixel/Pixel";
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
    <div className="fixed inset-0 z-[160] flex items-center justify-center bg-ink/60 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="animate-pop w-full max-w-md rounded-sm border-3 border-black bg-white p-6 shadow-[6px_6px_0_#000]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-black text-sea-900">{title}</h3>
          <button onClick={onClose} className="nb-press grid h-10 w-10 place-items-center rounded-sm border-2 border-black bg-white text-ink shadow-[2px_2px_0_#000]" aria-label="close"><Icon n="close" /></button>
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
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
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
          <p className="mb-3 text-sm text-sea-700">{t("um.feedbackSub")}</p>
          <textarea value={fb} onChange={(e) => setFb(e.target.value)} rows={5} maxLength={2000} className="w-full rounded-sm border-2 border-black p-3 text-sm outline-none focus:border-primary focus:shadow-[3px_3px_0_#1E90FF]" />
          <button onClick={sendFb} disabled={busy || !fb.trim()} className="nb-press shadow-[3px_3px_0_#000] mt-3 w-full rounded-sm bg-amber-500 py-3 font-black text-ink disabled:opacity-50 border-2 border-black">{t("d.fbSend")}</button>
        </Modal>
      )}
    </div>
  );
}
