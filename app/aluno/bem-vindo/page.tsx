import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { BrandBlock } from "@/components/brand";
import { PUBLIC_BRAND } from "@/lib/brand";
import { firstName } from "@/lib/format";
import Welcome from "@/components/welcome-install";

export const metadata = { title: "Conta criada" };
export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const ctx = await requireStudent();
  const { data } = await createServiceClient().from("students").select("phone").eq("id", ctx.student.id).maybeSingle();
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-5" style={{ paddingTop: "calc(env(safe-area-inset-top) + 20px)" }}>
      <div className="gold-streaks" />
      <div className="card card-glow relative w-full max-w-md p-7 animate-in">
        <BrandBlock name={PUBLIC_BRAND.name} subtitle={PUBLIC_BRAND.subtitle} />
        <Welcome name={firstName(ctx.student.full_name)} phone={(data as { phone: string | null } | null)?.phone || null} />
      </div>
    </main>
  );
}
