"use client";
import { useTransition } from "react";
import { X } from "lucide-react";

export default function CancelClassButton({ action, label }: { action: () => Promise<void>; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn-outline btn-sm shrink-0 !border-red-500/50 !text-red-300"
      onClick={() => { if (window.confirm(`Desmarcar a aula de ${label}?`)) start(() => { void action(); }); }}>
      <X size={14} /> {pending ? "..." : "Desmarcar"}
    </button>
  );
}
