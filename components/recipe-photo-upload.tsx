"use client";
import { useState } from "react";
import { ImageUp, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** Foto da receita (bucket público "branding"). Preenche o campo photo_url do formulário. */
export default function RecipePhotoUpload({ adminId, initial, name = "photo_url", prefix = "receita", noun = "Foto" }: { adminId: string; initial: string | null; name?: string; prefix?: string; noun?: string }) {
  const [url, setUrl] = useState(initial || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return setErr("Use JPG, PNG ou WEBP.");
    if (f.size > 5 * 1048576) return setErr("A imagem pode ter até 5 MB.");
    setErr(""); setBusy(true);
    const supabase = createClient();
    const path = `${adminId}/${prefix}-${crypto.randomUUID()}.${f.type.split("/")[1].replace("jpeg", "jpg")}`;
    const { error } = await supabase.storage.from("branding").upload(path, f, { contentType: f.type });
    setBusy(false);
    if (error) return setErr("Falha no envio: " + error.message);
    setUrl(supabase.storage.from("branding").getPublicUrl(path).data.publicUrl);
  }
  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={url} />
      <div className="flex items-center gap-3">
        {url ? (
          <div className="relative h-20 w-32 overflow-hidden rounded-xl border border-neutral-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={noun} className="h-full w-full object-cover" />
            <button type="button" onClick={() => setUrl("")} className="tap absolute right-1 top-1 rounded-full bg-black/80 p-1" aria-label="Remover"><X size={12} /></button>
          </div>
        ) : <div className="grid h-20 w-32 place-items-center rounded-xl border border-dashed border-neutral-700 text-xs text-neutral-500">Sem foto</div>}
        <label className={`btn-ghost cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <ImageUp size={15} />} {busy ? "Enviando..." : "Escolher foto"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
        </label>
      </div>
      {err && <p className="text-sm text-red-400">{err}</p>}
    </div>
  );
}
