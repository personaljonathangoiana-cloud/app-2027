import { BrandBlock } from "@/components/brand";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/confirm-button";
import { PUBLIC_BRAND } from "@/lib/brand";
import { createServiceClient } from "@/lib/supabase/admin";
import { clientIpHash, isRateLimited, recordAttempt } from "@/lib/student-session";
import { hashInviteToken, isPlausibleInviteToken } from "@/lib/quick-signup";
import { formatBrPhone } from "@/lib/quick-signup-shared";
import InstallGuide from "@/components/install-guide";
import InstagramField from "@/components/instagram-field";
import { completeSignup } from "./actions";

export const metadata = { title: "Cadastro do aluno" };
export const dynamic = "force-dynamic";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-5">
      <div className="gold-streaks" />
      <div className="card card-glow relative w-full max-w-md p-8 animate-in">{children}</div>
    </main>
  );
}

function InvalidLink({ limited = false }: { limited?: boolean }) {
  return (
    <Shell>
      <BrandBlock name={PUBLIC_BRAND.name} subtitle={PUBLIC_BRAND.subtitle} />
      <h1 className="mt-7 text-center font-display text-2xl font-bold">{limited ? "Muitas tentativas" : "Link indisponível"}</h1>
      <p className="mt-2 text-center text-sm text-neutral-400">
        {limited ? "Aguarde alguns minutos e abra o link novamente." : "Este link de cadastro expirou ou já foi utilizado. Peça um novo link ao seu personal."}
      </p>
    </Shell>
  );
}

export default async function SignupPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { token } = await params;
  const { erro } = await searchParams;
  const ipHash = await clientIpHash();
  if (await isRateLimited(ipHash)) return <InvalidLink limited />;
  if (!isPlausibleInviteToken(token)) { await recordAttempt(ipHash, false); return <InvalidLink />; }

  const db = createServiceClient();
  const { data } = await db.from("student_invites").select("admin_id, phone, expires_at, used_at")
    .eq("token_hash", hashInviteToken(token)).maybeSingle();
  const invite = data as { admin_id: string; phone: string; expires_at: string; used_at: string | null } | null;
  if (!invite || invite.used_at || new Date(invite.expires_at) < new Date()) { await recordAttempt(ipHash, false); return <InvalidLink />; }

  const { data: st } = await db.from("trainer_settings").select("display_name, brand_name, brand_subtitle").eq("admin_id", invite.admin_id).maybeSingle();
  const brand = st as { display_name: string; brand_name: string; brand_subtitle: string } | null;

  return (
    <Shell>
      <BrandBlock name={brand?.brand_name || PUBLIC_BRAND.name} subtitle={brand?.brand_subtitle || PUBLIC_BRAND.subtitle} />
      <h1 className="mt-7 text-center font-display text-2xl font-bold">Seu cadastro</h1>
      <p className="mb-5 mt-2 text-center text-sm text-neutral-400">Preencha seus dados para acessar o app de treinos. Leva menos de 1 minuto.</p>
      <div className="mb-5"><InstallGuide compact /></div>
      {erro && <p className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 p-3 text-sm text-red-100" role="alert">{erro}</p>}
      <form action={completeSignup.bind(null, token)} className="space-y-4">
        <Field label="Nome completo *"><input name="full_name" required minLength={2} maxLength={120} autoComplete="name" className="input" placeholder="Seu nome e sobrenome" /></Field>
        <Field label="WhatsApp *"><input name="phone" type="tel" required defaultValue={formatBrPhone(invite.phone)} autoComplete="tel" className="input" placeholder="(11) 99999-9999" /></Field>
        <Field label="Data de nascimento *"><input name="birth_date" type="date" required className="input" max={new Date().toISOString().slice(0, 10)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Altura *"><div className="relative"><input name="height" required inputMode="decimal" className="input !pr-9" placeholder="1,70" /><span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-400">m</span></div></Field>
          <Field label="Peso *"><div className="relative"><input name="weight" required inputMode="decimal" className="input !pr-9" placeholder="68,5" /><span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-400">kg</span></div></Field>
        </div>
        <Field label="Instagram *"><InstagramField /></Field>
        <Field label="Observações de saúde *"><textarea name="restrictions" required maxLength={2000} className="input" placeholder="Doenças, cirurgias, lesões, dores ou remédios de uso contínuo. Se não tiver nada, escreva “Nenhuma”." /></Field>
        <SubmitButton className="btn-gold w-full !py-3.5 text-base" pendingText="Cadastrando...">Concluir cadastro</SubmitButton>
        <p className="text-center text-xs text-neutral-500">Só você e seu personal veem essas informações.</p>
      </form>
    </Shell>
  );
}
