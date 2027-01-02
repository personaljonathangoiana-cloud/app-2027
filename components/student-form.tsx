import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/confirm-button";
import type { Student } from "@/lib/types";
import { PhoneInput, EmailInput } from "@/components/validated-fields";
import InstagramField from "@/components/instagram-field";
import { isValidInstagram } from "@/lib/instagram";

export default function StudentForm({ action, student, submitLabel }: { action: (fd: FormData) => Promise<void>; student?: Student | null; submitLabel: string }) {
  const st = student;
  return (
    <form action={action} className="space-y-6">
      <div className="card space-y-4 p-5 sm:p-6">
        <h3 className="card-title">Dados pessoais</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome completo *" className="sm:col-span-2"><input name="full_name" required minLength={2} maxLength={120} defaultValue={st?.full_name} className="input" placeholder="Ex.: Ana Silva" /></Field>
          <Field label="WhatsApp"><PhoneInput defaultValue={st?.phone || ""} /></Field>
          <Field label="E-mail"><EmailInput defaultValue={st?.email || ""} /></Field>
          <Field label="Instagram" className="sm:col-span-2"><InstagramField defaultValue={(() => { const ig = (st as { instagram?: string | null } | null | undefined)?.instagram || ""; return isValidInstagram(ig) ? ig : ""; })()} /></Field>
          <Field label="Data de nascimento"><input name="birth_date" type="date" defaultValue={st?.birth_date || ""} className="input" /></Field>
          <Field label="Início do acompanhamento"><input name="start_date" type="date" defaultValue={st?.start_date || new Date().toISOString().slice(0, 10)} className="input" /></Field>
          <Field label="Tipo de treino">
            <select name="remote_training" defaultValue={st?.remote_training ? "1" : "0"} className="input"><option value="0">Presencial</option><option value="1">À distância (o aluno treina pelo app)</option></select>
          </Field>
          {st && (
            <Field label="Status">
              <select name="status" defaultValue={st.status} className="input"><option value="active">Ativo</option><option value="inactive">Inativo</option></select>
            </Field>
          )}
        </div>
      </div>
      <div className="card space-y-4 p-5 sm:p-6">
        <h3 className="card-title">Plano e mensalidade</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Valor da mensalidade (R$)"><input name="monthly_fee" inputMode="decimal" defaultValue={st?.monthly_fee ?? ""} className="input" placeholder="350,00" /></Field>
          <Field label="Dia de vencimento"><input name="due_day" type="number" min={1} max={31} defaultValue={st?.due_day ?? ""} className="input" placeholder="10" /></Field>
        </div>
      </div>
      <div className="card space-y-4 p-5 sm:p-6">
        <h3 className="card-title">Objetivos e saúde</h3>
        <Field label="Objetivos"><textarea name="goals" defaultValue={st?.goals || ""} className="input" placeholder="Hipertrofia, emagrecimento, condicionamento..." /></Field>
        <Field label="Restrições / lesões / cuidados"><textarea name="restrictions" defaultValue={st?.restrictions || ""} className="input" placeholder="Ex.: dor no joelho direito, evitar impacto" /></Field>
        <Field label="Observações internas"><textarea name="notes" defaultValue={st?.notes || ""} className="input" placeholder="Visível apenas para você" /></Field>
        <p className="text-xs text-neutral-500">Registre somente o necessário para o acompanhamento (LGPD). Informações de saúde devem ter o consentimento do aluno.</p>
      </div>
      <div className="flex justify-end"><SubmitButton>{submitLabel}</SubmitButton></div>
    </form>
  );
}
