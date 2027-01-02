import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Dumbbell, Wallet, ClipboardList, MessageSquare, Smartphone, Plus, Target, ShieldAlert, History, CalendarDays, MessageCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Avatar, PageHeader, StatusBadge } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import AccessCodePanel from "@/components/access-code-panel";
import { endSessions, generateCode, revokeAccess } from "../actions";
import { isUuid } from "@/lib/forms";
import StartWorkout from "@/components/start-workout";
import { workoutsLabel } from "@/lib/plan-workouts";
import { buildStartPlans, getTodayCheckin } from "@/lib/start-workout-data";
import { setClassAdjust, giveBadge, removeBadge } from "./treino-actions";
import { createPayment } from "@/app/admin/financeiro/actions";
import { PAYMENT_METHODS } from "@/lib/format";
import { getClassBalance } from "@/lib/class-balance";
import { getClassReport } from "@/lib/class-report";
import { endFixedSlot } from "@/app/admin/agenda/actions";
import ClassReportButton from "@/components/class-report";
import { progress } from "@/lib/gamification";
import { fmtDate, focusLabel, money, waLink, todayISO } from "@/lib/format";
import { row, rows, type Assessment, type Payment, type Student, type WorkoutPlan, type WorkoutSession, type Appointment } from "@/lib/types";

export const metadata = { title: "Aluno" };

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  const st = row<Student>(data);
  if (!st) notFound();

  const [codeRes, sessRes, plansRes, paysRes, assessRes, workoutsRes, apptRes, unreadRes] = await Promise.all([
    supabase.from("student_access_codes").select("code_hint, last_used_at, created_at, expires_at").eq("student_id", id).eq("active", true).maybeSingle(),
    supabase.from("student_sessions").select("id, user_agent, last_seen_at").eq("student_id", id).is("revoked_at", null).gt("expires_at", new Date().toISOString()),
    supabase.from("workout_plans").select("*").eq("student_id", id).order("sort_order").order("name"),
    supabase.from("payments").select("*").eq("student_id", id).order("due_at", { ascending: false }).limit(6),
    supabase.from("physical_assessments").select("*").eq("student_id", id).order("assessed_at", { ascending: false }).limit(2),
    supabase.from("workout_sessions").select("*").eq("student_id", id).order("completed_at", { ascending: false }).limit(8),
    supabase.from("appointments").select("*").eq("student_id", id).gte("starts_at", new Date().toISOString()).order("starts_at").limit(3),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("student_id", id).eq("sender", "student").is("read_at", null)
  ]);
  const refBy = (st as { referred_by?: string | null }).referred_by || null;
  const [{ data: refRow }, { count: refCount }] = await Promise.all([
    refBy ? supabase.from("students").select("full_name").eq("id", refBy).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("referred_by", id)
  ]);
  const referrerName = (refRow as { full_name: string } | null)?.full_name || null;
  const code = row<{ code_hint: string | null; last_used_at: string | null }>(codeRes.data);
  const devices = rows<{ id: string; user_agent: string | null; last_seen_at: string }>(sessRes.data);
  const plans = rows<WorkoutPlan>(plansRes.data);
  const payments = rows<Payment>(paysRes.data);
  // Pacote sugerido: o tamanho que este aluno mais comprou (empate: o mais recente); sem histórico, 10 aulas.
  const pkgCount = new Map<number, number>();
  payments.forEach(p => { const c = Number(p.classes || 0); if (c > 0) pkgCount.set(c, (pkgCount.get(c) || 0) + 1); });
  const suggestedClasses = [...pkgCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
  const suggestedAmount = payments.find(p => Number(p.classes || 0) === suggestedClasses && Number(p.amount) > 0)?.amount;
  const assessments = rows<Assessment>(assessRes.data);
  const workouts = rows<WorkoutSession>(workoutsRes.data);
  // treinos feitos à distância: séries, cargas e repetições que o aluno registrou
  type RemoteItem = { session_id: string; exercise_name: string | null; sets_done: number | null; load_kg: number | null; reps_done: number | null; sets_detail: { n?: number; load: number | null; reps: number | null; done?: boolean }[] | null };
  const remoteIds = workouts.filter(w => w.remote).map(w => w.id);
  const remoteItems = remoteIds.length ? rows<RemoteItem>((await supabase.from("workout_session_items").select("session_id, exercise_name, sets_done, load_kg, reps_done, sets_detail").in("session_id", remoteIds)).data) : [];
  const kgTxt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }));
  const itemLine = (it: RemoteItem) => {
    const d = Array.isArray(it.sets_detail) ? it.sets_detail.filter(x => x.done !== false) : [];
    if (d.length) return `${d.length} séries: ${d.map(x => `${kgTxt(x.load)} kg × ${x.reps ?? "—"}`).join(" · ")}`;
    return `${it.sets_done ?? "—"} séries · ${kgTxt(it.load_kg)} kg × ${it.reps_done ?? "—"}`;
  };
  const appts = rows<Appointment>(apptRes.data);
  const today = todayISO();
  const balance = await getClassBalance(supabase, id).catch(() => null);
  const { data: badgeRows } = await supabase.from("student_badges").select("id, title, message, created_at").eq("student_id", id).order("created_at", { ascending: false }).limit(20);
  const { count: ckCount } = await supabase.from("student_checkins").select("id", { count: "exact", head: true }).eq("student_id", id).eq("is_trial", false);
  const xp = progress(ckCount || 0);
  const { data: fxData } = await supabase.from("student_fixed_slots").select("id, weekday, start_time, duration_min").eq("student_id", id).eq("active", true).order("weekday").order("start_time");
  const fixedSlots = (fxData || []) as { id: string; weekday: number; start_time: string; duration_min: number }[];
  const classReport = await getClassReport(supabase as never, { id, full_name: st.full_name }).catch(() => null);
  const [startPlans, todayCheckin] = await Promise.all([buildStartPlans(supabase, id).catch(() => []), getTodayCheckin(supabase, id)]);

  return (
    <div className="animate-in">
      <PageHeader title={st.full_name} back="/admin/alunos" actions={<>
        {st.phone && <a href={waLink(st.phone, `Olá, ${st.full_name.split(" ")[0]}!`)} target="_blank" rel="noreferrer" className="btn-ghost"><MessageCircle size={16} /> WhatsApp</a>}
        <Link href={`/admin/comunicacao/${id}`} className="btn-ghost"><MessageSquare size={16} /> Mensagens{unreadRes.count ? <span className="rounded-full bg-red-600 px-1.5 text-[11px] text-white">{unreadRes.count}</span> : null}</Link>
        <Link href={`/admin/alunos/${id}/editar`} className="btn-outline"><Pencil size={16} /> Editar</Link>
      </>} />

      <div className="mb-4">
        <StartWorkout studentId={id} studentName={st.full_name} plans={startPlans} todayCheckin={todayCheckin} newPlanHref={`/admin/treinos/fichas/nova?aluno=${id}`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {/* Resumo */}
          <div className="card flex flex-wrap items-center gap-5 p-5">
            <Avatar name={st.full_name} size={68} />
            <div className="min-w-[200px] flex-1 space-y-1">
              <div className="flex items-center gap-2"><StatusBadge status={st.status} /><span className="text-xs text-neutral-500">aluno desde {fmtDate(st.start_date)}</span></div>
              <p className="text-sm text-neutral-300">{[st.phone, st.email].filter(Boolean).join(" · ") || "Sem contato cadastrado"}</p>
              {(() => { const ig = (st as { instagram?: string | null }).instagram; if (!ig) return null; return /^[a-z0-9._]+$/.test(ig) ? <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer" className="text-sm text-gold-light hover:underline">@{ig}</a> : <p className="text-xs text-neutral-500">Sem Instagram</p>; })()}
              {((st as { height_m?: number | null }).height_m || (st as { weight_kg?: number | null }).weight_kg) && <p className="text-xs text-neutral-500">{(st as { height_m?: number | null }).height_m ? `Altura: ${String((st as { height_m?: number }).height_m).replace(".", ",")} m` : ""}{(st as { height_m?: number | null }).height_m && (st as { weight_kg?: number | null }).weight_kg ? " · " : ""}{(st as { weight_kg?: number | null }).weight_kg ? `Peso: ${String((st as { weight_kg?: number }).weight_kg).replace(".", ",")} kg` : ""}</p>}
              {st.birth_date && <p className="text-xs text-neutral-500">Nascimento: {fmtDate(st.birth_date)}</p>}
              {referrerName && refBy && <p className="text-xs text-neutral-500">Indicado por <a href={`/admin/alunos/${refBy}`} className="text-gold-light hover:underline">{referrerName}</a></p>}
              {(refCount || 0) > 0 && <p className="text-xs text-neutral-500">Indicou {refCount} {refCount === 1 ? "aluno" : "alunos"}</p>}
            </div>
            <div className="text-right"><p className="text-xs text-neutral-500">Mensalidade</p><p className="font-display text-2xl font-bold">{money(st.monthly_fee, true)}</p>{st.due_day && <p className="text-xs text-neutral-500">vence dia {st.due_day}</p>}</div>
          </div>
          {(st.goals || st.restrictions || st.notes) && (
            <div className="grid gap-4 md:grid-cols-3">
              {st.goals && <InfoCard Icon={Target} title="Objetivos" text={st.goals} />}
              {st.restrictions && <InfoCard Icon={ShieldAlert} title="Restrições" text={st.restrictions} warn />}
              {st.notes && <InfoCard Icon={ClipboardList} title="Observações" text={st.notes} />}
            </div>
          )}

          {/* Fichas */}
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="card-title"><Dumbbell size={19} className="text-gold" /> Fichas de treino</h3>
              <Link href={`/admin/treinos/fichas/nova?aluno=${id}`} className="btn-gold btn-sm"><Plus size={14} /> Nova ficha</Link>
            </div>
            {plans.length === 0 ? <p className="py-6 text-center text-sm text-neutral-500">Nenhuma ficha criada para este aluno.</p> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {plans.map(p => (
                  <Link key={p.id} href={`/admin/treinos/fichas/${p.id}`} className="rounded-xl border border-neutral-800 bg-black/40 p-4 transition hover:border-gold/40">
                    <div className="flex items-center justify-between"><p className="font-semibold">{p.name}</p>{p.active ? <span className="badge-green">Ativa</span> : <span className="badge-gray">Inativa</span>}</div>
                    <p className="mt-1 text-xs text-neutral-400">{focusLabel(p.focus)} · {workoutsLabel(p)}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Histórico de treinos */}
            <div className="card p-5">
              <h3 className="card-title mb-3"><History size={19} className="text-gold" /> Treinos realizados</h3>
              {workouts.length === 0 ? <p className="py-6 text-center text-sm text-neutral-500">O aluno ainda não registrou treinos no app.</p> : (
                <ul className="divide-y divide-neutral-800 text-sm">
                  {workouts.map(w => (
                    <li key={w.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div><p className="font-medium">{w.plan_name || "Treino"}{w.remote && <span className="ml-2 rounded-full border border-gold/50 bg-gold/10 px-2 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-gold-soft">À distância</span>}</p>{w.notes && <p className="line-clamp-1 text-xs text-neutral-500">“{w.notes}”</p>}</div>
                        <div className="text-right text-xs text-neutral-400">{fmtDate(w.completed_at, { dateStyle: "short", timeStyle: "short" })}{w.duration_minutes ? <span className="block">{w.duration_minutes} min</span> : null}{w.effort ? <span className="block">esforço {w.effort}/10</span> : null}</div>
                      </div>
                      {w.remote && remoteItems.some(it => it.session_id === w.id) && (
                        <details className="mt-1.5 text-xs text-neutral-300">
                          <summary className="cursor-pointer text-gold-soft">Ver séries, cargas e repetições</summary>
                          <ul className="mt-1.5 space-y-1">
                            {remoteItems.filter(it => it.session_id === w.id).map((it, k) => (
                              <li key={k}><span className="font-medium text-white">{it.exercise_name || "Exercício"}</span><span className="block text-neutral-400">{itemLine(it)}</span></li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {/* Pagamentos */}
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="card-title"><Wallet size={19} className="text-gold" /> Pagamentos</h3>
                <Link href={`/admin/financeiro?aluno=${id}`} className="text-xs text-gold-soft">Ver financeiro</Link>
              </div>
              <details className="mb-3 rounded-xl border border-gold/30 bg-gold/[.04] open:bg-black/30">
                <summary className="btn-gold btn-sm w-full cursor-pointer list-none justify-center">+ Novo pacote de aulas</summary>
                <form action={createPayment} className="grid gap-3 p-3 sm:grid-cols-2">
                  <input type="hidden" name="student_id" value={id} />
                  <input type="hidden" name="back" value={`/admin/alunos/${id}`} />
                  <label className="block"><span className="label">Quantidade de aulas *</span>
                    <input name="classes" type="number" min={1} max={200} required list="pacotes" placeholder="10" defaultValue={suggestedClasses} className="input" />
                    <datalist id="pacotes"><option value="10" /><option value="5" /><option value="4" /></datalist></label>
                  <label className="block"><span className="label">Valor do pacote (R$) *</span>
                    <input name="amount" type="number" step="0.01" min={0} required placeholder="200" defaultValue={suggestedAmount != null ? String(suggestedAmount) : undefined} className="input" /></label>
                  <label className="block"><span className="label">Data do pagamento *</span>
                    <input name="due_at" type="date" required defaultValue={today} className="input" /></label>
                  <label className="block"><span className="label">Forma de pagamento</span>
                    <select name="payment_method" className="input" defaultValue="Pix">{PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}</select></label>
                  <label className="block sm:col-span-2"><span className="label">Observação</span>
                    <input name="notes" maxLength={300} defaultValue="Pacote de aulas" className="input" /></label>
                  <label className="flex items-center gap-2 text-xs text-neutral-300 sm:col-span-2"><input type="checkbox" name="paid_now" defaultChecked /> Já recebi o pagamento (as aulas entram no saldo na hora)</label>
                  <button className="btn-gold sm:col-span-2">Lançar pacote</button>
                </form>
              </details>
              {balance?.hasPackages && (
                <p className={`mb-2 rounded-xl border px-3 py-2 text-xs ${balance.remaining > 0 ? "border-gold/30 text-gold-light" : "border-amber-500/40 text-amber-300"}`}>
                  Saldo de aulas: <b>{balance.remaining}</b> {balance.remaining === 1 ? "restante" : "restantes"} ({balance.credits} pagas · {balance.used} feitas{balance.late > 0 ? `, ${balance.late} descontada${balance.late > 1 ? "s" : ""} sem desmarcar` : ""})
                </p>
              )}
              {(ckCount || 0) > 0 && <p className="mb-2 rounded-xl border border-gold/30 px-3 py-2 text-xs text-gold-light">Nível <b>{xp.level}</b> · {xp.title} · {xp.xp} XP · {xp.medals.length} {xp.medals.length === 1 ? "medalha" : "medalhas"}</p>}
              {classReport && <div className="mb-2"><ClassReportButton report={classReport} /></div>}
              <details className="mb-2 rounded-xl border border-gold/30">
                <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-gold-light">Dar medalha ao aluno{(badgeRows || []).length > 0 ? ` · ${(badgeRows || []).length} dada${(badgeRows || []).length > 1 ? "s" : ""}` : ""}</summary>
                <form action={giveBadge.bind(null, id)} className="grid gap-2 p-3">
                  <input name="title" required maxLength={60} list="badge-ideas" placeholder="Ex.: Superação" className="input" />
                  <datalist id="badge-ideas"><option value="Superação" /><option value="Voltou com tudo" /><option value="Foco total" /><option value="Aluno do mês" /><option value="Recorde pessoal" /></datalist>
                  <textarea name="message" maxLength={240} rows={2} placeholder="Mensagem para o aluno (opcional)" className="input" />
                  <button className="btn-gold btn-sm">Entregar medalha</button>
                </form>
                {(badgeRows || []).length > 0 && (
                  <ul className="divide-y divide-neutral-800 border-t border-neutral-800 text-xs">
                    {(badgeRows as { id: string; title: string; message: string | null; created_at: string }[]).map(b => (
                      <li key={b.id} className="flex items-center justify-between gap-2 px-3 py-2"><span><b className="text-gold-light">{b.title}</b>{b.message ? ` · ${b.message}` : ""}</span>
                        <form action={removeBadge.bind(null, id, b.id)}><ConfirmButton message="Remover esta medalha do aluno?" className="btn-ghost btn-sm !text-red-300">Remover</ConfirmButton></form></li>
                    ))}
                  </ul>
                )}
              </details>
              {balance?.hasPackages && (
                <form action={setClassAdjust.bind(null, id)} className="mb-3 flex items-center gap-2 text-xs text-neutral-400">
                  <label htmlFor="adjust" className="flex-1">Aulas já usadas antes do app (ajuste manual)</label>
                  <input id="adjust" name="adjust" type="number" min={0} max={200} defaultValue={balance.adjust} className="input !w-20 !py-1.5 text-center" />
                  <button className="btn-outline btn-sm">Salvar</button>
                </form>
              )}
              {payments.length === 0 ? <p className="py-6 text-center text-sm text-neutral-500">Nenhum lançamento.</p> : (
                <ul className="divide-y divide-neutral-800 text-sm">
                  {payments.map(p => {
                    const late = p.status === "pending" && !!p.due_at && p.due_at < today;
                    return (
                      <li key={p.id} className="flex items-center justify-between py-2.5">
                        <div><p className="font-medium">{money(p.amount, true)}</p><p className="text-xs text-neutral-500">{p.classes ? `${p.classes} aulas · ` : ""}{fmtDate(p.due_at)}</p></div>
                        <StatusBadge status={late ? "overdue" : p.status} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card card-glow p-5">
            <h3 className="card-title mb-4"><Smartphone size={19} className="text-gold" /> Acesso ao app</h3>
            <AccessCodePanel action={generateCode.bind(null, id)} studentName={st.full_name} phone={st.phone} hint={code?.code_hint || null} hasCode={!!code} expiresAt={(code as { expires_at?: string | null } | null)?.expires_at || null} />
            {code?.last_used_at && <p className="mt-3 text-xs text-neutral-500">Último login com código: {fmtDate(code.last_used_at, { dateStyle: "short", timeStyle: "short" })}</p>}
            <div className="mt-4 border-t border-neutral-800 pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">Aparelhos conectados ({devices.length})</p>
              {devices.length === 0 ? <p className="text-xs text-neutral-500">Nenhum aparelho conectado.</p> : (
                <ul className="mb-3 space-y-1 text-xs text-neutral-400">
                  {devices.map(d => <li key={d.id}>• {deviceName(d.user_agent)} — visto {fmtDate(d.last_seen_at, { dateStyle: "short", timeStyle: "short" })}</li>)}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                {devices.length > 0 && <form action={endSessions.bind(null, id)}><ConfirmButton className="btn-ghost btn-sm" message="Desconectar todos os aparelhos deste aluno? Ele precisará digitar o código novamente.">Desconectar aparelhos</ConfirmButton></form>}
                {(code || devices.length > 0) && <form action={revokeAccess.bind(null, id)}><ConfirmButton message="Bloquear o acesso? O código será desativado e os aparelhos desconectados.">Bloquear acesso</ConfirmButton></form>}
              </div>
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="card-title"><CalendarDays size={19} className="text-gold" /> Próximas aulas</h3>
              <Link href={`/admin/agenda?aluno=${id}#nova`} className="text-xs text-gold-soft">Agendar</Link>
            </div>
            {fixedSlots.length > 0 && (
              <div className="mb-3 space-y-1.5">
                {fixedSlots.map(f => (
                  <form key={f.id} action={endFixedSlot.bind(null, id, f.id)} className="flex items-center justify-between gap-2 rounded-xl border border-gold/30 px-3 py-2 text-xs text-gold-light">
                    <span>Horário fixo: <b>{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][f.weekday]} {f.start_time.slice(0, 5)}</b> · {f.duration_min} min</span>
                    <ConfirmButton message="Encerrar este horário fixo? As aulas futuras desse horário serão canceladas." className="btn-ghost btn-sm !text-red-300">Encerrar</ConfirmButton>
                  </form>
                ))}
              </div>
            )}
            {appts.length === 0 ? <p className="text-sm text-neutral-500">Sem aulas agendadas.</p> : (
              <ul className="space-y-2 text-sm">{appts.map(a => <li key={a.id} className="flex justify-between"><span>{fmtDate(a.starts_at, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span><span className="text-neutral-400">{a.category}</span></li>)}</ul>
            )}
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="card-title"><ClipboardList size={19} className="text-gold" /> Última avaliação</h3>
              <Link href={`/admin/avaliacoes/nova?aluno=${id}`} className="text-xs text-gold-soft">Nova avaliação</Link>
            </div>
            {assessments.length === 0 ? <p className="text-sm text-neutral-500">Nenhuma avaliação registrada.</p> : (
              <div className="grid grid-cols-3 gap-2 text-center">
                <Metric label="Peso" value={assessments[0].weight_kg} unit="kg" prev={assessments[1]?.weight_kg} />
                <Metric label="Gordura" value={assessments[0].body_fat_percent} unit="%" prev={assessments[1]?.body_fat_percent} />
                <Metric label="Altura" value={assessments[0].height_cm} unit="cm" />
                <Link href={`/admin/avaliacoes?aluno=${id}`} className="col-span-3 mt-2 text-xs text-gold-soft">Ver histórico completo ({fmtDate(assessments[0].assessed_at)})</Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoCard({ Icon, title, text, warn }: { Icon: typeof Target; title: string; text: string; warn?: boolean }) {
  return (
    <div className={`card p-4 ${warn ? "!border-amber-700/40" : ""}`}>
      <p className={`mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${warn ? "text-amber-300" : "text-gold-soft"}`}><Icon size={14} /> {title}</p>
      <p className="whitespace-pre-line text-sm text-neutral-300">{text}</p>
    </div>
  );
}

function Metric({ label, value, unit, prev }: { label: string; value: number | null; unit: string; prev?: number | null }) {
  const diff = value != null && prev != null ? Math.round((Number(value) - Number(prev)) * 10) / 10 : null;
  return (
    <div className="rounded-xl border border-neutral-800 bg-black/40 p-3">
      <p className="text-[11px] text-neutral-500">{label}</p>
      <p className="font-display text-lg font-bold">{value != null ? `${Number(value).toLocaleString("pt-BR")}${unit}` : "—"}</p>
      {diff !== null && diff !== 0 && <p className={`text-[11px] ${diff < 0 ? "text-emerald-400" : "text-amber-300"}`}>{diff > 0 ? "+" : ""}{diff.toLocaleString("pt-BR")}{unit}</p>}
    </div>
  );
}

function deviceName(ua: string | null) {
  if (!ua) return "Aparelho";
  if (/iphone/i.test(ua)) return "iPhone";
  if (/ipad/i.test(ua)) return "iPad";
  if (/android/i.test(ua)) return "Android";
  if (/windows/i.test(ua)) return "Windows";
  if (/mac os/i.test(ua)) return "Mac";
  return "Navegador";
}
