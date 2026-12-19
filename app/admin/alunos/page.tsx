import Link from "next/link";
import { Plus, Search, Users, KeyRound } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import QuickSignup from "@/components/quick-signup";
import { Avatar, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { fmtDate, money } from "@/lib/format";
import { rows, type Student } from "@/lib/types";

export const metadata = { title: "Alunos" };

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { q = "", status = "active" } = await searchParams;
  const { supabase, user } = await requireAdmin();
  const { data: cfg } = await supabase.from("trainer_settings").select("display_name, quick_signup_message").eq("admin_id", user.id).maybeSingle();
  const settings = (cfg || {}) as { display_name?: string; quick_signup_message?: string | null };
  let query = supabase.from("students").select("*").order("full_name");
  if (status === "active" || status === "inactive") query = query.eq("status", status);
  if (q.trim()) query = query.ilike("full_name", `%${q.trim().replace(/[%_,()]/g, "")}%`);
  const [{ data }, { data: codes }, { data: sessions }] = await Promise.all([
    query,
    supabase.from("student_access_codes").select("student_id, code_hint, last_used_at").eq("active", true),
    supabase.from("student_sessions").select("student_id, last_seen_at").is("revoked_at", null).order("last_seen_at", { ascending: false })
  ]);
  const students = rows<Student>(data);
  const codeBy = new Map(rows<{ student_id: string; code_hint: string | null }>(codes).map(c => [c.student_id, c]));
  const lastSeen = new Map<string, string>();
  for (const sRow of rows<{ student_id: string; last_seen_at: string }>(sessions)) if (!lastSeen.has(sRow.student_id)) lastSeen.set(sRow.student_id, sRow.last_seen_at);

  const filters = [{ k: "active", l: "Ativos" }, { k: "inactive", l: "Inativos" }, { k: "all", l: "Todos" }];
  return (
    <div className="animate-in">
      <PageHeader title="Alunos" subtitle="Cadastre, acompanhe e libere o acesso ao app." actions={<><QuickSignup compact personalName={settings.display_name || "Jonathan"} savedMessage={settings.quick_signup_message ?? null} /><Link href="/admin/alunos/novo" className="btn-gold"><Plus size={17} /> Novo aluno</Link></>} />
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <form className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input name="q" defaultValue={q} placeholder="Buscar por nome..." className="input !pl-9" />
          <input type="hidden" name="status" value={status} />
        </form>
        <div className="flex gap-1">
          {filters.map(f => <Link key={f.k} href={`/admin/alunos?status=${f.k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={status === f.k ? "tab-active" : "tab"}>{f.l}</Link>)}
        </div>
      </div>
      <div className="card overflow-hidden">
        {students.length === 0 ? (
          <EmptyState Icon={Users} title={q ? "Nenhum aluno encontrado" : "Nenhum aluno cadastrado"} text="Cadastre seu primeiro aluno e gere o código de acesso dele ao app."
            action={<Link href="/admin/alunos/novo" className="btn-gold btn-sm"><Plus size={14} /> Cadastrar aluno</Link>} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Aluno</th><th>Contato</th><th>Mensalidade</th><th>Acesso ao app</th><th>Status</th></tr></thead>
              <tbody>
                {students.map(st => {
                  const code = codeBy.get(st.id);
                  const seen = lastSeen.get(st.id);
                  return (
                    <tr key={st.id}>
                      <td>
                        <Link href={`/admin/alunos/${st.id}`} className="flex items-center gap-3 hover:text-gold-light">
                          <Avatar name={st.full_name} size={38} />
                          <div><p className="font-semibold">{st.full_name}</p><p className="text-xs text-neutral-500">desde {fmtDate(st.start_date)}</p></div>
                        </Link>
                      </td>
                      <td className="text-neutral-300">{st.phone || st.email || "—"}</td>
                      <td>{st.monthly_fee ? <>{money(st.monthly_fee, true)}<span className="block text-xs text-neutral-500">{st.due_day ? `vence dia ${st.due_day}` : ""}</span></> : "—"}</td>
                      <td>
                        {code ? <span className="inline-flex items-center gap-1.5 text-xs text-neutral-300"><KeyRound size={13} className="text-gold" /> ••••{code.code_hint}</span> : <span className="text-xs text-neutral-500">Sem código</span>}
                        {seen && <span className="block text-[11px] text-neutral-500">visto {fmtDate(seen, { dateStyle: "short", timeStyle: "short" })}</span>}
                      </td>
                      <td><StatusBadge status={st.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
