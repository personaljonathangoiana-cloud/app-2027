import { requireAdmin } from "@/lib/auth";
import { EmptyState, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { isUuid } from "@/lib/forms";
import { KINDS, STATUS_COLOR, kindLabel, type Metric } from "@/lib/posture";
import { rows } from "@/lib/types";
import { GitCompare } from "lucide-react";

export const metadata = { title: "Comparar avaliações posturais" };

type Row = { id: string; assessed_at: string; kind: string; image_path: string; metrics: Metric[]; created_at: string };
const num = (d: string) => { const m = d.replace("%", "").replace("°", "").replace(",", ".").trim(); const n = parseFloat(m); return Number.isFinite(n) ? n : null; };
const unit = (d: string) => (d.includes("%") ? "%" : d.includes("°") ? "°" : "");

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ aluno?: string; tipo?: string; a?: string; b?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  if (!sp.aluno || !isUuid(sp.aluno)) return <div className="animate-in"><PageHeader title="Comparar avaliações posturais" back="/admin/avaliacoes/postural" /><div className="card"><EmptyState Icon={GitCompare} title="Escolha um aluno" text="Abra o aluno em Avaliação postural e toque em Comparar." /></div></div>;
  const aluno = sp.aluno;
  const { data: st } = await supabase.from("students").select("full_name").eq("id", aluno).maybeSingle();
  const tipo = KINDS.some(k => k.key === sp.tipo) ? sp.tipo! : "frente";
  const { data } = await supabase.from("posture_assessments").select("id, assessed_at, kind, image_path, metrics, created_at").eq("student_id", aluno).eq("kind", tipo).order("assessed_at").order("created_at");
  const list = rows<Row>(data);
  const A = list.find(r => r.id === sp.a) || list[0];
  const B = list.find(r => r.id === sp.b) || (list.length > 1 ? list[list.length - 1] : undefined);
  const paths = [A, B].filter((r): r is Row => !!r).map(r => r.image_path);
  const signed = paths.length ? (await supabase.storage.from("student-progress").createSignedUrls(paths, 3600)).data || [] : [];
  const url = new Map(signed.map((x: { path: string | null; signedUrl: string | null }) => [x.path, x.signedUrl]));
  const keys = A && B ? A.metrics.filter(m => B.metrics.some(n => n.key === m.key)) : [];
  const opt = (r: Row) => `${fmtDate(r.assessed_at)}`;

  return (
    <div className="animate-in">
      <PageHeader title={`Comparar — ${st?.full_name || "Aluno"}`} subtitle="Mesmo tipo de avaliação, em datas diferentes." back={`/admin/avaliacoes/postural?aluno=${aluno}`} />
      <form className="card mb-4 grid gap-3 p-3 sm:grid-cols-4" action="/admin/avaliacoes/postural/comparar">
        <input type="hidden" name="aluno" value={aluno} />
        <select name="tipo" defaultValue={tipo} className="input">{KINDS.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}</select>
        <select name="a" defaultValue={A?.id} className="input">{list.map(r => <option key={r.id} value={r.id}>Antes: {opt(r)}</option>)}</select>
        <select name="b" defaultValue={B?.id} className="input">{list.map(r => <option key={r.id} value={r.id}>Depois: {opt(r)}</option>)}</select>
        <button className="btn-gold">Comparar</button>
      </form>

      {list.length < 2 || !A || !B ? <div className="card"><EmptyState Icon={GitCompare} title={`Precisa de 2 avaliações de "${kindLabel(tipo)}"`} text="Registre outra avaliação do mesmo tipo para comparar." /></div> : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {[{ r: A, t: "Antes" }, { r: B, t: "Depois" }].map(({ r, t }) => {
              const u = url.get(r.image_path);
              return (
                <div key={r.id} className="card p-3">
                  <p className="mb-2 text-sm font-semibold">{t} · {fmtDate(r.assessed_at)}</p>
                  {u
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={u} alt={`${t}`} className="w-full rounded-xl border border-neutral-800 object-contain" />
                    : <div className="rounded-xl border border-neutral-800 p-6 text-center text-xs text-neutral-500">Imagem indisponível</div>}
                </div>
              );
            })}
          </div>
          <div className="card overflow-hidden">
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Medida</th><th>{fmtDate(A.assessed_at)}</th><th>{fmtDate(B.assessed_at)}</th><th>Diferença</th></tr></thead>
              <tbody>{keys.map(m => {
                const n = B.metrics.find(x => x.key === m.key)!;
                const a = num(m.display), b = num(n.display);
                const d = a != null && b != null ? Math.round((b - a) * 10) / 10 : null;
                return (
                  <tr key={m.key}>
                    <td>{m.label}</td>
                    <td>{m.display} <span className="text-[11px]" style={{ color: STATUS_COLOR[m.status] }}>{m.note}</span></td>
                    <td>{n.display} <span className="text-[11px]" style={{ color: STATUS_COLOR[n.status] }}>{n.note}</span></td>
                    <td className={d == null || d === 0 ? "text-neutral-500" : d < 0 ? "text-emerald-400" : "text-amber-300"}>{d == null ? "—" : `${d > 0 ? "+" : ""}${d.toLocaleString("pt-BR")}${unit(m.display)}`}</td>
                  </tr>
                );
              })}</tbody>
            </table></div>
            <p className="px-4 py-2 text-[11px] text-neutral-500">Verde: a medida diminuiu (mais perto do alinhamento). Âmbar: aumentou. Compare só avaliações feitas com o mesmo enquadramento e os mesmos adesivos.</p>
          </div>
        </div>
      )}
    </div>
  );
}
