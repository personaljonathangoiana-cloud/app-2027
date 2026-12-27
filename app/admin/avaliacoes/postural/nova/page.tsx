import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import PostureCapture from "@/components/posture-capture";
import { createPosture, savePostureMarker } from "../actions";
import type { Marker } from "@/lib/posture-markers";
import { todayISO } from "@/lib/format";
import { rows } from "@/lib/types";

export const metadata = { title: "Nova avaliação postural" };

export default async function NewPosturePage({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const { aluno = "" } = await searchParams;
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("students").select("id, full_name").eq("status", "active").order("full_name");
  const { data: cfg } = await supabase.from("trainer_settings").select("posture_marker").eq("admin_id", user.id).maybeSingle();
  const marker = (cfg?.posture_marker ?? null) as Marker | null;
  return (
    <div className="mx-auto max-w-4xl animate-in">
      <PageHeader title="Nova avaliação postural" subtitle="Só você vê estas imagens e análises." back={aluno ? `/admin/avaliacoes/postural?aluno=${aluno}` : "/admin/avaliacoes/postural"} />
      <PostureCapture action={createPosture} students={rows<{ id: string; full_name: string }>(data)} defaultStudent={aluno} adminId={user.id} today={todayISO()} marker={marker} saveMarker={savePostureMarker} />
    </div>
  );
}
