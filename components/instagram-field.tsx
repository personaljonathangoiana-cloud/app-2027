"use client";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, ExternalLink } from "lucide-react";
import { cleanInstagram, isValidInstagram } from "@/lib/instagram";

/** Campo de Instagram: ao digitar, sobe um menu com o perfil para o aluno tocar e confirmar (evita erro de digitação). */
export default function InstagramField({ defaultValue = "" }: { defaultValue?: string }) {
  const [raw, setRaw] = useState("@" + defaultValue);
  const [confirmed, setConfirmed] = useState(!!defaultValue);
  const [open, setOpen] = useState(false);
  const [none, setNone] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const user = cleanInstagram(raw);
  const valid = isValidInstagram(user);
  // só pede a foto depois que o aluno para de digitar
  const [photoUser, setPhotoUser] = useState("");
  const [photoOk, setPhotoOk] = useState(false);
  useEffect(() => {
    setPhotoOk(false);
    if (!valid) { setPhotoUser(""); return; }
    const t = setTimeout(() => setPhotoUser(user), 600);
    return () => clearTimeout(t);
  }, [user, valid]);
  const avatar = (size: string) => (
    <span className={`relative grid ${size} shrink-0 place-items-center overflow-hidden rounded-full gold-gradient font-bold text-black`}>
      {user[0]?.toUpperCase()}
      {photoUser === user && valid && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={user} src={`/api/instagram-avatar?u=${encodeURIComponent(user)}`} alt="" onLoad={() => setPhotoOk(true)} onError={() => setPhotoOk(false)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity ${photoOk ? "opacity-100" : "opacity-0"}`} />
      )}
    </span>
  );

  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  return (
    <div ref={box} className="relative">
      <input type="hidden" name="instagram" value={none ? "não tenho" : confirmed && valid ? user : ""} />
      <input value={raw} onChange={e => { const v = e.target.value; setRaw(v.trim() === "" ? "@" : /instagram\.com/i.test(v) || v.startsWith("@") ? v : "@" + v); setConfirmed(false); setOpen(true); setNone(false); }} onFocus={() => setOpen(true)}
        autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={120} className="input" placeholder="@seu.usuario" />
      {open && user && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-gold/40 bg-neutral-950 shadow-2xl">
          {valid ? (
            <button type="button" onClick={() => { setRaw("@" + user); setConfirmed(true); setOpen(false); }} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-white/[.05]">
              {avatar("h-12 w-12 text-lg")}
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">@{user}</span><span className="block text-xs text-neutral-400">Toque para escolher este perfil</span></span>
            </button>
          ) : <p className="px-4 py-3 text-sm text-amber-300">Use só letras, números, ponto e sublinhado.</p>}
        </div>
      )}
      {confirmed && valid && (
        <p className="mt-2 flex items-center gap-2 text-xs text-emerald-400">{avatar("h-8 w-8 text-sm")} <BadgeCheck size={14} /> Perfil escolhido: <b>@{user}</b>
          <a href={`https://instagram.com/${user}`} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-gold-light underline">Conferir <ExternalLink size={12} /></a></p>
      )}
      <label className="mt-2 flex items-center gap-2 text-xs text-neutral-400">
        <input type="checkbox" checked={none} onChange={e => { setNone(e.target.checked); if (e.target.checked) { setRaw("@"); setConfirmed(false); setOpen(false); } }} /> Não tenho Instagram
      </label>
      {user && !confirmed && !open && <p className="mt-2 text-xs text-amber-300">Toque no perfil sugerido para confirmar.</p>}
    </div>
  );
}
