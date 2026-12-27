"use client";
import { useMemo, useRef, useState } from "react";
import { Loader2, Plus, Search, Upload, Video, X } from "lucide-react";
import { SubmitButton } from "@/components/confirm-button";
import MuscleMap from "@/components/muscle-map";
import ExerciseVideoView from "@/components/exercise-video-view";
import { createClient } from "@/lib/supabase/client";
import { MUSCLE_COLORS } from "@/lib/muscle-colors";
import { muscleLabel, ROLE_LABELS, type MuscleRole } from "@/lib/muscles";
import type { ReactNode } from "react";
import PlanItemFields from "@/components/plan-item-fields";
import { isCardio } from "@/lib/cardio";

export type PickerExercise = {
  id: string; name: string; category: string | null;
  primary_muscles: string[] | null; secondary_muscles: string[] | null; stabilizer_muscles: string[] | null;
  video_path?: string | null; video_url?: string | null;
};

/** Cores do boneco na ficha: 1º clique vermelho (principal), 2º laranja (secundário), 3º azul (estabilizador), 4º remove. */
const PICK_COLORS = MUSCLE_COLORS;
const PICK_CYCLE: (MuscleRole | null)[] = [null, "primary", "secondary", "stabilizer"];
const MAX_VIDEO_MB = 50;
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Escolha do exercício da ficha: busca com lupa, filtro pelo boneco, vídeo do exercício e envio de vídeo na hora. */
export default function ExercisePicker({ exercises, adminId, children, fields = false }: { exercises: PickerExercise[]; adminId: string; children?: ReactNode; fields?: boolean }) {
  const [roles, setRoles] = useState<Record<string, MuscleRole>>({});
  const [picked, setPicked] = useState<string[]>([]); // exercícios marcados, na ordem do clique
  const [mode, setMode] = useState<"ver" | "filtrar">("ver");
  const [query, setQuery] = useState("");
  const [videos, setVideos] = useState<Record<string, string>>({}); // vídeos enviados agora (id → caminho)
  const [uploading, setUploading] = useState(false);
  const [upErr, setUpErr] = useState("");
  const [upOk, setUpOk] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const selIds = Object.keys(roles);
  const byRole = (r: MuscleRole) => selIds.filter(id => roles[id] === r);
  const cycle = (id: string) => setRoles(prev => {
    const next = { ...prev };
    const to = PICK_CYCLE[(PICK_CYCLE.indexOf(prev[id] ?? null) + 1) % PICK_CYCLE.length];
    if (to) next[id] = to; else delete next[id];
    return next;
  });
  const roleList = (e: PickerExercise, r: MuscleRole) => (r === "primary" ? e.primary_muscles : r === "secondary" ? e.secondary_muscles : e.stabilizer_muscles) || [];
  const togglePick = (id: string) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));

  const results = useMemo(() => {
    const q = norm(query.trim());
    let list = exercises;
    if (mode === "filtrar" && selIds.length) {
      // cada músculo marcado vale pelo papel da cor: vermelho = principal, laranja = secundário, azul = estabilizador
      const score = (e: PickerExercise) => selIds.filter(id => roleList(e, roles[id] as MuscleRole).includes(id)).length;
      list = exercises.map(e => ({ e, s: score(e) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.e);
    }
    if (q) list = list.filter(e => norm(e.name).includes(q) || norm(e.category || "").includes(q));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercises, roles, query, mode]);

  const groups = useMemo(() => {
    if (mode === "filtrar" && selIds.length) return [{ label: "", items: results }];
    const m = new Map<string, PickerExercise[]>();
    for (const e of results) { const k = e.category || "Outros"; m.set(k, [...(m.get(k) || []), e]); }
    return [...m.entries()].map(([label, items]) => ({ label, items }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, roles, mode]);

  const chosen = picked.length === 1 ? exercises.find(e => e.id === picked[0]) || null : null;
  const chosenPath = chosen ? (videos[chosen.id] ?? chosen.video_path ?? null) : null;
  const chosenUrl = chosen ? chosen.video_url ?? null : null;
  const hasVideo = (e: PickerExercise) => !!(videos[e.id] ?? e.video_path ?? e.video_url);

  function pick(id: string) { togglePick(id); setUpErr(""); setUpOk(""); }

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

  // músculos dos exercícios marcados (vêm da biblioteca); principal vence secundário, que vence estabilizador
  const shownRoles = useMemo(() => {
    const out: Record<string, MuscleRole> = {};
    const rank: Record<MuscleRole, number> = { primary: 3, secondary: 2, stabilizer: 1 };
    for (const id of picked) {
      const e = exercises.find(x => x.id === id);
      if (!e) continue;
      for (const r of ["primary", "secondary", "stabilizer"] as MuscleRole[]) for (const m of roleList(e, r)) if (!out[m] || rank[r] > rank[out[m]]) out[m] = r;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked, exercises]);
  const showPicked = mode === "ver";
  const mapRoles = showPicked ? shownRoles : roles;
  const mapBy = (r: MuscleRole) => Object.keys(mapRoles).filter(id => mapRoles[id] === r);
  const pickedList = picked.map(id => exercises.find(e => e.id === id)).filter((e): e is PickerExercise => !!e);
  const allShownPicked = results.length > 0 && results.every(e => picked.includes(e.id));

  return (
    <div className="space-y-3">
      <div>
        <span className="label">Boneco</span>
        <div className="mb-2 inline-flex rounded-full border border-gold/40 bg-black/60 p-0.5" role="group" aria-label="Modo do boneco">
          {([["ver", "Músculos dos marcados"], ["filtrar", "Filtrar a lista"]] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setMode(k)} aria-pressed={mode === k}
              className={`rounded-full px-3.5 py-1 text-[12px] font-semibold transition ${mode === k ? "bg-gold-soft text-black" : "text-neutral-200 hover:text-gold-light"}`}>{l}</button>
          ))}
        </div>
        {showPicked ? (
          <p className="mb-2 text-xs text-neutral-400">{picked.length ? "Músculos dos exercícios marcados, como estão salvos na biblioteca." : "Marque exercícios na lista e o boneco mostra a musculatura de cada um (vem da biblioteca)."}</p>
        ) : (
          <p className="mb-2 text-xs text-neutral-400">Toque no músculo: <b style={{ color: PICK_COLORS.primary }}>1º toque = principal (vermelho)</b>, <b style={{ color: PICK_COLORS.secondary }}>2º = secundário (laranja)</b>, <b style={{ color: PICK_COLORS.stabilizer }}>3º = estabilizador (azul)</b>, 4º tira. A lista mostra os exercícios que usam o músculo naquele papel.</p>
        )}
        <div className="rounded-2xl border border-neutral-800 bg-black/30 p-3">
          <MuscleMap primary={mapBy("primary")} secondary={mapBy("secondary")} stabilizer={mapBy("stabilizer")} onMuscleClick={showPicked ? undefined : cycle} solidColors={PICK_COLORS} className="mx-auto max-w-[480px]" />
        </div>
        {!showPicked && selIds.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {selIds.map(id => {
              const r = roles[id] as MuscleRole;
              return (
                <button key={id} type="button" onClick={() => cycle(id)} title="Toque para mudar o papel"
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold text-white"
                  style={{ borderColor: PICK_COLORS[r], background: PICK_COLORS[r] + "33" }}>
                  {muscleLabel(id)} · {ROLE_LABELS[r]}
                </button>
              );
            })}
            <button type="button" onClick={() => setRoles({})} className="text-xs text-gold-soft underline">Limpar músculos</button>
          </div>
        )}
      </div>

      {picked.map(id => <input key={id} type="hidden" name="exercise_id" value={id} />)}
      <input type="text" required tabIndex={-1} aria-hidden="true" value={picked.length ? "ok" : ""} onChange={() => {}} className="pointer-events-none absolute h-px w-px opacity-0" />

      <div>
        <span className="label">Biblioteca de exercícios{results.length ? ` (${results.length})` : ""}</span>
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gold" />
          <input ref={searchRef} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar exercício pelo nome…" aria-label="Buscar exercício"
            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (results[0]) togglePick(results[0].id); } }}
            className="input !pl-9" autoComplete="off" />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-neutral-400">Toque nos exercícios para marcar um ou vários.</span>
          {results.length > 0 && results.length <= 60 && (
            <button type="button" className="text-gold-soft underline" onClick={() => setPicked(p => allShownPicked ? p.filter(id => !results.some(r => r.id === id)) : [...p, ...results.map(r => r.id).filter(id => !p.includes(id))])}>
              {allShownPicked ? "Desmarcar os exibidos" : `Marcar os ${results.length} exibidos`}
            </button>
          )}
        </div>
        <div className="mt-2 max-h-96 overflow-y-auto rounded-xl border border-neutral-800 bg-black/30" role="listbox" aria-multiselectable="true" aria-label="Exercícios">
          {results.length === 0 ? <p className="p-4 text-sm text-neutral-500">{(mode === "filtrar" && selIds.length) || query ? "Nenhum exercício encontrado. Tente outro nome ou limpe o filtro." : "Biblioteca vazia."}</p> : groups.map(g => (
            <div key={g.label || "lista"}>
              {g.label && <p className="sticky top-0 z-10 bg-[#0e0d0a] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-soft">{g.label}</p>}
              {g.items.map(ex => {
                const on = picked.includes(ex.id);
                return (
                  <button key={ex.id} type="button" role="option" aria-selected={on} onClick={() => pick(ex.id)}
                    className={`flex w-full items-center gap-3 border-t border-neutral-900 px-3 py-2.5 text-left text-sm transition ${on ? "bg-gold/15" : "hover:bg-gold/10"}`}>
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[12px] font-bold ${on ? "border-gold bg-gold text-black" : "border-neutral-600 text-transparent"}`}>✓</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{ex.name}</span>
                      <span className="block truncate text-[11px] text-neutral-500">{(ex.primary_muscles || []).map(muscleLabel).join(", ") || ex.category || ""}</span>
                    </span>
                    {hasVideo(ex) && <Video size={14} className="shrink-0 text-gold" aria-label="Tem vídeo" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="mt-1 text-xs text-neutral-500">Dica: digite parte do nome e aperte Enter para marcar o primeiro da lista.</p>
      </div>

      {pickedList.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-gold/30 bg-gold/[.04] p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="label !mb-0">{pickedList.length === 1 ? "Exercício escolhido" : `${pickedList.length} exercícios marcados`}</p>
            <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => setPicked([])}>Limpar</button>
          </div>
          {pickedList.length > 1 ? (
            <>
              <ol className="space-y-1 text-sm">
                {pickedList.map((e, i) => (
                  <li key={e.id} className="flex items-center gap-2">
                    <span className="w-5 text-right text-xs text-gold-soft">{i + 1}.</span>
                    <span className="min-w-0 flex-1 truncate">{e.name}</span>
                    <button type="button" onClick={() => togglePick(e.id)} className="text-neutral-400 hover:text-white" aria-label={`Tirar ${e.name}`}><X size={14} /></button>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-neutral-400">Entram na ordem marcada, sem séries e repetições. Depois de adicionar, preencha cada um na lista da ficha.</p>
            </>
          ) : chosen && (
            <>
              <div>
                <p className="font-semibold">{chosen.name}</p>
                <p className="text-xs text-neutral-500">{(chosen.primary_muscles || []).map(muscleLabel).join(", ") || chosen.category || ""}</p>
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
            </>
          )}
        </div>
      )}

      {picked.length <= 1 && children}
      {picked.length <= 1 && fields && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><PlanItemFields cardio={isCardio(exercises.find(e => e.id === picked[0])?.category)} /></div>
      )}
      <div className="flex justify-end">
        <SubmitButton pendingText="Adicionando..."><Plus size={16} /> {picked.length > 1 ? `Adicionar ${picked.length} exercícios à ficha` : "Adicionar à ficha"}</SubmitButton>
      </div>
    </div>
  );
}
