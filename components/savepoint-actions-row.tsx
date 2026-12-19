"use client";
import { useState } from "react";

export default function SavepointActionsRow({ restore, remove, name }: { restore: () => Promise<void>; remove: () => Promise<void>; name: string }) {
  const [mode, setMode] = useState<"" | "restore" | "delete">("");
  if (mode) {
    const isRestore = mode === "restore";
    return (
      <div className="mt-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-200">
        <p className="mb-2">{isRestore
          ? `Voltar todo o app (alunos, pagamentos, treinos, agenda, financeiro) para "${name}"? O que foi lançado depois some. Antes disso guardo um save point automático do estado atual.`
          : `Excluir o save point "${name}"?`}</p>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost btn-sm flex-1" onClick={() => setMode("")}>Cancelar</button>
          <form action={isRestore ? restore : remove} className="flex-1"><button className="btn-gold btn-sm w-full">{isRestore ? "Sim, restaurar" : "Sim, excluir"}</button></form>
        </div>
      </div>
    );
  }
  return (
    <div className="mt-2 flex gap-2">
      <button type="button" className="btn-outline btn-sm" onClick={() => setMode("restore")}>Restaurar</button>
      <button type="button" className="btn-ghost btn-sm" onClick={() => setMode("delete")}>Excluir</button>
    </div>
  );
}
