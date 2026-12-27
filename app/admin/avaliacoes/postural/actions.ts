"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { flash, isDate, isUuid, s } from "@/lib/forms";

const KINDS = ["frente", "lado", "costas", "agachamento_frente", "agachamento_lado"];
const STATUS = ["ok", "atencao", "alerta"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function parseJson(raw: string): unknown[] {
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; }
}

export async function createPosture(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const studentId = s(fd, "student_id");
  const date = s(fd, "assessed_at");
  const kind = s(fd, "kind");
  const back = `/admin/avaliacoes/postural/nova?aluno=${isUuid(studentId) ? studentId : ""}`;
  if (!isUuid(studentId) || !isDate(date) || !KINDS.includes(kind)) flash(back, "Selecione o aluno, a data e o tipo.", "erro");
  if (s(fd, "consent") !== "on") flash(back, "Marque a autorização do aluno para registrar a imagem.", "erro");
  const image = s(fd, "image_path", 300);
  if (!image.startsWith(`${user.id}/${studentId}/postural/`) || image.includes("..")) flash(back, "Imagem inválida.", "erro");

  const landmarks = parseJson(s(fd, "landmarks", 20000)).slice(0, 33).map(p => {
    const o = (p || {}) as Record<string, unknown>;
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    return { x: n(o.x), y: n(o.y), v: typeof o.v === "number" ? o.v : null, s: o.s === true };
  });
  const metrics = parseJson(s(fd, "metrics", 20000)).slice(0, 20).map(m => {
    const o = (m || {}) as Record<string, unknown>;
    return {
      key: str(o.key, 40), label: str(o.label, 80), display: str(o.display, 20),
      status: STATUS.includes(String(o.status)) ? String(o.status) : "ok", note: str(o.note, 120), text: str(o.text, 400)
    };
  });
  if (!landmarks.length || !metrics.length) flash(back, "Faça a leitura da imagem antes de salvar.", "erro");

  const { error } = await supabase.from("posture_assessments").insert({
    admin_id: user.id, student_id: studentId, assessed_at: date, kind, consent: true,
    image_path: image, landmarks, metrics, analysis: s(fd, "analysis", 4000) || null
  });
  if (error) flash(back, "Erro: " + error.message, "erro");
  revalidatePath("/admin/avaliacoes/postural");
  flash(`/admin/avaliacoes/postural?aluno=${studentId}`, "Avaliação postural salva.");
}

export async function updatePostureAnalysis(id: string, studentId: string, fd: FormData) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id) || !isUuid(studentId)) return;
  await supabase.from("posture_assessments").update({ analysis: s(fd, "analysis", 4000) || null }).eq("id", id);
  revalidatePath("/admin/avaliacoes/postural");
  flash(`/admin/avaliacoes/postural?aluno=${studentId}`, "Análise atualizada.");
}

export async function deletePosture(id: string, studentId: string) {
  const { supabase } = await requireAdmin();
  if (!isUuid(id) || !isUuid(studentId)) return;
  const { data } = await supabase.from("posture_assessments").select("image_path").eq("id", id).maybeSingle();
  await supabase.from("posture_assessments").delete().eq("id", id);
  if (data?.image_path) await supabase.storage.from("student-progress").remove([data.image_path]);
  revalidatePath("/admin/avaliacoes/postural");
  flash(`/admin/avaliacoes/postural?aluno=${studentId}`, "Avaliação postural excluída.");
}

/** Cor do adesivo de referência usada na padronização (null remove). */
export async function savePostureMarker(m: { h: number; s: number; v: number; tol: number } | null) {
  const { supabase, user } = await requireAdmin();
  let value: { h: number; s: number; v: number; tol: number } | null = null;
  if (m) {
    const n = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
    value = { h: Math.round(n(m.h, 0, 360)), s: +n(m.s, 0, 1).toFixed(2), v: +n(m.v, 0, 1).toFixed(2), tol: Math.round(n(m.tol, 5, 40)) };
  }
  await supabase.from("trainer_settings").upsert({ admin_id: user.id, posture_marker: value }, { onConflict: "admin_id" });
}
