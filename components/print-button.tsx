"use client";
import { Printer } from "lucide-react";

/** Botão do recibo: abre a impressão do navegador (dá para salvar em PDF). */
export default function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="btn-gold w-full print:hidden"><Printer size={16} /> Salvar em PDF ou imprimir</button>;
}
