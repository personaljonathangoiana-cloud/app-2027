"use client";
import { useState } from "react";
import { Upload, X, Loader2 } from "lucide-react";
import { SubmitButton } from "@/components/confirm-button";
import { createClient } from "@/lib/supabase/client";

const MAX_VIDEO_MB = 50;
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
export const SCIENCE_CATEGORIES = ["Como funciona", "Benefícios", "Contraindicações", "Estudos científicos"];

export type ScienceRow = { id: string; category: string; title: string; summary: string | null; body: string | null; video_path: string | null; video_url: string | null; source_url: string | null; sort_order: number; published: boolean };

export default function ScienceForm({ action, item, adminId, submitLabel, categories = SCIENCE_CATEGORIES, filePrefix = "ciencia", titleHint = "Ex.: Como a eletroestimulação ativa o músculo", urlHint = "https://pubmed.ncbi.nlm.nih.gov/...", sourceLabel = "Link da fonte / estudo original (opcional)" }: { action: (fd: FormData) => Promise<void>; item?: ScienceRow | null; adminId: string; submitLabel: string; categories?: string[]; filePrefix?: string; titleHint?: string; urlHint?: string; sourceLabel?: string }) {
  const [videoPath, setVideoPath] = useState(item?.video_path || "");
  const [fileName, setFileName] = useState(item?.video_path ? "Vídeo enviado" : "");
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const listId = `cats-${item?.id || "new"}`;

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setErr("");
    if (!VIDEO_TYPES.includes(file.type)) return setErr("Formato não suportado. Use MP4, MOV ou WEBM.");
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) return setErr(`O vídeo tem ${(file.size / 1048576).toFixed(0)} MB. O limite é ${MAX_VIDEO_MB} MB: comprima (ex.: 720p) e tente de novo.`);
    setUploading(true);
    const ext = file.type === "video/quicktime" ? "mov" : file.type === "video/webm" ? "webm" : "mp4";
    const path = `${adminId}/${filePrefix}-${crypto.randomUUID()}.${ext}`;
    const supabase = createClient();
    const { error } = await supabase.storage.from("exercise-videos").upload(path, file, { contentType: file.type, upsert: false });
    setUploading(false);
    if (error) return setErr("Falha no envio: " + error.message);
    if (videoPath && videoPath !== item?.video_path) await supabase.storage.from("exercise-videos").remove([videoPath]);
    setVideoPath(path); setFileName(file.name);
  }

  return (
    <form action={action} onSubmit={e => { if (uploading) { e.preventDefault(); } }} className="space-y-4">
      {item && <input type="hidden" name="id" value={item.id} />}
      <input type="hidden" name="video_path" value={videoPath} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Tema *</span>
          <input name="category" list={listId} required maxLength={60} defaultValue={item?.category || categories[0]} className="input" />
          <datalist id={listId}>{categories.map(c => <option key={c} value={c} />)}</datalist></label>
        <label className="block"><span className="label">Ordem (menor aparece primeiro)</span><input name="sort_order" type="number" defaultValue={item?.sort_order ?? 0} className="input" /></label>
      </div>
      <label className="block"><span className="label">Título *</span><input name="title" required maxLength={140} defaultValue={item?.title} className="input" placeholder={titleHint} /></label>
      <label className="block"><span className="label">Resumo curto (aparece no cartão)</span><input name="summary" maxLength={300} defaultValue={item?.summary || ""} className="input" /></label>
      <label className="block"><span className="label">Texto do botão de olho (o aluno rola para ler)</span><textarea name="body" maxLength={8000} defaultValue={item?.body || ""} className="input min-h-[140px]" placeholder="Explique com suas palavras. Pode usar parágrafos." /></label>
      <div className="rounded-xl border border-neutral-800 p-3">
        <p className="label">Vídeo (opcional)</p>
        {videoPath ? (
          <div className="flex items-center gap-2 text-sm"><span className="flex-1 truncate text-gold-light">{fileName}</span>
            <button type="button" className="btn-ghost btn-sm" onClick={() => { setVideoPath(""); setFileName(""); }}><X size={14} /> Remover</button></div>
        ) : (
          <label className={`btn-outline btn-sm cursor-pointer ${uploading ? "opacity-60" : ""}`}>
            {uploading ? <><Loader2 size={14} className="animate-spin" /> Enviando…</> : <><Upload size={14} /> Enviar vídeo (até {MAX_VIDEO_MB} MB)</>}
            <input type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden" onChange={onFile} disabled={uploading} />
          </label>
        )}
        {err && <p className="mt-2 text-xs text-rose-300">{err}</p>}
        <label className="mt-3 block"><span className="label">Ou link (YouTube, Vimeo, Instagram, Drive)</span><input name="video_url" type="url" defaultValue={item?.video_url || ""} className="input" placeholder="https://youtube.com/..." /></label>
      </div>
      <label className="block"><span className="label">{sourceLabel}</span><input name="source_url" type="url" defaultValue={item?.source_url || ""} className="input" placeholder={urlHint} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={item ? item.published : true} className="h-4 w-4 accent-[#D6A84F]" /> Publicado (visível para os alunos)</label>
      <div className="space-y-2 rounded-xl border border-gold/25 bg-gold/[.04] p-3">
        <p className="text-xs font-semibold text-gold-light">Avisar os alunos ao salvar (opcional)</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_push" className="h-4 w-4 accent-[#D6A84F]" /> Enviar notificação para o celular</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_popup" className="h-4 w-4 accent-[#D6A84F]" /> Mostrar pop-up dentro do app</label>
      </div>
      <SubmitButton className="btn-gold w-full">{submitLabel}</SubmitButton>
    </form>
  );
}
