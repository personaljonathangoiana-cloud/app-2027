import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isTimeReps } from "@/lib/workout-report";
import { rows, type Exercise } from "@/lib/types";
import type { SheetExercise, SheetPlan } from "@/lib/start-workout-data";

export type TemplateRow = { id: string; admin_id: string; name: string; category: string; description: string | null; active: boolean; sort_order: number; created_at: string };
export type TemplateItemRow = {
  id: string; template_id: string; exercise_id: string; sort_order: number; sets: number | null; reps: string | null; suggested_load: string | null;
  rest_seconds: number | null; instructions: string | null; hz: string | null; on_sec?: number | null; off_sec?: number | null; iso_sec?: number | null; contraction_type: string | null; exercises: Exercise | null;
};
export type TemplateCardData = { id: string; name: string; category: string; description: string | null; count: number; minutes: number; primary: string[]; secondary: string[] };

const minutesOf = (items: { sets: number | null; reps: string | null; rest_seconds: number | null }[]) => {
  const seconds = items.reduce((t, i) => t + (i.sets && i.sets > 0 ? i.sets : 3) * ((isTimeReps(i.reps) ? 40 : 45) + (i.rest_seconds ?? 60)), 0);
  return Math.max(10, Math.round(seconds / 60 / 5) * 5);
};

/** Cards da biblioteca de treinos (nome, categoria, nº de exercícios e músculos principais para a miniatura). */
export async function loadTemplateCards(db: SupabaseClient, opts: { adminId?: string; onlyActive?: boolean } = {}): Promise<TemplateCardData[]> {
  let q = db.from("workout_templates").select("*").order("sort_order").order("name");
  if (opts.adminId) q = q.eq("admin_id", opts.adminId);
  if (opts.onlyActive) q = q.eq("active", true);
  const { data } = await q;
  const templates = rows<TemplateRow>(data);
  if (templates.length === 0) return [];
  const { data: itemData } = await db.from("workout_template_items").select("template_id, sets, reps, rest_seconds, exercises(primary_muscles, secondary_muscles)")
    .in("template_id", templates.map(t => t.id)).order("sort_order").order("created_at");
  const items = rows<{ template_id: string; sets: number | null; reps: string | null; rest_seconds: number | null; exercises: { primary_muscles: string[] | null; secondary_muscles: string[] | null } | null }>(itemData);
  return templates.map(t => {
    const mine = items.filter(i => i.template_id === t.id);
    const primary = [...new Set(mine.flatMap(i => i.exercises?.primary_muscles || []))];
    const secondary = [...new Set(mine.flatMap(i => i.exercises?.secondary_muscles || []))].filter(m => !primary.includes(m));
    return { id: t.id, name: t.name, category: t.category, description: t.description, count: mine.length, minutes: minutesOf(mine), primary, secondary };
  });
}

/** Um treino da biblioteca no formato do "Começar treino" (vídeos assinados por 3 h). */
export async function buildTemplateSheet(db: SupabaseClient, templateId: string, adminId?: string): Promise<{ template: TemplateRow; items: TemplateItemRow[]; plan: SheetPlan } | null> {
  let q = db.from("workout_templates").select("*").eq("id", templateId);
  if (adminId) q = q.eq("admin_id", adminId);
  const { data: t } = await q.maybeSingle();
  const template = t as TemplateRow | null;
  if (!template) return null;
  const { data } = await db.from("workout_template_items").select("*, exercises(*)").eq("template_id", templateId).order("sort_order").order("created_at");
  const items = rows<TemplateItemRow>(data).filter(i => i.exercises);
  const paths = [...new Set(items.map(i => i.exercises?.video_path).filter((p): p is string => !!p))];
  const signedMap = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await db.storage.from("exercise-videos").createSignedUrls(paths, 60 * 60 * 3);
    for (const s of signed || []) if (s.path && s.signedUrl) signedMap.set(s.path, s.signedUrl);
  }
  const list: SheetExercise[] = items.map(i => {
    const ex = i.exercises as Exercise;
    return {
      itemId: i.id, exerciseId: ex.id, name: ex.name, description: ex.description, equipment: ex.equipment, category: ex.category,
      sets: i.sets && i.sets > 0 ? i.sets : 3, reps: i.reps, isTime: isTimeReps(i.reps), load: i.suggested_load, rest: i.rest_seconds, hz: i.hz ?? null, onSec: i.on_sec ?? null, offSec: i.off_sec ?? null, isoSec: i.iso_sec ?? null, contraction: (i as { contraction_type?: string | null }).contraction_type ?? null,
      instructions: i.instructions, videoUrl: ex.video_path ? signedMap.get(ex.video_path) || null : null, externalUrl: ex.video_url,
      primary: ex.primary_muscles || [], secondary: ex.secondary_muscles || [], stabilizer: ex.stabilizer_muscles || [], last: null
    };
  });
  const plan: SheetPlan = { id: template.id, planId: template.id, workoutNo: 1, name: template.name, title: template.name, focus: null, weekday: null, notes: template.description, items: list, minutes: minutesOf(items), lastDoneAt: null, suggested: false };
  return { template, items, plan };
}
