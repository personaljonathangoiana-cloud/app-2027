"use client";
import { useMemo, useRef, useState } from "react";
import { Loader2, Search, Upload, Video, X } from "lucide-react";
import MuscleMap from "@/components/muscle-map";
import ExerciseVideoView from "@/components/exercise-video-view";
import { createClient } from "@/lib/supabase/client";
import { muscleLabel } from "@/lib/muscles";

export type PickerExercise = {
  id: string; name: string; category: string | null;
  primary_muscles: string[] | null; secondary_muscles: string[] | null; stabilizer_muscles: string[] | null;
  video_path?: string | null; video_url?: string | null;
};

const MAX_VIDEO_MB = 50;
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Escolha do exercício da ficha: busca com lupa, filtro pelo boneco, vídeo do exercício e envio de vídeo na hora. */
export default function ExercisePicker({ exercises, adminId }: { exercises: PickerExercise[]; adminId: string }) {
  const [sel, setSel] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [chosenId, setChosenId] = useState("");
  const [videos, setVideos] = useState<Record<string, string>>({}); // vídeos enviados agora (id → caminho)
  const [uploading, setUploading] = useState(false);
  const [upErr, setUpErr] = useState("");
  const [upOk, setUpOk] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));

  const results = useMemo(() => {
    const q = norm(query.trim());
    const hasP = (e: PickerExercise) => (e.primary_muscles || []).some(m => sel.includes(m));
    const hasS = (e: PickerExercise) => (e.secondary_muscles || []).some(m => sel.includes(m));
    let list = exercises;
    if (sel.length) list = [...exercises.filter(hasP), ...exercises.filter(e => !hasP(e) && hasS(e))];
    if (q) list = list.filter(e => norm(e.name).includes(q) || norm(e.category || "").includes(q));
    return list;
  }, [exercises, sel, query]);

  const groups = useMemo(() => {
    if (sel.length) return [{ label: "", items: results }];
    const m = new Map<string, PickerExercise[]>();
    for (const e of results) { const k = e.category || "Outros"; m.set(k, [...(m.get(k) || []), e]); }
    return [...m.entries()].map(([label, items]) => ({ label, items }));
  }, [results, sel]);

  const chosen = exercises.find(e => e.id === chosenId) || null;
  const chosenPath = chosen ? (videos[chosen.id] ?? chosen.video_path ?? null) : null;
  const chosenUrl = chosen ? chosen.video_url ?? null : null;
  const hasVideo = (e: PickerExercise) => !!(videos[e.id] ?? e.video_path ?? e.video_url);

  function pick(id: string) { setChosenId(id); setUpErr(""); setUpOk(""); }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file || !chosen) return;
    setUpErr(""); setUpOk("");
    if (!VIDEO_TYPES.includes(file.type)) return setUpErr("Formato não suportado. Use MP4, MOV ou WEBM.");
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) return setUpErr(`O vídeo tem ${(file.size / 1048576).toFixed(0)} MB. O limite é ${MAX_VIDEO_MB} MB: comprima (ex.: 720p) e tente de novo.`);
    setUploading(true);
    const ext = file.type === "video/quicktime" ? "mov" : file.type === "video/webm" ? "webm" : "mp4";
    const path = `${adminId}/${crypto.randomUUID()}.${ext}`;
    const supabase = createClient();
    const { error } = await supabase.storage.from("exercise-videos").upload(path, file, { contentType: file.type, upsert: false });
    if (error) { setUploading(false); return setUpErr("Falha no envio: " + error.message); }
    const { error: dbErr } = await supabase.from("exercises").update({ video_path: path }).eq("id", chosen.id);
    if (dbErr) { await supabase.storage.from("exercise-videos").remove([path]); setUploading(false); return setUpErr("O vídeo foi enviado, mas não foi possível salvar no exercício. Tente de novo."); }
    const old = chosenPath;
    if (old && old !== path) await supabase.storage.from("exercise-videos").remove([old]);
    setVideos(v => ({ ...v, [chosen.id]: path }));
    setUploading(false); setUpOk("Vídeo salvo no exercício.");
  }

  return (
    <div className="space-y-3">
      <div>
        <span className="label">Escolher pelo boneco (opcional)</span>
        <p className="mb-2 text-xs text-neutral-400">Clique nos músculos que você quer trabalhar e a lista abaixo mostra só os exercícios que usam esses músculos.</p>
        <div className="rounded-2xl border border-neutral-800 bg-black/30 p-3">
          <MuscleMap primary={sel} onMuscleClick={toggle} showLegend={false} className="mx-auto max-w-[480px]" />
        </div>
        {sel.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {sel.map(id => (
              <button key={id} type="button" onClick={() => toggle(id)}
                className="inline-flex items-center gap-1 rounded-full border border-orange-500/50 bg-orange-950/40 px-2.5 py-1 text-xs font-semibold text-orange-100">
                {muscleLabel(id)} <X size={12} />
              </button>
            ))}
            <button type="button" onClick={() => setSel([])} className="text-xs text-gold-soft underline">Limpar seleção</button>
          </div>
        )}
      </div>

      <input type="text" required tabIndex={-1} aria-hidden="true" value={chosenId} onChange={() => {}} name="exercise_id" className="pointer-events-none absolute h-px w-px opacity-0" />

      {chosen ? (
        <div className="space-y-3 rounded-2xl border border-gold/30 bg-gold/[.04] p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="label !mb-0">Exercício escolhido</p>
              <p className="font-semibold">{chosen.name}</p>
              <p className="text-xs text-neutral-500">{(chosen.primary_muscles || []).map(muscleLabel).join(", ") || chosen.category || ""}</p>
            </div>
            <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => { setChosenId(""); setTimeout(() => searchRef.current?.focus(), 0); }}>Trocar</button>
          </div>
          {(chosenPath || chosenUrl) ? <ExerciseVideoView path={chosenPath} url={chosenUrl} title={chosen.name} /> : <p className="text-sm text-neutral-400">Este exercício ainda não tem vídeo.</p>}
          <div className="flex flex-wrap items-center gap-2">
            <label className={`btn-outline btn-sm cursor-pointer ${uploading ? "pointer-events-none opacity-60" : ""}`}>
              {uploading ? <><Loader2 size={14} className="animate-spin" /> Enviando…</> : <><Upload size={14} /> {chosenPath ? "Trocar vídeo" : "Enviar vídeo"} (até {MAX_VIDEO_MB} MB)</>}
              <input type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden" onChange={onFile} disabled={uploading} />
            </label>
            {upOk && <span className="text-xs text-emerald-300">{upOk}</span>}
          </div>
          {upErr && <p className="text-xs text-rose-300">{upErr}</p>}
        </div>
      ) : (
        <div>
          <span className="label">Exercício{results.length ? ` (${results.length} ${results.length === 1 ? "encontrado" : "encontrados"})` : ""}</span>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gold" />
            <input ref={searchRef} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar exercício pelo nome…" aria-label="Buscar exercício"
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (results[0]) pick(results[0].id); } }}
              className="input !pl-9" autoComplete="off" />
          </div>
          <div className="mt-2 max-h-72 overflow-y-auto rounded-xl border border-neutral-800 bg-black/30" role="listbox" aria-label="Exercícios">
            {results.length === 0 ? <p className="p-4 text-sm text-neutral-500">{sel.length || query ? "Nenhum exercício encontrado. Tente outro nome ou limpe o filtro." : "Biblioteca vazia."}</p> : groups.map(g => (
              <div key={g.label || "lista"}>
                {g.label && <p className="sticky top-0 bg-[#0e0d0a] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-soft">{g.label}</p>}
                {g.items.map(ex => (
                  <button key={ex.id} type="button" role="option" aria-selected="false" onClick={() => pick(ex.id)}
                    className="flex w-full items-center gap-2 border-t border-neutral-900 px-3 py-2.5 text-left text-sm hover:bg-gold/10">
                    <span className="min-w-0 flex-1 truncate">{ex.name}</span>
                    {hasVideo(ex) && <Video size={14} className="shrink-0 text-gold" aria-label="Tem vídeo" />}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-neutral-500">Dica: digite parte do nome e aperte Enter para escolher o primeiro da lista.</p>
        </div>
      )}
    </div>
  );
}
