import Link from "next/link";
import { CalendarClock, CircleDollarSign, Copy, Megaphone, Percent, PiggyBank, TrendingUp, UserCheck, UserPlus } from "lucide-react";
import { StatCard } from "@/components/ui";
import { money, waLink } from "@/lib/format";
import {
  CHANNELS, KINDS, KIND_NAME, ORIGINS, STAGES, STAGE_NAME, STATUSES, STATUS_NAME, statsFor, type Campaign, type Lead, type MAction, type Season, type Stats
} from "@/lib/marketing";
import LeadStageSelect from "@/components/lead-stage-select";
import CopyButton from "@/components/copy-button";
import { SubmitButton } from "@/components/confirm-button";
import { deleteAiNote, deleteCampaign, deleteLead, deleteMAction, duplicateCampaign, saveCampaign, saveLead, saveMAction, setCampaignStatus, setLeadStage, toggleMAction } from "./actions";
import type { ReactivationItem, RenewalItem } from "@/lib/marketing-data";

const dBR = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const ST_CLS: Record<string, string> = { ativa: "badge-green", programada: "badge-blue", rascunho: "badge-gray", encerrada: "badge-gold", cancelada: "badge-red" };

function Del({ action, label = "Excluir" }: { action: (fd: FormData) => void | Promise<void>; label?: string }) {
  return (
    <details className="inline-block align-top">
      <summary className="btn-ghost btn-sm cursor-pointer list-none">{label}</summary>
      <form action={action} className="mt-1"><button className="btn-danger btn-sm">Confirmar exclusão</button></form>
    </details>
  );
}
const Empty = ({ text }: { text: string }) => <p className="p-5 text-sm text-neutral-500">{text}</p>;
const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl border border-neutral-800 bg-black/30 px-3 py-2"><p className="text-[11px] text-neutral-500">{label}</p><p className="text-sm font-semibold">{value}</p></div>
);

/* --------------------------------- formulários --------------------------------- */
export function CampaignForm({ c, submit }: { c?: Partial<Campaign>; submit: string }) {
  return (
    <form action={saveCampaign} className="space-y-4">
      {c?.id && <input type="hidden" name="id" value={c.id} />}
      {c?.season_key && <input type="hidden" name="season_key" value={c.season_key} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2"><span className="label">Nome da campanha</span><input name="name" required maxLength={140} defaultValue={c?.name || ""} className="input" /></label>
        <label className="block"><span className="label">Tipo</span><select name="kind" defaultValue={c?.kind || "captacao"} className="input">{KINDS.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}</select></label>
        <label className="block"><span className="label">Status</span><select name="status" defaultValue={c?.status || "rascunho"} className="input">{STATUSES.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select></label>
        <label className="block sm:col-span-2"><span className="label">Objetivo comercial</span><input name="objective" maxLength={600} defaultValue={c?.objective || ""} className="input" /></label>
        <label className="block sm:col-span-2"><span className="label">Público-alvo</span><input name="audience" maxLength={600} defaultValue={c?.audience || ""} className="input" /></label>
        <label className="block sm:col-span-2"><span className="label">Descrição da estratégia</span><textarea name="strategy" maxLength={3000} defaultValue={c?.strategy || ""} className="input min-h-[90px]" /></label>
        <label className="block sm:col-span-2"><span className="label">Oferta ou condição especial</span><input name="offer" maxLength={600} defaultValue={c?.offer || ""} className="input" /></label>
        <label className="block"><span className="label">Início</span><input type="date" name="starts_on" defaultValue={c?.starts_on || ""} className="input" /></label>
        <label className="block"><span className="label">Encerramento</span><input type="date" name="ends_on" defaultValue={c?.ends_on || ""} className="input" /></label>
        <label className="block"><span className="label">Canal de divulgação</span><select name="channel" defaultValue={c?.channel || "Instagram"} className="input">{CHANNELS.map(x => <option key={x}>{x}</option>)}</select></label>
        <label className="block"><span className="label">Meta de conversão (%)</span><input name="conversion_goal" inputMode="decimal" defaultValue={c?.conversion_goal ?? ""} className="input" placeholder="Ex.: 20" /></label>
        <label className="block"><span className="label">Orçamento previsto (R$)</span><input name="budget" inputMode="decimal" defaultValue={c?.budget ? String(c.budget).replace(".", ",") : ""} className="input" placeholder="0" /></label>
        <label className="block"><span className="label">Investimento realizado (R$)</span><input name="spent" inputMode="decimal" defaultValue={c?.spent ? String(c.spent).replace(".", ",") : ""} className="input" placeholder="0" /></label>
      </div>
      <div className="flex justify-end"><SubmitButton>{submit}</SubmitButton></div>
    </form>
  );
}

export function LeadForm({ l, campaigns, students, submit }: { l?: Partial<Lead>; campaigns: { id: string; name: string }[]; students: { id: string; full_name: string }[]; submit: string }) {
  return (
    <form action={saveLead} className="space-y-4">
      {l?.id && <input type="hidden" name="id" value={l.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Nome</span><input name="name" required maxLength={140} defaultValue={l?.name || ""} className="input" /></label>
        <label className="block"><span className="label">Telefone / WhatsApp</span><input name="phone" maxLength={30} defaultValue={l?.phone || ""} className="input" placeholder="(11) 99999-9999" /></label>
        <label className="block"><span className="label">Origem do contato</span><select name="origin" defaultValue={l?.origin || "Instagram"} className="input">{ORIGINS.map(o => <option key={o}>{o}</option>)}</select></label>
        <label className="block"><span className="label">Campanha</span><select name="campaign_id" defaultValue={l?.campaign_id || ""} className="input"><option value="">Sem campanha</option>{campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="block"><span className="label">Etapa</span><select name="stage" defaultValue={l?.stage || "interesse"} className="input">{STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <label className="block"><span className="label">Valor vendido (R$)</span><input name="value" inputMode="decimal" defaultValue={l?.value && Number(l.value) ? String(l.value).replace(".", ",") : ""} className="input" placeholder="Preenche sozinho se já for aluno" /></label>
        <label className="block sm:col-span-2"><span className="label">Aluno já cadastrado (evita duplicar)</span>
          <select name="student_id" defaultValue={l?.student_id || ""} className="input"><option value="">Nenhum / procurar pelo telefone</option>{students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></label>
        <label className="block sm:col-span-2"><span className="label">Observações</span><input name="notes" maxLength={1000} defaultValue={l?.notes || ""} className="input" /></label>
      </div>
      <div className="flex justify-end"><SubmitButton>{submit}</SubmitButton></div>
    </form>
  );
}

/* --------------------------------- visão geral --------------------------------- */
export function Overview({ campaigns, leads, actions, seasons, today, renewals, reactivation }: {
  campaigns: Campaign[]; leads: Lead[]; actions: MAction[]; seasons: Season[]; today: string; renewals: number; reactivation: number;
}) {
  const spent = campaigns.reduce((t, c) => t + Number(c.spent || 0), 0);
  const st = statsFor(leads, spent);
  const active = campaigns.filter(c => c.status === "ativa").length, planned = campaigns.filter(c => c.status === "programada").length;
  const todo = actions.filter(a => !a.done).sort((a, b) => (a.due_on || "9999").localeCompare(b.due_on || "9999")).slice(0, 5);
  const next = seasons.slice(0, 3);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Campanhas ativas" value={String(active)} Icon={Megaphone} />
        <StatCard label="Programadas" value={String(planned)} Icon={CalendarClock} />
        <StatCard label="Leads gerados" value={String(st.leads)} Icon={UserPlus} />
        <StatCard label="Novos alunos" value={String(st.contracts)} Icon={UserCheck} />
        <StatCard label="Taxa de conversão" value={pct(st.conversion)} Icon={Percent} />
        <StatCard label="Receita das campanhas" value={money(st.revenue)} Icon={CircleDollarSign} />
        <StatCard label="Investimento" value={money(st.spent)} Icon={PiggyBank} />
        <StatCard label="ROI" value={st.roi === null ? "—" : pct(st.roi)} Icon={TrendingUp} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Próximas oportunidades</p>
          <ul className="divide-y divide-neutral-900">
            {next.map(s => (
              <li key={s.key} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{s.title}</p><p className="text-xs text-neutral-500">{dBR(s.date)} · começar até {dBR(s.startBy)}</p></div>
                {today >= s.startBy ? <span className="badge-gold">Hora de começar</span> : <span className="badge-gray">Em breve</span>}
                <Link href={`/admin/campanhas?aba=campanhas&sazonal=${s.key}`} className="btn-outline btn-sm">Criar</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="card overflow-hidden">
          <p className="border-b border-neutral-800 px-5 py-4 font-semibold">O que fazer agora</p>
          <ul className="divide-y divide-neutral-900">
            <li className="flex items-center justify-between px-5 py-3"><span className="text-sm">{renewals} aluno(s) com pacote acabando ou concluído</span><Link href="/admin/campanhas?aba=relatorios" className="btn-ghost btn-sm">Ver</Link></li>
            <li className="flex items-center justify-between px-5 py-3"><span className="text-sm">{reactivation} aluno(s) para reativar</span><Link href="/admin/campanhas?aba=relatorios" className="btn-ghost btn-sm">Ver</Link></li>
            {todo.map(a => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3"><span className="min-w-0 truncate text-sm">{a.title}</span><span className={`shrink-0 text-xs ${a.due_on && a.due_on < today ? "text-red-400" : "text-neutral-500"}`}>{a.due_on ? dBR(a.due_on) : "sem data"}</span></li>
            ))}
            {todo.length === 0 && <li className="px-5 py-3 text-sm text-neutral-500">Nenhuma ação de marketing pendente.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- calendário sazonal ----------------------------- */
export function SeasonCalendar({ seasons, campaigns, today }: { seasons: Season[]; campaigns: Campaign[]; today: string }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-400">Datas e estações com oportunidade comercial, com o prazo ideal para começar a divulgar. Um clique cria a campanha já preenchida.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {seasons.map(s => {
          const made = campaigns.find(c => c.season_key === `${s.key}:${s.date}`);
          const now = today >= s.startBy;
          return (
            <div key={s.key + s.date} className={`card space-y-3 p-5 ${now && !made ? "border-gold/40" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-[11px] uppercase tracking-wider text-gold-soft">{dBR(s.date)}</p><p className="font-display text-lg font-bold">{s.title}</p></div>
                {made ? <span className="badge-green">Campanha criada</span> : now ? <span className="badge-gold">Hora de começar</span> : <span className="badge-gray">Começar até {dBR(s.startBy)}</span>}
              </div>
              <p className="text-sm text-neutral-300">{s.theme}</p>
              <ul className="list-disc space-y-0.5 pl-5 text-xs text-neutral-400"><li>Público: {s.audience}</li><li>Oferta sugerida: {s.offer}</li><li>Canal: {s.channel}</li>{s.ideas.map(i => <li key={i}>{i}</li>)}</ul>
              <div className="flex justify-end">{made ? <Link href="/admin/campanhas?aba=campanhas" className="btn-ghost btn-sm">Ver campanha</Link> : <Link href={`/admin/campanhas?aba=campanhas&sazonal=${s.key}`} className="btn-gold btn-sm">Criar campanha</Link>}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------- campanhas ---------------------------------- */
function CampaignCard({ c, st }: { c: Campaign; st: Stats }) {
  const goal = c.conversion_goal !== null ? Number(c.conversion_goal) : null;
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-wider text-gold-soft">{KIND_NAME[c.kind] || c.kind}</p>
          <p className="font-medium">{c.name}</p>
          <p className="text-xs text-neutral-500">{dBR(c.starts_on)} a {dBR(c.ends_on)}{c.channel ? ` · ${c.channel}` : ""}</p>
        </div>
        <span className={ST_CLS[c.status] || "badge-gray"}>{STATUS_NAME[c.status] || c.status}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Mini label="Leads" value={String(st.leads)} /><Mini label="Contratos" value={String(st.contracts)} />
        <Mini label={goal !== null ? `Conversão (meta ${pct(goal)})` : "Conversão"} value={pct(st.conversion)} /><Mini label="Receita" value={money(st.revenue)} />
        <Mini label="Investimento" value={money(st.spent)} /><Mini label="ROI" value={st.roi === null ? "—" : pct(st.roi)} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {STATUSES.filter(x => x.key !== c.status && x.key !== "rascunho").map(x => (
          <form key={x.key} action={setCampaignStatus.bind(null, c.id, x.key)}><button className="btn-outline btn-sm">{x.key === "ativa" ? "Ativar" : x.key === "programada" ? "Programar" : x.key === "encerrada" ? "Encerrar" : "Cancelar"}</button></form>
        ))}
        <form action={duplicateCampaign.bind(null, c.id)}><button className="btn-ghost btn-sm"><Copy size={13} /> Duplicar</button></form>
        <Del action={deleteCampaign.bind(null, c.id)} />
      </div>
      <details className="mt-3 rounded-xl border border-neutral-800">
        <summary className="cursor-pointer list-none px-3 py-2 text-xs text-gold-light">Ver detalhes e editar</summary>
        <div className="space-y-3 p-3">
          {(c.objective || c.audience || c.offer || c.strategy) && (
            <dl className="space-y-1 text-xs text-neutral-300">
              {c.objective && <div><dt className="inline text-neutral-500">Objetivo: </dt><dd className="inline">{c.objective}</dd></div>}
              {c.audience && <div><dt className="inline text-neutral-500">Público: </dt><dd className="inline">{c.audience}</dd></div>}
              {c.offer && <div><dt className="inline text-neutral-500">Oferta: </dt><dd className="inline">{c.offer}</dd></div>}
              {c.strategy && <div><dt className="inline text-neutral-500">Estratégia: </dt><dd className="inline whitespace-pre-line">{c.strategy}</dd></div>}
              <div><dt className="inline text-neutral-500">Orçamento previsto: </dt><dd className="inline">{money(c.budget)}</dd></div>
            </dl>
          )}
          <CampaignForm c={c} submit="Salvar alterações" />
        </div>
      </details>
    </li>
  );
}

export function CampaignsTab({ campaigns, leads, prefill, openNew }: { campaigns: Campaign[]; leads: Lead[]; prefill?: Partial<Campaign>; openNew: boolean }) {
  const byC = (id: string) => leads.filter(l => l.campaign_id === id);
  const current = campaigns.filter(c => ["rascunho", "programada", "ativa"].includes(c.status));
  const library = campaigns.filter(c => ["encerrada", "cancelada"].includes(c.status));
  const ranked = campaigns.map(c => ({ c, s: statsFor(byC(c.id), Number(c.spent || 0)) })).filter(x => x.s.leads > 0).sort((a, b) => (b.s.roi ?? -1e9) - (a.s.roi ?? -1e9) || b.s.revenue - a.s.revenue).slice(0, 3);
  return (
    <div className="space-y-6">
      <details open={openNew} className="card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-semibold text-gold-light"><Megaphone size={18} /> Nova campanha</summary>
        <div className="border-t border-neutral-800 p-5"><CampaignForm c={prefill} submit="Criar campanha" /></div>
      </details>
      <div className="card overflow-hidden">
        <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Em andamento e planejadas ({current.length})</p>
        {current.length === 0 ? <Empty text="Nenhuma campanha em andamento. Crie uma acima ou use o Calendário sazonal." /> : <ul className="divide-y divide-neutral-900">{current.map(c => <CampaignCard key={c.id} c={c} st={statsFor(byC(c.id), Number(c.spent || 0))} />)}</ul>}
      </div>
      <div className="card overflow-hidden">
        <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Biblioteca de campanhas ({library.length})</p>
        {ranked.length > 0 && (
          <div className="border-b border-neutral-800 px-5 py-4">
            <p className="mb-2 text-xs uppercase tracking-wider text-gold-soft">Estratégias com melhor desempenho</p>
            <ol className="space-y-1 text-sm">{ranked.map(({ c, s }, i) => <li key={c.id}>{i + 1}. <span className="font-medium">{c.name}</span> <span className="text-neutral-500">· {s.contracts} contrato(s) · {money(s.revenue)}{s.roi !== null ? ` · ROI ${pct(s.roi)}` : ""}</span></li>)}</ol>
          </div>
        )}
        {library.length === 0 ? <Empty text="As campanhas encerradas aparecem aqui, com resultados, para você reaproveitar." /> : <ul className="divide-y divide-neutral-900">{library.map(c => <CampaignCard key={c.id} c={c} st={statsFor(byC(c.id), Number(c.spent || 0))} />)}</ul>}
      </div>
    </div>
  );
}

/* ----------------------------- ações de marketing ----------------------------- */
export function ActionsTab({ actions, campaigns, today }: { actions: MAction[]; campaigns: Campaign[]; today: string }) {
  const name = (id: string | null) => campaigns.find(c => c.id === id)?.name || "Sem campanha";
  const open = actions.filter(a => !a.done).sort((a, b) => (a.due_on || "9999").localeCompare(b.due_on || "9999"));
  const done = actions.filter(a => a.done);
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-3 text-sm text-neutral-400">Comece uma campanha a partir de um modelo pronto:</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {KINDS.map(k => (
            <Link key={k.key} href={`/admin/campanhas?aba=campanhas&modelo=${k.key}`} className="card p-4 transition hover:border-gold/40">
              <p className="font-semibold">{k.label}</p><p className="mt-1 text-xs text-neutral-400">{k.desc}</p>
            </Link>
          ))}
        </div>
      </div>
      <details className="card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-semibold text-gold-light">Nova ação de execução</summary>
        <form action={saveMAction} className="grid gap-4 border-t border-neutral-800 p-5 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="label">O que precisa ser feito</span><input name="title" required maxLength={200} className="input" placeholder="Ex.: postar sequência de Stories da campanha" /></label>
          <label className="block"><span className="label">Campanha</span><select name="campaign_id" className="input"><option value="">Sem campanha</option>{campaigns.filter(c => !["encerrada", "cancelada"].includes(c.status)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="block"><span className="label">Canal</span><select name="channel" className="input">{CHANNELS.map(x => <option key={x}>{x}</option>)}</select></label>
          <label className="block"><span className="label">Prazo</span><input type="date" name="due_on" className="input" /></label>
          <label className="block"><span className="label">Observação</span><input name="notes" maxLength={600} className="input" /></label>
          <div className="flex justify-end sm:col-span-2"><SubmitButton>Adicionar ação</SubmitButton></div>
        </form>
      </details>
      <div className="card overflow-hidden">
        <p className="border-b border-neutral-800 px-5 py-4 font-semibold">A fazer ({open.length})</p>
        {open.length === 0 ? <Empty text="Nenhuma ação pendente." /> : (
          <ul className="divide-y divide-neutral-900">{open.map(a => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1"><p className="font-medium">{a.title}</p><p className="text-xs text-neutral-500">{name(a.campaign_id)}{a.channel ? ` · ${a.channel}` : ""}{a.notes ? ` · ${a.notes}` : ""}</p></div>
              <span className={`text-xs ${a.due_on && a.due_on < today ? "text-red-400" : "text-neutral-500"}`}>{a.due_on ? dBR(a.due_on) : "sem prazo"}</span>
              <form action={toggleMAction.bind(null, a.id, true)}><button className="btn-outline btn-sm">Concluir</button></form>
              <Del action={deleteMAction.bind(null, a.id)} />
            </li>))}
          </ul>)}
      </div>
      {done.length > 0 && (
        <div className="card overflow-hidden">
          <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Concluídas ({done.length})</p>
          <ul className="divide-y divide-neutral-900">{done.slice(0, 15).map(a => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-neutral-500">
              <p className="min-w-0 flex-1 truncate line-through">{a.title}</p>
              <form action={toggleMAction.bind(null, a.id, false)}><button className="btn-ghost btn-sm">Reabrir</button></form>
              <Del action={deleteMAction.bind(null, a.id)} />
            </li>))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ----------------------------------- leads ----------------------------------- */
export function LeadsTab({ leads, campaigns, students, filter }: {
  leads: Lead[]; campaigns: Campaign[]; students: { id: string; full_name: string }[]; filter: { campanha: string; etapa: string };
}) {
  const campName = (id: string | null) => campaigns.find(c => c.id === id)?.name || "Sem campanha";
  const stuName = (id: string | null) => students.find(s => s.id === id)?.full_name || null;
  const shown = leads.filter(l => (!filter.campanha || (filter.campanha === "none" ? !l.campaign_id : l.campaign_id === filter.campanha)) && (!filter.etapa || l.stage === filter.etapa));
  const cs = campaigns.map(c => ({ id: c.id, name: c.name }));
  const total = statsFor(leads);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Mini label="Demonstraram interesse" value={String(total.leads)} /><Mini label="Pediram informações" value={String(total.info)} />
        <Mini label="Agendaram experimental" value={String(total.trial)} /><Mini label="Contrataram" value={`${total.contracts} · ${money(total.revenue)}`} />
      </div>
      <details className="card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-semibold text-gold-light"><UserPlus size={18} /> Novo lead</summary>
        <div className="border-t border-neutral-800 p-5"><LeadForm campaigns={cs} students={students} submit="Salvar lead" /></div>
      </details>
      <form method="get" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="aba" value="leads" />
        <label className="block"><span className="label">Campanha</span><select name="campanha" defaultValue={filter.campanha} className="input !w-auto"><option value="">Todas</option><option value="none">Sem campanha</option>{cs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="block"><span className="label">Etapa</span><select name="etapa" defaultValue={filter.etapa} className="input !w-auto"><option value="">Todas</option>{STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <button className="btn-outline">Filtrar</button>
      </form>
      <div className="card overflow-hidden">
        <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Leads ({shown.length})</p>
        {shown.length === 0 ? <Empty text="Nenhum lead por aqui. Cadastre o primeiro acima." /> : (
          <ul className="divide-y divide-neutral-900">{shown.map(l => {
            const sn = stuName(l.student_id);
            return (
              <li key={l.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{l.name}</p>
                    <p className="text-xs text-neutral-500">{l.origin} · {campName(l.campaign_id)}{l.phone ? ` · ${l.phone}` : ""}</p>
                    {sn && <Link href={`/admin/alunos/${l.student_id}`} className="text-xs text-gold-light">Aluno: {sn}</Link>}
                  </div>
                  {l.stage === "contratou" && <span className="text-sm font-semibold text-emerald-400">{money(l.value)}</span>}
                  <LeadStageSelect action={setLeadStage.bind(null, l.id)} stage={l.stage} />
                  {l.phone && <a href={waLink(l.phone, `Oi, ${l.name.split(" ")[0]}! Tudo bem?`)} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">WhatsApp</a>}
                  <Del action={deleteLead.bind(null, l.id)} />
                </div>
                {l.stage === "contratou" && !l.student_id && <p className="mt-2 text-xs text-amber-300">Contratou, mas ainda sem aluno vinculado. Cadastre o aluno e vincule em “Editar” para a receita contar sem duplicar.</p>}
                <details className="mt-3 rounded-xl border border-neutral-800">
                  <summary className="cursor-pointer list-none px-3 py-2 text-xs text-gold-light">Editar</summary>
                  <div className="p-3"><LeadForm l={l} campaigns={cs} students={students} submit="Salvar alterações" /></div>
                </details>
              </li>
            );
          })}</ul>)}
      </div>
      <p className="text-xs text-neutral-500">Etapas: {STAGES.map(s => s.label).join(" → ")}. Ao marcar “Contratou”, o app procura um aluno com o mesmo telefone e vincula, sem duplicar.</p>
    </div>
  );
}

/* --------------------------------- relatórios --------------------------------- */
function Bar({ value, max, label, right }: { value: number; max: number; label: string; right: string }) {
  return (
    <div className="space-y-1"><div className="flex justify-between text-xs"><span className="text-neutral-300">{label}</span><span className="text-neutral-500">{right}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-neutral-800"><div className="h-full rounded-full gold-gradient" style={{ width: `${max ? Math.max(3, Math.round((value / max) * 100)) : 0}%` }} /></div></div>
  );
}
export function ReportsTab({ campaigns, leads, renewals, reactivation }: { campaigns: Campaign[]; leads: Lead[]; renewals: RenewalItem[]; reactivation: ReactivationItem[] }) {
  const rows = campaigns.map(c => ({ c, s: statsFor(leads.filter(l => l.campaign_id === c.id), Number(c.spent || 0)) }));
  const origins = ORIGINS.map(o => { const ls = leads.filter(l => l.origin === o); return { o, n: ls.length, won: ls.filter(l => l.stage === "contratou").length, rev: statsFor(ls).revenue }; }).filter(x => x.n > 0);
  const maxO = Math.max(1, ...origins.map(x => x.n));
  const stageCounts = STAGES.map(s => ({ s, n: leads.filter(l => l.stage === s.key).length }));
  const maxS = Math.max(1, ...stageCounts.map(x => x.n));
  return (
    <div className="space-y-6">
      <div className="card overflow-x-auto">
        <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Resultado por campanha</p>
        {rows.length === 0 ? <Empty text="Crie campanhas e cadastre leads para ver os resultados." /> : (
          <table className="w-full min-w-[680px] text-sm">
            <thead><tr className="text-left text-xs text-neutral-500"><th className="px-5 py-2">Campanha</th><th>Leads</th><th>Contratos</th><th>Conversão</th><th>Receita</th><th>Investido</th><th className="pr-5">ROI</th></tr></thead>
            <tbody className="divide-y divide-neutral-900">{rows.map(({ c, s }) => (
              <tr key={c.id}><td className="px-5 py-2.5 font-medium">{c.name}</td><td>{s.leads}</td><td>{s.contracts}</td><td>{pct(s.conversion)}</td><td>{money(s.revenue)}</td><td>{money(s.spent)}</td><td className="pr-5">{s.roi === null ? "—" : pct(s.roi)}</td></tr>))}
            </tbody>
          </table>)}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-3 p-5"><p className="font-semibold">Funil de leads</p>{stageCounts.map(x => <Bar key={x.s.key} label={x.s.label} value={x.n} max={maxS} right={String(x.n)} />)}</div>
        <div className="card space-y-3 p-5"><p className="font-semibold">De onde vêm os contatos</p>
          {origins.length === 0 ? <p className="text-sm text-neutral-500">Sem leads ainda.</p> : origins.map(x => <Bar key={x.o} label={x.o} value={x.n} max={maxO} right={`${x.n} lead(s) · ${x.won} contrato(s) · ${money(x.rev)}`} />)}</div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card overflow-hidden"><p className="border-b border-neutral-800 px-5 py-4 font-semibold">Renovação de pacotes ({renewals.length})</p>
          {renewals.length === 0 ? <Empty text="Nenhum pacote acabando agora." /> : <ul className="divide-y divide-neutral-900">{renewals.map(r => (
            <li key={r.id} className="flex items-center gap-3 px-5 py-3"><div className="min-w-0 flex-1"><Link href={`/admin/alunos/${r.id}`} className="font-medium hover:text-gold-light">{r.name}</Link><p className="text-xs text-neutral-500">{r.left === 0 ? "Pacote concluído" : `Restam ${r.left} aula(s)`} de {r.total}</p></div>
              {r.phone && <a href={waLink(r.phone, `Oi, ${r.name.split(" ")[0]}! ${r.left === 0 ? "Parabéns por concluir seu pacote! Vamos renovar para manter sua evolução?" : "Seu pacote está na reta final. Quer já garantir a renovação?"}`)} target="_blank" rel="noreferrer" className="btn-outline btn-sm">WhatsApp</a>}</li>))}</ul>}
        </div>
        <div className="card overflow-hidden"><p className="border-b border-neutral-800 px-5 py-4 font-semibold">Para reativar ({reactivation.length})</p>
          {reactivation.length === 0 ? <Empty text="Ninguém para reativar agora." /> : <ul className="divide-y divide-neutral-900">{reactivation.map(r => (
            <li key={r.id} className="flex items-center gap-3 px-5 py-3"><div className="min-w-0 flex-1"><Link href={`/admin/alunos/${r.id}`} className="font-medium hover:text-gold-light">{r.name}</Link><p className="text-xs text-neutral-500">{r.status !== "active" ? "Inativo" : "Ativo"}{r.daysAgo !== null ? ` · última aula há ${r.daysAgo} dias` : " · sem aulas registradas"}</p></div>
              {r.phone && <a href={waLink(r.phone, `Oi, ${r.name.split(" ")[0]}! Sentimos sua falta. Que tal uma aula de retomada com reavaliação esta semana?`)} target="_blank" rel="noreferrer" className="btn-outline btn-sm">WhatsApp</a>}</li>))}</ul>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------ IA ------------------------------------ */
export function AiHistory({ notes }: { notes: { id: string; mode: string; content: string; created_at: string }[] }) {
  return (
    <div className="card overflow-hidden">
      <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Histórico ({notes.length})</p>
      {notes.length === 0 ? <Empty text="Os textos gerados ficam salvos aqui." /> : (
        <ul className="divide-y divide-neutral-900">{notes.map(n => (
          <li key={n.id} className="px-5 py-3">
            <details>
              <summary className="cursor-pointer list-none text-sm"><span className="text-gold-light">{n.mode}</span> <span className="text-xs text-neutral-500">· {new Date(n.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span></summary>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-neutral-200">{n.content}</pre>
              <div className="mt-2 flex gap-2"><CopyButton text={n.content} /><Del action={deleteAiNote.bind(null, n.id)} /></div>
            </details>
          </li>))}
        </ul>)}
    </div>
  );
}
