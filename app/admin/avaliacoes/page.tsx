import Link from "next/link";
import { ClipboardList, Plus, ScanLine, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { TrendLine } from "@/components/charts-lazy";
import { deleteAssessment } from "./actions";
import { fmtDate } from "@/lib/format";
import { isUuid } from "@/lib/forms";
import { MEASUREMENTS } from "@/lib/measurements";
import { rows, type Assessment } from "@/lib/types";

export const metadata = { title: "Avaliações" };

const num = (v: number | null | undefined) => (v == null ? null : Number(v));
const fmtN = (v: number | null | undefined, unit = "") => (v == null ? "—" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}${unit}`);

export default async function AssessmentsPage({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const { aluno } = await searchParams;
  const { supabase } = await requireAdmin();
  const { data: stData } = await supabase.from("students").select("id, full_name").order("full_name");
  const students = rows<{ id: string; full_name: string }>(stData);

  if (!aluno || !isUuid(aluno)) {
    const { data } = await supabase.from("physical_assessments").select("*, students(full_name)").order("assessed_at", { ascending: false }).limit(30);
    const list = rows<Assessment>(data);
    return (
      <div className="animate-in">
        <PageHeader title="Avaliações" subtitle="Peso, medidas, % de gordura e fotos de evolução." actions={<><Link href="/admin/avaliacoes/postural" className="btn-outline"><ScanLine size={17} /> Avaliação postural</Link><Link href="/admin/avaliacoes/nova" className="btn-gold"><Plus size={17} /> Nova avaliação</Link></>} />
        <StudentPicker students={students} />
        <div className="card overflow-hidden">
          {list.length === 0 ? <EmptyState Icon={ClipboardList} title="Nenhuma avaliação registrada" text="Registre a primeira avaliação para acompanhar a evolução dos alunos." /> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Aluno</th><th>Data</th><th>Peso</th><th>% gordura</th><th>Cintura</th></tr></thead>
              <tbody>{list.map(a => (
                <tr key={a.id}>
                  <td><Link href={`/admin/avaliacoes?aluno=${a.student_id}`} className="flex items-center gap-3 hover:text-gold-light"><Avatar name={a.students?.full_name || "?"} size={32} /><span className="font-semibold">{a.students?.full_name}</span></Link></td>
                  <td>{fmtDate(a.assessed_at)}</td><td>{fmtN(a.weight_kg, " kg")}</td><td>{fmtN(a.body_fat_percent, "%")}</td><td>{fmtN(a.measurements?.cintura, " cm")}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      </div>
    );
  }

  const { data } = await supabase.from("physical_assessments").select("*").eq("student_id", aluno).order("assessed_at");
  const list = rows<Assessment>(data);
  const name = students.find(s => s.id === aluno)?.full_name || "Aluno";
  const first = list[0], last = list[list.length - 1];
  const photos = await Promise.all(list.slice().reverse().filter(a => a.photo_paths?.length).slice(0, 4).map(async a => {
    const { data: signed } = await supabase.storage.from("student-progress").createSignedUrls(a.photo_paths || [], 3600);
    return { date: a.assessed_at, urls: (signed || []).map((x: { signedUrl: string | null }) => x.signedUrl).filter((u: string | null): u is string => !!u) };
  }));
  const short = (d: string) => { const [, m, dd] = d.split("-"); return `${dd}/${m}`; };
  const diff = (a?: number | null, b?: number | null, unit = "") => {
    if (a == null || b == null || list.length < 2) return null;
    const d = Math.round((Number(b) - Number(a)) * 10) / 10;
    return <span className={d < 0 ? "text-emerald-400" : d > 0 ? "text-amber-300" : "text-neutral-500"}>{d > 0 ? "+" : ""}{d.toLocaleString("pt-BR")}{unit}</span>;
  };

  return (
    <div className="animate-in">
      <PageHeader title={`Avaliações — ${name}`} back="/admin/avaliacoes" actions={<><Link href={`/admin/avaliacoes/postural?aluno=${aluno}`} className="btn-outline"><ScanLine size={17} /> Avaliação postural</Link><Link href={`/admin/avaliacoes/nova?aluno=${aluno}`} className="btn-gold"><Plus size={17} /> Nova avaliação</Link></>} />
      <StudentPicker students={students} current={aluno} />
      {list.length === 0 ? <div className="card"><EmptyState Icon={ClipboardList} title="Sem avaliações para este aluno" /></div> : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card p-5"><h3 className="card-title mb-2">Peso (kg)</h3><div className="h-56"><TrendLine unit=" kg" data={list.map(a => ({ label: short(a.assessed_at), value: num(a.weight_kg) }))} /></div></div>
            <div className="card p-5"><h3 className="card-title mb-2">% de gordura</h3><div className="h-56"><TrendLine unit="%" data={list.map(a => ({ label: short(a.assessed_at), value: num(a.body_fat_percent) }))} /></div></div>
          </div>
          <div className="card overflow-hidden">
            <p className="border-b border-neutral-800 px-4 py-3 text-sm font-semibold">Comparativo: primeira × última avaliação</p>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Medida</th><th>{fmtDate(first.assessed_at)}</th><th>{fmtDate(last.assessed_at)}</th><th>Diferença</th></tr></thead>
              <tbody>
                <tr><td>Peso</td><td>{fmtN(first.weight_kg, " kg")}</td><td>{fmtN(last.weight_kg, " kg")}</td><td>{diff(first.weight_kg, last.weight_kg, " kg")}</td></tr>
                <tr><td>% gordura</td><td>{fmtN(first.body_fat_percent, "%")}</td><td>{fmtN(last.body_fat_percent, "%")}</td><td>{diff(first.body_fat_percent, last.body_fat_percent, "%")}</td></tr>
                {MEASUREMENTS.filter(m => first.measurements?.[m.key] != null || last.measurements?.[m.key] != null).map(m => (
                  <tr key={m.key}><td>{m.label}</td><td>{fmtN(first.measurements?.[m.key], " cm")}</td><td>{fmtN(last.measurements?.[m.key], " cm")}</td><td>{diff(first.measurements?.[m.key], last.measurements?.[m.key], " cm")}</td></tr>
                ))}
              </tbody>
            </table></div>
          </div>
          {photos.length > 0 && (
            <div className="card p-5">
              <h3 className="card-title mb-4">Fotos de evolução</h3>
              <div className="space-y-4">{photos.map(g => (
                <div key={g.date}><p className="mb-2 text-xs text-neutral-400">{fmtDate(g.date)}</p>
                  <div className="flex flex-wrap gap-3">{g.urls.map((u: string) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Foto de evolução" className="h-40 w-32 rounded-xl border border-neutral-800 object-cover" /></a>
                  ))}</div>
                </div>
              ))}</div>
            </div>
          )}
          <div className="card overflow-hidden">
            <p className="border-b border-neutral-800 px-4 py-3 text-sm font-semibold">Histórico ({list.length})</p>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Data</th><th>Peso</th><th>Altura</th><th>% gordura</th><th>Observações</th><th></th></tr></thead>
              <tbody>{list.slice().reverse().map(a => (
                <tr key={a.id}>
                  <td>{fmtDate(a.assessed_at)}</td><td>{fmtN(a.weight_kg, " kg")}</td><td>{fmtN(a.height_cm, " cm")}</td><td>{fmtN(a.body_fat_percent, "%")}</td>
                  <td className="max-w-[280px] truncate text-neutral-400">{a.notes || "—"}</td>
                  <td className="text-right"><form action={deleteAssessment.bind(null, a.id, aluno)}><ConfirmButton className="btn-ghost btn-sm hover:!text-red-300" message="Excluir esta avaliação e suas fotos?"><Trash2 size={13} /></ConfirmButton></form></td>
                </tr>
              ))}</tbody>
            </table></div>
          </div>
        </div>
      )}
    </div>
  );
}

function StudentPicker({ students, current }: { students: { id: string; full_name: string }[]; current?: string }) {
  return (
    <form className="card mb-4 flex flex-wrap items-center gap-3 p-3" action="/admin/avaliacoes">
      <select name="aluno" defaultValue={current || ""} className="input min-w-[220px] flex-1">
        <option value="">Ver avaliações recentes de todos</option>
        {students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
      </select>
      <button className="btn-ghost">Ver aluno</button>
    </form>
  );
}
