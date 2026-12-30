"use client";
import { useRef, useState } from "react";
import { Upload, Video, X, Loader2 } from "lucide-react";
import MuscleMap from "@/components/muscle-map";
import { SubmitButton } from "@/components/confirm-button";
import { createClient } from "@/lib/supabase/client";
import { EXERCISE_CATEGORIES, MUSCLES, ROLE_COLORS, ROLE_LABELS, type MuscleRole } from "@/lib/muscles";
import type { Exercise } from "@/lib/types";

const MAX_VIDEO_MB = 50;
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const CYCLE: (MuscleRole | null)[] = [null, "primary", "secondary", "stabilizer"];

export default function ExerciseForm({ action, exercise, adminId, videoPreviewUrl, submitLabel }: {
  action: (fd: FormData) => Promise<void>; exercise?: Exercise | null; adminId: string; videoPreviewUrl?: string | null; submitLabel: string;
}) {
  const initial: Record<string, MuscleRole> = {};
  exercise?.primary_muscles?.forEach(m => (initial[m] = "primary"));
  exercise?.secondary_muscles?.forEach(m => (initial[m] ??= "secondary"));
  exercise?.stabilizer_muscles?.forEach(m => (initial[m] ??= "stabilizer"));
  const [roles, setRoles] = useState<Record<string, MuscleRole>>(initial);
  const [videoPath, setVideoPath] = useState(exercise?.video_path || "");
  const [preview, setPreview] = useState<string | null>(videoPreviewUrl || null);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const upCancel = useRef(false);
  const upTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const byRole = (r: MuscleRole) => Object.entries(roles).filter(([, v]) => v === r).map(([k]) => k);
  const setRole = (id: string, role: MuscleRole | null) => setRoles(prev => {
    const next = { ...prev };
    if (role) next[id] = role; else delete next[id];
    return next;
  });
  const cycle = (id: string) => setRole(id, CYCLE[(CYCLE.indexOf(roles[id] ?? null) + 1) % CYCLE.length]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError("");
    if (!VIDEO_TYPES.includes(file.type)) return setUploadError("Formato não suportado. Use MP4, MOV ou WEBM.");
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) return setUploadError(`O vídeo tem ${(file.size / 1048576).toFixed(0)} MB. O limite é ${MAX_VIDEO_MB} MB — comprima o vídeo (ex.: 720p) e tente de novo.`);
    setUploading(1); upCancel.current = false;
    const ext = file.type === "video/quicktime" ? "mov" : file.type === "video/webm" ? "webm" : "mp4";
    const path = `${adminId}/${crypto.randomUUID()}.${ext}`;
    // tempo real decorrido (sem porcentagem inventada)
    upTimer.current = setInterval(() => setUploading(p => p + 1), 1000);
    const supabase = createClient();
    const { error } = await supabase.storage.from("exercise-videos").upload(path, file, { contentType: file.type, upsert: false });
    if (upTimer.current) clearInterval(upTimer.current);
    if (upCancel.current) { if (!error) await supabase.storage.from("exercise-videos").remove([path]); return; } // cancelado: descarta o envio
    setUploading(0);
    if (error) return setUploadError("Falha no envio: " + error.message);
    // remove um envio anterior que ainda não foi salvo
    if (videoPath && videoPath !== exercise?.video_path) await supabase.storage.from("exercise-videos").remove([videoPath]);
    setVideoPath(path);
    setPreview(URL.createObjectURL(file));
  }

  return (
    <form action={action} onSubmit={e => { if (uploading) { e.preventDefault(); alert("Aguarde o envio do vídeo terminar."); } }} className="grid gap-5 lg:grid-cols-[1fr_420px]">
      <div className="space-y-5">
        <div className="card space-y-4 p-5 sm:p-6">
          <h3 className="card-title">Exercício</h3>
          <label className="block"><span className="label">Nome *</span><input name="name" required maxLength={120} defaultValue={exercise?.name} className="input" placeholder="Ex.: Agachamento livre" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">Categoria</span>
              <select name="category" defaultValue={exercise?.category || ""} className="input">
                <option value="">Selecione</option>
                {EXERCISE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="block"><span className="label">Equipamento</span><input name="equipment" defaultValue={exercise?.equipment || ""} className="input" placeholder="Barra, halteres, polia..." /></label>
          </div>
          <label className="block"><span className="label">Execução / dicas</span><textarea name="description" defaultValue={exercise?.description || ""} className="input" placeholder="Como executar, postura, respiração, erros comuns..." /></label>
        </div>

        <div className="card space-y-4 p-5 sm:p-6">
          <h3 className="card-title"><Video size={18} className="text-gold" /> Vídeo demonstrativo</h3>
          <input type="hidden" name="video_path" value={videoPath} />
          {preview ? (
            <div className="relative overflow-hidden rounded-xl border border-neutral-800 bg-black">
              <video src={preview} controls playsInline className="max-h-[360px] w-full" />
              <button type="button" onClick={() => { setVideoPath(""); setPreview(null); }} className="tap absolute right-2 top-2 rounded-full bg-black/80 p-1.5 text-neutral-300 hover:text-white" aria-label="Remover vídeo"><X size={16} /></button>
            </div>
          ) : (
            <label className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-gold/40 bg-gold/[.03] px-4 py-8 text-center transition hover:bg-gold/[.07] ${uploading ? "pointer-events-none opacity-70" : ""}`}>
              {uploading ? <Loader2 className="animate-spin text-gold" /> : <Upload className="text-gold" />}
              <span className="text-sm font-semibold">{uploading ? `Enviando vídeo... ${uploading} s` : "Enviar vídeo do exercício"}</span>
              <span className="text-xs text-neutral-500">MP4, MOV ou WEBM · até {MAX_VIDEO_MB} MB · fica privado, só seus alunos veem</span>
              <input type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden" onChange={onFile} disabled={!!uploading} />
            </label>
          )}
          {uploading >= 10 && <button type="button" className="btn-ghost btn-sm" onClick={() => { upCancel.current = true; if (upTimer.current) clearInterval(upTimer.current); setUploading(0); setUploadError("Envio cancelado."); }}>Cancelar envio</button>}
          {uploadError && <p className="text-sm text-red-400">{uploadError}</p>}
          <label className="block"><span className="label">Ou link externo (YouTube, Vimeo, Instagram, Drive)</span><input name="video_url" type="url" defaultValue={exercise?.video_url || ""} className="input" placeholder="https://youtube.com/..." /></label>
        </div>
      </div>

      <div className="space-y-5">
        <div className="card p-5">
          <h3 className="card-title mb-1">Musculatura envolvida</h3>
          <p className="mb-3 text-xs text-neutral-400">Toque no corpo para alternar: principal → secundário → estabilizador → nenhum.</p>
          <MuscleMap primary={byRole("primary")} secondary={byRole("secondary")} stabilizer={byRole("stabilizer")} onMuscleClick={cycle} />
          {(["primary", "secondary", "stabilizer"] as MuscleRole[]).map(r => byRole(r).map(id => <input key={r + id} type="hidden" name={r} value={id} />))}
        </div>
        <div className="card p-5">
          <p className="label">Ou selecione na lista</p>
          <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
            {MUSCLES.map(m => (
              <div key={m.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="text-neutral-300">{m.label}</span>
                <div className="flex gap-1">
                  {(["primary", "secondary", "stabilizer"] as MuscleRole[]).map(r => {
                    const on = roles[m.id] === r;
                    return (
                      <button type="button" key={r} title={ROLE_LABELS[r]} onClick={() => setRole(m.id, on ? null : r)}
                        className="h-6 rounded-md border px-1.5 text-[11px] font-bold transition"
                        style={on ? { background: ROLE_COLORS[r], borderColor: ROLE_COLORS[r], color: "#000" } : { borderColor: "#333", color: "#777" }}>
                        {ROLE_LABELS[r].slice(0, 3).toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        <SubmitButton className="btn-gold w-full !py-3">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
