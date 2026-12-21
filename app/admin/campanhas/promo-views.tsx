import { Gift } from "lucide-react";
import { SubmitButton } from "@/components/confirm-button";
import { benefitLabel, dBR, promoState, PROMO_STATE_NAME, type Promotion } from "@/lib/promotions";
import type { Campaign } from "@/lib/marketing";
import { deletePromotion, savePromotion, togglePromotion } from "./promo-actions";

const CLS = { ativa: "badge-green", agendada: "badge-blue", encerrada: "badge-gray", pausada: "badge-gold" } as const;
type Stu = { id: string; full_name: string };

export function PromoForm({ p, students, campaigns, submit }: { p?: Promotion; students: Stu[]; campaigns: Campaign[]; submit: string }) {
  const specific = !!p?.student_ids;
  return (
    <form action={savePromotion} className="space-y-4">
      {p?.id && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2"><span className="label">Título da promoção</span><input name="title" required maxLength={140} defaultValue={p?.title || ""} className="input" placeholder="Ex.: Indique um amigo e ganhe 10%" /></label>
        <label className="block sm:col-span-2"><span className="label">Descrição e condições</span><textarea name="description" maxLength={1500} defaultValue={p?.description || ""} className="input min-h-[80px]" placeholder="Explique como funciona e as regras. O aluno lê isto no app." /></label>
        <label className="block"><span className="label">Tipo de benefício</span>
          <select name="benefit_type" defaultValue={p?.benefit_type || "percent"} className="input"><option value="percent">Desconto em %</option><option value="valor">Desconto em R$</option><option value="bonus">Bônus (aula extra, avaliação etc.)</option></select></label>
        <label className="block"><span className="label">Valor do desconto</span><input name="benefit_value" inputMode="decimal" defaultValue={p?.benefit_value ? String(p.benefit_value).replace(".", ",") : ""} className="input" placeholder="Ex.: 10" /></label>
        <label className="block sm:col-span-2"><span className="label">Se for bônus, descreva o benefício</span><input name="benefit_text" maxLength={120} defaultValue={p?.benefit_text || ""} className="input" placeholder="Ex.: 1 aula bônus" /></label>
        <label className="block"><span className="label">Início</span><input type="date" name="starts_on" required defaultValue={p?.starts_on || ""} className="input" /></label>
        <label className="block"><span className="label">Fim (opcional)</span><input type="date" name="ends_on" defaultValue={p?.ends_on || ""} className="input" /></label>
        <label className="block sm:col-span-2"><span className="label">Campanha ligada (opcional)</span>
          <select name="campaign_id" defaultValue={p?.campaign_id || ""} className="input"><option value="">Nenhuma</option>{campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <fieldset className="space-y-2 rounded-xl border border-neutral-800 p-4">
        <legend className="px-1 text-xs uppercase tracking-wider text-gold-soft">Quem vê</legend>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="audience" value="todos" defaultChecked={!specific} /> Todos os alunos ativos</label>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="audience" value="especificos" defaultChecked={specific} /> Alunos específicos</label>
        <div className="grid max-h-48 gap-1.5 overflow-y-auto pl-6 sm:grid-cols-2">
          {students.map(s => <label key={s.id} className="flex items-center gap-2 text-sm text-neutral-300"><input type="checkbox" name="student_ids" value={s.id} defaultChecked={!!p?.student_ids?.includes(s.id)} /> {s.full_name}</label>)}
        </div>
      </fieldset>
      <fieldset className="space-y-2 rounded-xl border border-neutral-800 p-4">
        <legend className="px-1 text-xs uppercase tracking-wider text-gold-soft">Avisar os alunos (opcional)</legend>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_popup" /> Pop-up na tela do aluno ao abrir o app</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_push" /> Notificação no celular</label>
        <p className="text-xs text-neutral-500">Sem nenhuma opção marcada, a promoção aparece só na tela inicial do aluno. Ao editar, marque de novo se quiser avisar outra vez.</p>
      </fieldset>
      <div className="flex justify-end"><SubmitButton>{submit}</SubmitButton></div>
    </form>
  );
}

export function PromotionsTab({ promos, claims, students, campaigns, today, openNew }: {
  promos: Promotion[]; claims: { promotion_id: string; student_id: string }[]; students: Stu[]; campaigns: Campaign[]; today: string; openNew: boolean;
}) {
  const name = (id: string) => students.find(s => s.id === id)?.full_name || "Aluno";
  return (
    <div className="space-y-6">
      <details open={openNew} className="card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-semibold text-gold-light"><Gift size={18} /> Nova promoção</summary>
        <div className="border-t border-neutral-800 p-5"><PromoForm students={students} campaigns={campaigns} submit="Lançar promoção" /></div>
      </details>
      <div className="card overflow-hidden">
        <p className="border-b border-neutral-800 px-5 py-4 font-semibold">Promoções ({promos.length})</p>
        {promos.length === 0 ? <p className="p-5 text-sm text-neutral-500">Nenhuma promoção lançada. Crie a primeira acima.</p> : (
          <ul className="divide-y divide-neutral-900">{promos.map(p => {
            const st = promoState(p, today);
            const mine = claims.filter(c => c.promotion_id === p.id);
            return (
              <li key={p.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{p.title}</p>
                    <p className="text-sm text-gold-light">{benefitLabel(p)}</p>
                    <p className="text-xs text-neutral-500">{dBR(p.starts_on)}{p.ends_on ? ` a ${dBR(p.ends_on)}` : " (sem data final)"} · {p.student_ids ? `${p.student_ids.length} aluno(s)` : "todos os alunos ativos"}</p>
                  </div>
                  <span className={CLS[st]}>{PROMO_STATE_NAME[st]}</span>
                </div>
                {mine.length > 0 && <p className="mt-2 text-xs text-emerald-300">Querem aproveitar ({mine.length}): {mine.map(c => name(c.student_id)).join(", ")}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <form action={togglePromotion.bind(null, p.id, !p.active)}><button className="btn-outline btn-sm">{p.active ? "Pausar" : "Ativar"}</button></form>
                  <details className="inline-block align-top"><summary className="btn-ghost btn-sm cursor-pointer list-none">Excluir</summary>
                    <form action={deletePromotion.bind(null, p.id)} className="mt-1"><button className="btn-danger btn-sm">Confirmar exclusão</button></form></details>
                </div>
                <details className="mt-3 rounded-xl border border-neutral-800">
                  <summary className="cursor-pointer list-none px-3 py-2 text-xs text-gold-light">Editar</summary>
                  <div className="p-3"><PromoForm p={p} students={students} campaigns={campaigns} submit="Salvar alterações" /></div>
                </details>
              </li>
            );
          })}</ul>)}
      </div>
    </div>
  );
}
