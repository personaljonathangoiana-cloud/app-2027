import { History, Scale, Activity } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { TrendLine } from "@/components/charts-lazy";
import { fmtDate } from "@/lib/format";
import { MEASUREMENTS } from "@/lib/measurements";
import { rows, type Assessment, type WorkoutSession } from "@/lib/types";

export const metadata = { title: "Minha evolução" };
const fmtN = (v: number | null | undefined, unit = "") => (v == null ? "—" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}${unit}`);

export default async function StudentEvolution() {
  const ctx = await requireStudent();
  const db = createServiceClient();
  const [aRes, sRes] = await Promise.all([
    db.from("physical_assessments").select("*").eq("student_id", ctx.student.id).order("assessed_at"),
    db.from("workout_sessions").select("*").eq("student_id", ctx.student.id).order("completed_at", { ascending: false }).limit(40)
  ]);
  const assessments = rows<Assessment>(aRes.data);
  const sessions = rows<WorkoutSession>(sRes.data);
  const first = assessments[0], last = assessments[assessments.length - 1];
  const short = (d: string) => { const [, m, dd] = d.split("-"); return `${dd}/${m}`; };
  const latestPhotos = [...assessments].reverse().find(a => a.photo_paths?.length);
  let photoUrls: string[] = [];
  if (latestPhotos?.photo_paths?.length) {
    const { data } = await db.storage.from("student-progress").createSignedUrls(latestPhotos.photo_paths, 1800);
    photoUrls = (data || []).map((d: { signedUrl: string | null }) => d.signedUrl).filter((u: string | null): u is string => !!u);
  }
  const delta = (a?: number | null, b?: number | null, unit = "") => {
    if (a == null || b == null || assessments.length < 2) return null;
    const d = Math.round((Number(b) - Number(a)) * 10) / 10;
    return <span className={`text-xs ${d < 0 ? "text-emerald-400" : d > 0 ? "text-amber-300" : "text-neutral-500"}`}>{d > 0 ? "+" : ""}{d.toLocaleString("pt-BR")}{unit} desde o início</span>;
  };

  return (
    <div className="space-y-6 animate-in">
      <h1 className="font-display text-2xl font-bold">Minha evolução</h1>

      {assessments.length === 0 ? (
        <div className="card p-6 text-center text-sm text-neutral-400"><Scale className="mx-auto mb-2 text-gold" />Suas avaliações físicas aparecerão aqui depois que seu personal registrar a primeira.</div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3">
            <div className="card p-4"><p className="text-xs text-neutral-400">Peso atual</p><p className="font-display text-2xl font-bold">{fmtN(last.weight_kg, " kg")}</p>{delta(first.weight_kg, last.weight_kg, " kg")}</div>
            <div className="card p-4"><p className="text-xs text-neutral-400">% de gordura</p><p className="font-display text-2xl font-bold">{fmtN(last.body_fat_percent, "%")}</p>{delta(first.body_fat_percent, last.body_fat_percent, "%")}</div>
          </section>
          {assessments.length > 1 && (
            <section className="card p-4"><p className="card-title mb-2">Peso ao longo do tempo</p><div className="h-48"><TrendLine unit=" kg" data={assessments.map(a => ({ label: short(a.assessed_at), value: a.weight_kg == null ? null : Number(a.weight_kg) }))} /></div></section>
          )}
          <section className="card overflow-hidden">
            <p className="border-b border-neutral-800 px-4 py-3 text-sm font-semibold">Medidas (cm) — {fmtDate(last.assessed_at)}</p>
            <ul className="grid grid-cols-2 gap-px bg-neutral-900">
              {MEASUREMENTS.filter(m => last.measurements?.[m.key] != null).map(m => (
                <li key={m.key} className="bg-[#0d0d0d] p-3"><p className="text-xs text-neutral-500">{m.label}</p><p className="font-semibold">{fmtN(last.measurements?.[m.key])}</p>{delta(first.measurements?.[m.key], last.measurements?.[m.key])}</li>
              ))}
            </ul>
            {!MEASUREMENTS.some(m => last.measurements?.[m.key] != null) && <p className="p-4 text-sm text-neutral-500">Sem medidas nesta avaliação.</p>}
          </section>
          {photoUrls.length > 0 && (
            <section className="card p-4">
              <p className="card-title mb-3">Fotos — {fmtDate(latestPhotos!.assessed_at)}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <div className="flex gap-2 overflow-x-auto">{photoUrls.map(u => <img key={u} src={u} alt="Foto de evolução" className="h-44 w-32 shrink-0 rounded-xl object-cover" />)}</div>
            </section>
          )}
        </>
      )}

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold"><History size={18} className="text-gold" /> Treinos realizados</h2>
        {sessions.length === 0 ? <div className="card p-6 text-center text-sm text-neutral-400">Finalize seu primeiro treino para começar o histórico. 💪</div> : (
          <ul className="card divide-y divide-neutral-800">
            {sessions.map(s => (
              <li key={s.id} className="flex items-center gap-3 p-4">
                <Activity size={18} className="shrink-0 text-gold" />
                <div className="min-w-0 flex-1"><p className="font-medium">{s.plan_name || "Treino"}</p><p className="text-xs capitalize text-neutral-500">{fmtDate(s.completed_at, { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p></div>
                <div className="text-right text-xs text-neutral-400">{s.duration_minutes ? `${s.duration_minutes} min` : ""}{s.effort ? <span className="block">esforço {s.effort}/10</span> : null}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
