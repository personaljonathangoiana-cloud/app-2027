import Link from "next/link";
import { GitCompare, Plus, Trash2, ScanLine } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { deletePosture, updatePostureAnalysis } from "./actions";
import { fmtDate } from "@/lib/format";
import { isUuid } from "@/lib/forms";
import { kindLabel, STATUS_COLOR, type Metric } from "@/lib/posture";
import { rows } from "@/lib/types";

export const metadata = { title: "Avaliação postural" };

type Row = { id: string; student_id: string; assessed_at: string; kind: string; image_path: string; metrics: Metric[]; landmarks?: { s?: boolean }[]; analysis: string | null; students?: { full_name: string } | null };

export default async function PosturePage({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const { aluno } = await searchParams;
  const { supabase } = await requireAdmin();
  const { data: stData } = await supabase.from("students").select("id, full_name").order("full_name");
  const students = rows<{ id: string; full_name: string }>(stData);
  const one = !!aluno && isUuid(aluno);

  let q = supabase.from("posture_assessments").select("*, students(full_name)").order("assessed_at", { ascending: false }).order("created_at", { ascending: false }).limit(one ? 60 : 20);
  if (one) q = q.eq("student_id", aluno);
  const list = rows<Row>((await q).data);
  const signed = list.length ? (await supabase.storage.from("student-progress").createSignedUrls(list.map(r => r.image_path), 3600)).data || [] : [];
  const url = new Map(signed.map((x: { path: string | null; signedUrl: string | null }) => [x.path, x.signedUrl]));
  const name = one ? students.find(s => s.id === aluno)?.full_name || "Aluno" : "";

  return (
    <div className="animate-in">
      <PageHeader title={one ? `Avaliação postural — ${name}` : "Avaliação postural"} subtitle="Fotos e movimentos lidos pela câmera. Só você vê." back="/admin/avaliacoes"
        actions={<>{one && <Link href={`/admin/avaliacoes/postural/comparar?aluno=${aluno}`} className="btn-outline"><GitCompare size={17} /> Comparar</Link>}<Link href={`/admin/avaliacoes/postural/nova${one ? `?aluno=${aluno}` : ""}`} className="btn-gold"><Plus size={17} /> Nova avaliação postural</Link></>} />
      <form className="card mb-4 flex flex-wrap items-center gap-3 p-3" action="/admin/avaliacoes/postural">
        <select name="aluno" defaultValue={aluno || ""} className="input min-w-[220px] flex-1">
          <option value="">Ver as mais recentes de todos</option>
          {students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
        </select>
        <button className="btn-ghost">Ver aluno</button>
      </form>

      {list.length === 0 ? <div className="card"><EmptyState Icon={ScanLine} title="Nenhuma avaliação postural" text="Registre a primeira para acompanhar a postura e os movimentos." /></div> : (
        <div className="space-y-4">
          {list.map(r => {
            const img = url.get(r.image_path);
            return (
              <div key={r.id} className="card p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {!one && <Avatar name={r.students?.full_name || "?"} size={32} />}
                    <div>
                      {!one && <Link href={`/admin/avaliacoes/postural?aluno=${r.student_id}`} className="font-semibold hover:text-gold-light">{r.students?.full_name}</Link>}
                      <p className="text-sm text-neutral-300">{kindLabel(r.kind)} · {fmtDate(r.assessed_at)}{(r.landmarks || []).some(p => p.s) ? ` · ${(r.landmarks || []).filter(p => p.s).length} adesivos` : ""}</p>
                    </div>
                  </div>
                  <form action={deletePosture.bind(null, r.id, r.student_id)}><ConfirmButton className="btn-ghost btn-sm hover:!text-red-300" message="Excluir esta avaliação postural e a imagem?"><Trash2 size={13} /></ConfirmButton></form>
                </div>
                <div className="grid gap-4 md:grid-cols-[minmax(0,260px)_1fr]">
                  {img
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <a href={img} target="_blank" rel="noreferrer"><img src={img} alt="Avaliação postural" className="w-full rounded-xl border border-neutral-800 object-contain" /></a>
                    : <div className="rounded-xl border border-neutral-800 p-6 text-center text-xs text-neutral-500">Imagem indisponível</div>}
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(r.metrics || []).map(m => (
                        <div key={m.key} className="rounded-xl border border-neutral-800 bg-[#121212] px-3 py-2">
                          <p className="text-[11px] text-neutral-400">{m.label}</p>
                          <p className="text-[15px] text-neutral-100">{m.display} <span className="text-[11px]" style={{ color: STATUS_COLOR[m.status] }}>{m.note}</span></p>
                        </div>
                      ))}
                    </div>
                    <form action={updatePostureAnalysis.bind(null, r.id, r.student_id)} className="space-y-2">
                      <textarea name="analysis" defaultValue={r.analysis || ""} maxLength={4000} className="input min-h-[110px]" />
                      <button className="btn-outline btn-sm">Salvar texto</button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
