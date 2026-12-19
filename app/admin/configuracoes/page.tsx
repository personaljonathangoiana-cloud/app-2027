import { headers } from "next/headers";
import { Bell, History, KeyRound, Palette, Smartphone, UserRound } from "lucide-react";
import { requireAdmin, getSettings } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/confirm-button";
import CopyButton from "@/components/copy-button";
import HeroUpload from "@/components/hero-upload";
import SavepointActionsRow from "@/components/savepoint-actions-row";
import { createServiceClient } from "@/lib/supabase/admin";
import { createSavepoint, deleteSavepoint, restoreSavepoint } from "./savepoint-actions";
import { changePassword, saveNotifySettings, saveSettings } from "./actions";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const { user } = await requireAdmin();
  const st = await getSettings();
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "";
  const proto = h.get("x-forwarded-proto") || "https";
  const { data: sps } = await createServiceClient().from("savepoints").select("id, name, auto, counts, created_at").eq("admin_id", user.id).order("created_at", { ascending: false }).limit(20);
  const savepoints = (sps || []) as { id: string; name: string; auto: boolean; counts: Record<string, number>; created_at: string }[];
  const studentLink = `${proto}://${host}/aluno`;
  return (
    <div className="mx-auto max-w-4xl animate-in">
      <PageHeader title="Configurações" subtitle="Personalize sua marca e sua conta." />
      <form action={saveSettings} className="space-y-5">
        <div className="card space-y-4 p-5 sm:p-6">
          <h3 className="card-title"><Palette size={18} className="text-gold" /> Marca e painel</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">Seu nome (saudação “Olá, ...!”)</span><input name="display_name" defaultValue={st.display_name} className="input" /></label>
            <label className="block"><span className="label">WhatsApp profissional</span><input name="whatsapp" defaultValue={st.whatsapp || ""} className="input" placeholder="(11) 99999-9999" /></label>
            <label className="block"><span className="label">Nome da marca</span><input name="brand_name" defaultValue={st.brand_name} className="input" /></label>
            <label className="block"><span className="label">Subtítulo</span><input name="brand_subtitle" defaultValue={st.brand_subtitle} className="input" /></label>
            <label className="block sm:col-span-2"><span className="label">Frase do banner (a 1ª palavra fica em destaque dourado)</span><input name="motto" defaultValue={st.motto} maxLength={140} className="input" /></label>
            <label className="block"><span className="label">Meta de faturamento mensal (R$)</span><input name="monthly_goal" inputMode="decimal" defaultValue={String(st.monthly_goal).replace(".", ",")} className="input" /></label>
          </div>
          <div><span className="label">Foto do banner do dashboard</span><HeroUpload adminId={user.id} initial={st.hero_image_url} /></div>
          <div className="flex justify-end"><SubmitButton>Salvar</SubmitButton></div>
        </div>
      </form>

      <div id="savepoints" className="card mt-5 space-y-3 p-5 sm:p-6">
        <h3 className="card-title"><History size={18} className="text-gold" /> Save points (ponto de restauração)</h3>
        <p className="text-xs text-neutral-400">Guarda uma cópia de todos os dados do app: alunos, pagamentos, treinos, agenda, mensagens, avisos, financeiro (DRE) e configurações. Se algo der errado, restaure e o app volta a esse momento. Fotos e vídeos enviados não são alterados.</p>
        <form action={createSavepoint} className="flex flex-col gap-2 sm:flex-row">
          <input name="name" maxLength={100} placeholder="Nome (opcional), ex.: Antes de mudar pacotes" className="input flex-1" />
          <SubmitButton>Criar save point agora</SubmitButton>
        </form>
        {savepoints.length === 0 ? <p className="py-3 text-center text-sm text-neutral-500">Nenhum save point ainda.</p> : (
          <ul className="divide-y divide-neutral-800">
            {savepoints.map(sp => (
              <li key={sp.id} className="py-3 text-sm">
                <p className="font-medium">{sp.name}{sp.auto && <span className="ml-2 rounded-full border border-neutral-700 px-2 py-0.5 text-[10px] text-neutral-400">automático</span>}</p>
                <p className="text-xs text-neutral-500">{new Date(sp.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })} · {sp.counts?.students ?? 0} alunos · {sp.counts?.payments ?? 0} pagamentos · {sp.counts?.workout_plans ?? 0} fichas · {sp.counts?.appointments ?? 0} aulas na agenda</p>
                <SavepointActionsRow name={sp.name} restore={restoreSavepoint.bind(null, sp.id)} remove={deleteSavepoint.bind(null, sp.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="card mt-5 space-y-3 p-5 sm:p-6">
        <h3 className="card-title"><Smartphone size={18} className="text-gold" /> Link do app para os alunos</h3>
        <p className="text-sm text-neutral-400">Envie este link junto com o código de cada aluno. No celular, eles podem instalar o app na tela inicial.</p>
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-800 bg-black/50 p-3">
          <code className="flex-1 break-all text-sm text-gold-light">{studentLink}</code>
          <CopyButton text={studentLink} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="card space-y-2 p-5 sm:p-6">
          <h3 className="card-title"><UserRound size={18} className="text-gold" /> Conta</h3>
          <p className="text-sm text-neutral-400">E-mail de acesso</p>
          <p className="font-medium">{user.email}</p>
          <p className="pt-2 text-xs text-neutral-500">Último login: {user.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—"}</p>
        </div>
        <form action={saveNotifySettings} className="card space-y-3 p-5 sm:p-6 md:col-span-2">
          <h3 className="card-title"><Bell size={18} className="text-gold" /> Notificações do aluno</h3>
          <p className="text-xs text-neutral-500">Aula agendada, aula cancelada ou alterada, mensagens, avisos e “Publicar ficha” são sempre enviados. Abaixo, o que você pode ligar ou desligar.</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_class_reminder" defaultChecked={(st as { notify_class_reminder?: boolean }).notify_class_reminder ?? true} /> Lembrete de aula 1 hora antes</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_fee" defaultChecked={(st as { notify_fee?: boolean }).notify_fee ?? true} /> Lembrete de renovação na última aula do pacote</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_overdue" defaultChecked={(st as { notify_overdue?: boolean }).notify_overdue ?? true} /> Aviso único de atraso (primeira aula além do pacote, ou após vencimento, sem pagamento registrado)</label>
          <SubmitButton>Salvar notificações</SubmitButton>
        </form>
        <form action={changePassword} className="card space-y-3 p-5 sm:p-6">
          <h3 className="card-title"><KeyRound size={18} className="text-gold" /> Alterar senha</h3>
          <input name="password" type="password" required minLength={10} autoComplete="new-password" className="input" placeholder="Nova senha (mín. 10 caracteres)" />
          <input name="password2" type="password" required minLength={10} autoComplete="new-password" className="input" placeholder="Repita a nova senha" />
          <SubmitButton className="btn-outline w-full">Alterar senha</SubmitButton>
        </form>
      </div>
    </div>
  );
}
