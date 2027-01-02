export type Student = {
  id: string; admin_id: string; full_name: string; birth_date: string | null; phone: string | null; email: string | null;
  start_date: string | null; goals: string | null; notes: string | null; restrictions: string | null;
  monthly_fee: number | null; due_day: number | null; status: "active" | "inactive"; created_at: string; remote_training?: boolean;
};
export type Exercise = {
  id: string; name: string; description: string | null; video_path: string | null; video_url: string | null;
  primary_muscles: string[] | null; secondary_muscles: string[] | null; stabilizer_muscles: string[] | null;
  equipment: string | null; category: string | null; created_at?: string;
};
export type WorkoutPlan = {
  id: string; admin_id?: string; student_id: string; name: string; weekday: string | null; notes: string | null;
  active: boolean | null; focus: string | null; sort_order: number | null; total_sessions?: number | null; remote?: boolean | null; workouts?: number | null; workout_names?: string[] | null; workout_days?: string[] | null; created_at?: string; published_at?: string | null;
};
export type PlanItem = {
  workout_no?: number | null; // 1 = Treino A, 2 = Treino B...
  id: string; plan_id: string; exercise_id: string; sort_order: number | null; sets: number | null; reps: string | null;
  suggested_load: string | null; hz?: string | null; on_sec?: number | null; off_sec?: number | null; iso_sec?: number | null; contraction_type?: string | null; rest_seconds: number | null; instructions: string | null; exercises: Exercise | null;
  primary_muscles?: string[] | null; secondary_muscles?: string[] | null; stabilizer_muscles?: string[] | null; // ajuste só desta ficha (null = biblioteca)
};
export type Payment = {
  classes?: number | null; student_informed_at?: string | null;
  id: string; student_id: string; amount: number; due_at: string | null; paid_at: string | null; payment_method: string | null;
  status: "pending" | "paid" | "overdue" | "cancelled"; notes: string | null; reference_month: string | null;
  students?: { full_name: string } | null;
};
export type Appointment = {
  id: string; student_id: string; starts_at: string; ends_at: string | null; category: string | null;
  status: "confirmed" | "cancelled" | "completed"; notes: string | null; location: string | null;
  confirmation?: "confirmed" | "reschedule" | null; confirmation_at?: string | null;
  students?: { full_name: string } | null;
};
export type Assessment = {
  id: string; student_id: string; assessed_at: string; weight_kg: number | null; height_cm: number | null;
  body_fat_percent: number | null; measurements: Record<string, number | null> | null; photo_paths: string[] | null;
  notes: string | null; students?: { full_name: string } | null;
};
export type Message = { id: string; student_id: string; sender: "trainer" | "student"; body: string; created_at: string; read_at: string | null };
export type Announcement = { id: string; student_id: string | null; title: string; body: string; created_at: string; students?: { full_name: string } | null };
export type WorkoutSession = {
  id: string; student_id: string; plan_id: string | null; plan_name: string | null; completed_at: string;
  notes: string | null; duration_minutes: number | null; effort: number | null; remote?: boolean | null; students?: { full_name: string } | null;
};
export type TrainerSettings = {
  admin_id: string; display_name: string; brand_name: string; brand_subtitle: string; motto: string;
  monthly_goal: number; whatsapp: string | null; hero_image_url: string | null;
  quick_signup_message?: string | null;
};

/** O cliente Supabase sem tipos gerados devolve linhas genéricas; esta função tipa o resultado. */
export function rows<T>(data: unknown): T[] { return (Array.isArray(data) ? data : []) as T[]; }
export function row<T>(data: unknown): T | null { return (data ?? null) as T | null; }
