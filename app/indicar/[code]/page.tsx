import { BrandBlock } from "@/components/brand";
import { SubmitButton } from "@/components/confirm-button";
import { PUBLIC_BRAND } from "@/lib/brand";
import { firstName } from "@/lib/format";
import { createServiceClient } from "@/lib/supabase/admin";
import { startReferral } from "./actions";

export const metadata = { title: "Convite para aula experimental" };
export const dynamic = "force-dynamic";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-5">
      <div className="gold-streaks" />
      <div className="card card-glow relative w-full max-w-md p-8 text-center animate-in">{children}</div>
    </main>
  );
}

export default async function ReferralPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { code } = await params;
  const { erro } = await searchParams;
  const db = createServiceClient();
  const valid = /^[a-f0-9]{10}$/.test(code);
  const { data } = valid ? await db.from("students").select("full_name, admin_id, status").eq("referral_code", code).maybeSingle() : { data: null };
  const st = data as { full_name: string; admin_id: string; status: string } | null;
  if (!st || st.status !== "active") {
    return (
      <Shell>
        <BrandBlock name={PUBLIC_BRAND.name} subtitle={PUBLIC_BRAND.subtitle} />
        <h1 className="mt-7 font-display text-2xl font-bold">Link indisponível</h1>
        <p className="mt-2 text-sm text-neutral-400">Este convite não está mais ativo. Peça um novo link a quem te indicou.</p>
      </Shell>
    );
  }
  const { data: cfg } = await db.from("trainer_settings").select("display_name, brand_name, brand_subtitle").eq("admin_id", st.admin_id).maybeSingle();
  const brand = cfg as { display_name: string; brand_name: string; brand_subtitle: string } | null;
  return (
    <Shell>
      <BrandBlock name={brand?.brand_name || PUBLIC_BRAND.name} subtitle={brand?.brand_subtitle || PUBLIC_BRAND.subtitle} />
      <h1 className="mt-7 font-display text-2xl font-bold">{firstName(st.full_name)} indicou você!</h1>
      <p className="mt-2 text-sm text-neutral-300">Faça uma aula experimental com {brand?.display_name || "o personal"} e conheça o acompanhamento. Leva menos de 1 minuto para se cadastrar.</p>
      {erro && <p className="mt-4 rounded-xl border border-red-500/40 bg-red-950/60 p-3 text-sm text-red-100" role="alert">{erro}</p>}
      <form action={startReferral.bind(null, code)} className="mt-6">
        <SubmitButton pendingText="Abrindo...">Quero minha aula experimental</SubmitButton>
      </form>
    </Shell>
  );
}
