"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search } from "lucide-react";

/** Busca da biblioteca: filtra enquanto digita (e ao trocar a categoria). O botão Filtrar continua funcionando. */
export default function ExerciseFilters({ q, cat, categories }: { q: string; cat: string; categories: readonly string[] }) {
  const router = useRouter(), pathname = usePathname();
  const [text, setText] = useState(q), [category, setCategory] = useState(cat);
  const [pending, start] = useTransition();
  const last = useRef(`${q}|${cat}`);
  function go(t: string, c: string) {
    const key = `${t.trim()}|${c}`;
    if (key === last.current) return;
    last.current = key;
    const sp = new URLSearchParams();
    if (t.trim()) sp.set("q", t.trim());
    if (c) sp.set("cat", c);
    start(() => router.replace(sp.toString() ? `${pathname}?${sp}` : pathname, { scroll: false }));
  }
  useEffect(() => { const id = setTimeout(() => go(text, category), 350); return () => clearTimeout(id); }, [text, category]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form className="card mb-4 flex flex-wrap gap-3 p-3" onSubmit={e => { e.preventDefault(); go(text, category); }}>
      <div className="relative min-w-[200px] flex-1">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
        <input name="q" value={text} onChange={e => setText(e.target.value)} placeholder="Buscar exercício..." className="input !pl-9" enterKeyHint="search" autoComplete="off" />
      </div>
      <select name="cat" value={category} onChange={e => setCategory(e.target.value)} className="input !w-auto">
        <option value="">Todas as categorias</option>{categories.map(c => <option key={c}>{c}</option>)}
      </select>
      <button className="btn-ghost" disabled={pending}>{pending ? "Buscando..." : "Filtrar"}</button>
    </form>
  );
}
