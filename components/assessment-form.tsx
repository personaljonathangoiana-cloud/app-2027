"use client";
import { useState } from "react";
import { Camera, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/confirm-button";
import { MEASUREMENTS } from "@/lib/measurements";

const MAX_MB = 10;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function AssessmentForm({ action, students, defaultStudent, adminId, today }: {
  action: (fd: FormData) => Promise<void>; students: { id: string; full_name: string }[]; defaultStudent: string; adminId: string; today: string;
}) {
  const [studentId, setStudentId] = useState(defaultStudent);
  const [photos, setPhotos] = useState<{ path: string; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!studentId) return setErr("Selecione o aluno antes de enviar fotos.");
    setErr(""); setBusy(true);
    const supabase = createClient();
    for (const f of files.slice(0, 8 - photos.length)) {
      if (!TYPES.includes(f.type)) { setErr("Use fotos JPG, PNG ou WEBP."); continue; }
      if (f.size > MAX_MB * 1048576) { setErr(`Cada foto pode ter até ${MAX_MB} MB.`); continue; }
      const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
      const path = `${adminId}/${studentId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("student-progress").upload(path, f, { contentType: f.type });
      if (error) { setErr("Falha no envio: " + error.message); continue; }
      setPhotos(p => [...p, { path, url: URL.createObjectURL(f) }]);
    }
    setBusy(false);
  }

  return (
    <form action={action} onSubmit={e => { if (busy) e.preventDefault(); }} className="space-y-5">
      <div className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <label className="block"><span className="label">Aluno *</span>
          <select name="student_id" required value={studentId} onChange={e => { setStudentId(e.target.value); setPhotos([]); }} className="input">
            <option value="" disabled>Selecione</option>{students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Data *</span><input type="date" name="assessed_at" required defaultValue={today} className="input" /></label>
        <label className="block"><span className="label">Peso (kg)</span><input name="weight_kg" inputMode="decimal" className="input" placeholder="72,5" /></label>
        <label className="block"><span className="label">Altura (cm)</span><input name="height_cm" inputMode="decimal" className="input" placeholder="170" /></label>
        <label className="block"><span className="label">% de gordura</span><input name="body_fat_percent" inputMode="decimal" className="input" placeholder="18,5" /></label>
      </div>
      <div className="card p-5 sm:p-6">
        <h3 className="card-title mb-4">Circunferências (cm)</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {MEASUREMENTS.map(m => <label key={m.key} className="block"><span className="label">{m.label}</span><input name={`m_${m.key}`} inputMode="decimal" className="input" /></label>)}
        </div>
      </div>
      <div className="card space-y-3 p-5 sm:p-6">
        <h3 className="card-title"><Camera size={18} className="text-gold" /> Fotos de evolução</h3>
        <p className="text-xs text-neutral-500">Armazenadas de forma privada. Peça autorização do aluno antes de fotografar (LGPD).</p>
        <div className="flex flex-wrap gap-3">
          {photos.map(p => (
            <div key={p.path} className="relative h-28 w-24 overflow-hidden rounded-xl border border-neutral-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="h-full w-full object-cover" />
              <input type="hidden" name="photo_paths" value={p.path} />
              <button type="button" onClick={() => { setPhotos(x => x.filter(y => y.path !== p.path)); createClient().storage.from("student-progress").remove([p.path]); }}
                className="tap absolute right-1 top-1 rounded-full bg-black/80 p-1" aria-label="Remover"><X size={12} /></button>
            </div>
          ))}
          {photos.length < 8 && (
            <label className={`grid h-28 w-24 cursor-pointer place-items-center rounded-xl border border-dashed border-gold/40 text-center text-[11px] text-neutral-400 hover:bg-gold/5 ${busy ? "pointer-events-none opacity-60" : ""}`}>
              {busy ? <Loader2 className="animate-spin text-gold" /> : <span><Camera className="mx-auto mb-1 text-gold" size={20} />Adicionar</span>}
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={onFiles} />
            </label>
          )}
        </div>
        {err && <p className="text-sm text-red-400">{err}</p>}
      </div>
      <div className="card p-5 sm:p-6"><label className="block"><span className="label">Observações</span><textarea name="notes" className="input" placeholder="Postura, testes de flexibilidade, metas para a próxima avaliação..." /></label></div>
      <div className="flex justify-end"><SubmitButton>Salvar avaliação</SubmitButton></div>
    </form>
  );
}
