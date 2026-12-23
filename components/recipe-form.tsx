import { SubmitButton } from "@/components/confirm-button";
import RecipePhotoUpload from "@/components/recipe-photo-upload";
import { RECIPE_CATEGORIES } from "@/lib/recipes";

export type RecipeRow = { id: string; category: string; title: string; summary: string | null; photo_url: string | null; prep_minutes: number | null; servings: number | null; kcal: number | null; protein_g: number | null; ingredients: string | null; steps: string | null; video_url: string | null; sort_order: number; published: boolean };

export default function RecipeForm({ action, item, adminId, submitLabel }: { action: (fd: FormData) => Promise<void>; item?: RecipeRow | null; adminId: string; submitLabel: string }) {
  const listId = `rcats-${item?.id || "new"}`;
  return (
    <form action={action} className="space-y-4">
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Categoria *</span>
          <input name="category" list={listId} required maxLength={60} defaultValue={item?.category || RECIPE_CATEGORIES[1]} className="input" />
          <datalist id={listId}>{RECIPE_CATEGORIES.map(c => <option key={c} value={c} />)}</datalist></label>
        <label className="block"><span className="label">Ordem (menor aparece primeiro)</span><input name="sort_order" type="number" defaultValue={item?.sort_order ?? 0} className="input" /></label>
      </div>
      <label className="block"><span className="label">Nome da receita *</span><input name="title" required maxLength={140} defaultValue={item?.title} className="input" placeholder="Ex.: Panqueca de banana e aveia" /></label>
      <label className="block"><span className="label">Resumo curto (aparece no card)</span><input name="summary" maxLength={200} defaultValue={item?.summary || ""} className="input" /></label>
      <div><span className="label">Foto (thumbnail do card)</span><RecipePhotoUpload adminId={adminId} initial={item?.photo_url || null} /></div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <label className="block"><span className="label">Preparo (min)</span><input name="prep_minutes" inputMode="numeric" defaultValue={item?.prep_minutes ?? ""} className="input" /></label>
        <label className="block"><span className="label">Porções</span><input name="servings" inputMode="numeric" defaultValue={item?.servings ?? ""} className="input" /></label>
        <label className="block"><span className="label">Calorias (kcal)</span><input name="kcal" inputMode="numeric" defaultValue={item?.kcal ?? ""} className="input" /></label>
        <label className="block"><span className="label">Proteína (g)</span><input name="protein_g" inputMode="numeric" defaultValue={item?.protein_g ?? ""} className="input" /></label>
      </div>
      <label className="block"><span className="label">Ingredientes (um por linha)</span><textarea name="ingredients" maxLength={4000} defaultValue={item?.ingredients || ""} className="input min-h-[120px]" placeholder={"2 ovos\n1 banana\n3 colheres de aveia"} /></label>
      <label className="block"><span className="label">Modo de preparo</span><textarea name="steps" maxLength={6000} defaultValue={item?.steps || ""} className="input min-h-[140px]" placeholder="Um passo por linha." /></label>
      <label className="block"><span className="label">Link de vídeo (opcional, YouTube, Instagram…)</span><input name="video_url" type="url" defaultValue={item?.video_url || ""} className="input" placeholder="https://youtube.com/..." /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={item ? item.published : true} className="h-4 w-4 accent-[#D6A84F]" /> Publicada (visível para os alunos)</label>
      <SubmitButton className="btn-gold w-full">{submitLabel}</SubmitButton>
    </form>
  );
}
