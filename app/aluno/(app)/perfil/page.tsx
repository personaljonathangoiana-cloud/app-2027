import Link from "next/link";
import { ChevronRight, Instagram, LogOut, MessageCircle, Phone, Receipt, Ruler } from "lucide-react";
import { requireStudent } from "@/lib/student-session";
import { createServiceClient } from "@/lib/supabase/admin";
import { getTrainerForStudent } from "@/lib/student-data";
import InstallGuide from "@/components/install-guide";
import PushSettings from "@/components/push-settings";
import { firstName, fmtDate, waLink } from "@/lib/format";

export const metadata = { title: "Perfil" };

type S = { full_name: string; phone: string | null; instagram: string | null; birth_date: string | null; height_m: number | null; weight_kg: number | null; goals: string | null };

export default async function StudentProfile() {
  const ctx = await requireStudent();
  const trainer = await getTrainerForStudent(ctx.adminId);
  const { data } = await createServiceClient().from("students").select("full_name, phone, instagram, birth_date, height_m, weight_kg, goals").eq("id", ctx.student.id).maybeSingle();
  const st = (data || { full_name: ctx.student.full_name }) as S;
  const ig = st.instagram && /^[a-z0-9._]+$/.test(st.instagram) ? st.instagram : null;
  const Row = ({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) => (
    <div className="flex items-center gap-3 py-3"><span className="text-gold">{icon}</span><div className="min-w-0 flex-1"><p className="text-[11px] uppercase tracking-wider text-neutral-500">{label}</p><p className="truncate text-sm">{children}</p></div></div>
  );
  return (
    <div className="space-y-5 animate-in">
      <div className="flex items-center gap-4">
        <div className="grid h-16 w-16 place-items-center rounded-full border-2 border-gold/70 bg-black font-display text-2xl font-bold text-gold-light">{st.full_name.charAt(0).toUpperCase()}</div>
        <div><h1 className="font-display text-2xl font-bold">{st.full_name}</h1><p className="text-sm text-neutral-400">Aluno desde {fmtDate(ctx.student.start_date)}</p></div>
      </div>

      <div className="card divide-y divide-neutral-900 px-4">
        {st.phone && <Row icon={<Phone size={18} />} label="WhatsApp">{st.phone}</Row>}
        {ig && <Row icon={<Instagram size={18} />} label="Instagram"><a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer" className="text-gold-light">@{ig}</a></Row>}
        {(st.height_m || st.weight_kg) && <Row icon={<Ruler size={18} />} label="Altura e peso">{[st.height_m ? `${String(st.height_m).replace(".", ",")} m` : null, st.weight_kg ? `${String(st.weight_kg).replace(".", ",")} kg` : null].filter(Boolean).join(" · ")}</Row>}
        {st.goals && <Row icon={<span className="text-base">🎯</span>} label="Objetivos">{st.goals}</Row>}
      </div>

      <Link href="/aluno/pagamentos" className="card flex items-center gap-3 p-3.5"><span className="icon-tile !h-10 !w-10"><Receipt size={18} /></span><span className="flex-1 text-sm font-semibold">Meus pagamentos e recibos</span><ChevronRight size={16} className="text-neutral-500" /></Link>

      {trainer.whatsapp && (
        <a href={waLink(trainer.whatsapp, `Olá, ${firstName(trainer.display_name)}! `)} target="_blank" rel="noreferrer" className="btn-outline w-full justify-center"><MessageCircle size={17} /> Falar com {firstName(trainer.display_name)} no WhatsApp</a>
      )}

      <PushSettings />

      <InstallGuide />

      <form action="/api/student/logout" method="post"><button className="btn-ghost w-full justify-center text-neutral-400"><LogOut size={16} /> Sair do app</button></form>
    </div>
  );
}
