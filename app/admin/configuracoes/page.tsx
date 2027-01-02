import { headers } from "next/headers";
import { Bell, KeyRound, Palette, Smartphone, UserRound, Wallet } from "lucide-react";
import { requireAdmin, getSettings } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/confirm-button";
import CopyButton from "@/components/copy-button";
import HeroUpload from "@/components/hero-upload";
import RecipePhotoUpload from "@/components/recipe-photo-upload";
import { getHandle } from "@/lib/infinitepay";
import { changePassword, saveNotifySettings, savePaymentsStore, savePix, saveSettings } from "./actions";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const { user } = await requireAdmin();
  const ipOn = !!(await getHandle(user.id));
  const st = await getSettings();
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "";
  const proto = h.get("x-forwarded-proto") || "https";
  const studentLink = `${proto}://${host}/aluno`;
  const ts = st as unknown as { marmita_delivery_fee?: number | string | null; card_enabled?: boolean | null; card_fee_pct?: number | string | null; installments_enabled?: boolean | null; card_fee_table?: Record<string, number> | null };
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
            <label className="block sm:col-span-2"><span className="label">Benefício de quem indica um amigo</span><input name="referral_benefit" maxLength={140} defaultValue={(st as { referral_benefit?: string | null }).referral_benefit || ""} className="input" placeholder="Ex.: 1 aula grátis" /></label>
          </div>
          <div><span className="label">Foto do banner do dashboard</span><HeroUpload adminId={user.id} initial={st.hero_image_url} /></div>
          <div className="flex justify-end"><SubmitButton>Salvar</SubmitButton></div>
        </div>
      </form>
      <form action={savePix} className="card mt-5 space-y-4 p-5 sm:p-6">
        <h3 className="card-title">Pix para renovação de pacote</h3>
        <p className="text-xs text-neutral-400">Aparece para o aluno quando o pacote está acabando, com o valor do último pacote dele.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block sm:col-span-3"><span className="label">Como o aluno paga o Pix</span>
            <select name="pix_method" defaultValue={(st as { pix_method?: string | null }).pix_method === "chave" ? "chave" : "infinitepay"} className="input">
              <option value="infinitepay">Pela InfinitePay (baixa automática)</option>
              <option value="chave">Pela minha chave Pix (copia e cola, eu confirmo)</option>
            </select></label>
          <label className="block sm:col-span-3"><span className="label">Chave Pix</span><input name="pix_key" defaultValue={(st as { pix_key?: string | null }).pix_key || ""} className="input" placeholder="CPF, e-mail, telefone ou chave aleatória" /></label>
          <label className="block sm:col-span-2"><span className="label">Nome do recebedor</span><input name="pix_name" maxLength={25} defaultValue={(st as { pix_name?: string | null }).pix_name || ""} className="input" /></label>
          <label className="block"><span className="label">Cidade</span><input name="pix_city" maxLength={15} defaultValue={(st as { pix_city?: string | null }).pix_city || ""} className="input" /></label>
          <label className="block sm:col-span-3"><span className="label">Link de pagamento (opcional)</span><input name="payment_link" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={500} defaultValue={(st as { payment_link?: string | null }).payment_link || ""} className="input" placeholder="https://... (Mercado Pago, InfinitePay, PagBank etc.)" /></label>
          <div className="sm:col-span-3"><span className="label">QR code do Pix (imagem)</span>
            <RecipePhotoUpload adminId={user.id} initial={(st as { pix_qr_url?: string | null }).pix_qr_url || null} name="pix_qr_url" prefix="pixqr" noun="QR code" />
            <p className="mt-1 text-xs text-neutral-500">Suba a imagem do QR gerada no app do seu banco. Ela aparece para o aluno no botão “Gerar QR code” do card de renovação. Lembre de clicar em “Salvar Pix”.</p></div>
        </div>
        <div className="flex justify-end"><SubmitButton>Salvar Pix</SubmitButton></div>
      </form>


      <form action={savePaymentsStore} className="card mt-5 space-y-4 p-5 sm:p-6">
        <h3 className="card-title"><Wallet size={18} className="text-gold" /> Pagamentos e loja</h3>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-black/40 p-3">
          <div><p className="text-sm font-semibold">Pix (InfinitePay, sem taxa)</p><p className="text-xs text-neutral-400">Recebimento automático pela sua InfiniteTag. O aluno paga na página da InfinitePay e a baixa é feita sozinha.</p></div>
          <span className={ipOn ? "badge-green" : "badge-gray"}>{ipOn ? "Conectado" : "Não conectado"}</span>
        </div>
        <label className="block max-w-xs"><span className="label">Taxa de entrega das marmitas (R$)</span><input name="marmita_delivery_fee" inputMode="decimal" defaultValue={String(Number(ts.marmita_delivery_fee ?? 10)).replace(".", ",")} className="input" /><span className="mt-1 block text-xs text-neutral-500">Cobrada só quando o cliente escolhe Entrega.</span></label>
        <div className="space-y-3 rounded-xl border border-neutral-800 bg-black/40 p-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="card_enabled" defaultChecked={!!ts.card_enabled} /> Aceitar cartão de crédito (hoje desligado: só Pix)</label>
          <label className="block max-w-xs"><span className="label">Taxa do cartão repassada ao cliente (%)</span><input name="card_fee_pct" inputMode="decimal" defaultValue={String(Number(ts.card_fee_pct ?? 4.2)).replace(".", ",")} className="input" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="installments_enabled" defaultChecked={!!ts.installments_enabled} /> Permitir parcelamento (hoje oculto)</label>
          <label className="block"><span className="label">Taxa por parcela (opcional)</span><input name="card_fee_table" defaultValue={Object.entries((ts.card_fee_table || {}) as Record<string, number>).map(([n, v]) => `${n}=${String(v).replace(".", ",")}`).join("; ")} className="input" placeholder="2=6,1; 3=7,3" /><span className="mt-1 block text-xs text-neutral-500">Uma parcela por vez, no formato número=taxa. O cartão só aparece para o aluno se estiver ligado acima.</span></label>
        </div>
        <div className="flex justify-end"><SubmitButton>Salvar pagamentos e loja</SubmitButton></div>
      </form>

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
