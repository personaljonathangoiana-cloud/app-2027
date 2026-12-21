"use client";
import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import CopyButton from "@/components/copy-button";
import { AI_MODES } from "@/lib/marketing-ai";
import { generateMarketing, type AiResult } from "@/app/admin/campanhas/ai-actions";

export default function MarketingAi({ campaigns, connected }: { campaigns: { id: string; name: string }[]; connected: boolean }) {
  const [mode, setMode] = useState<string>(AI_MODES[0].key);
  const [campaignId, setCampaignId] = useState("");
  const [extra, setExtra] = useState("");
  const [res, setRes] = useState<AiResult | null>(null);
  const [pending, start] = useTransition();
  const run = () => start(async () => {
    try { setRes(await generateMarketing({ mode, campaignId: campaignId || undefined, extra })); }
    catch { setRes({ ok: false, error: "Não foi possível gerar agora. Tente de novo." }); }
  });
  return (
    <div className="card space-y-4 p-5 sm:p-6">
      <h3 className="card-title"><Sparkles size={18} className="text-gold" /> Estrategista de marketing</h3>
      <p className="text-xs text-neutral-400">{connected ? "IA conectada: as respostas consideram seus preços, alunos, leads e campanhas." : "Modo modelos: textos prontos preenchidos com os dados do seu negócio. Para respostas criadas por IA, conecte a chave (veja o aviso abaixo)."}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">O que você quer?</span>
          <select className="input" value={mode} onChange={e => setMode(e.target.value)}>{AI_MODES.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}</select></label>
        <label className="block"><span className="label">Campanha (opcional)</span>
          <select className="input" value={campaignId} onChange={e => setCampaignId(e.target.value)}><option value="">Nenhuma em especial</option>{campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="block sm:col-span-2"><span className="label">Instruções extras (opcional)</span>
          <textarea className="input min-h-[70px]" maxLength={800} value={extra} onChange={e => setExtra(e.target.value)} placeholder="Ex.: foco em mulheres 40+, tom acolhedor, mencionar vagas na terça e quinta" /></label>
      </div>
      <div className="flex justify-end"><button type="button" disabled={pending} onClick={run} className="btn-gold">{pending ? "Gerando..." : "Gerar"}</button></div>
      {res && (
        <div aria-live="polite" className="space-y-2">
          {res.ok ? (
            <>
              {res.note && <p className="rounded-xl border border-gold/30 bg-gold/5 p-3 text-xs text-gold-light">{res.note}</p>}
              <div className="rounded-xl border border-neutral-800 bg-black/30 p-4"><pre className="whitespace-pre-wrap font-sans text-sm text-neutral-100">{res.text}</pre></div>
              <div className="flex justify-between text-xs text-neutral-500"><span>{res.source === "ia" ? "Criado por IA" : "Modelo pronto"} · salvo no histórico abaixo</span><CopyButton text={res.text || ""} /></div>
            </>
          ) : <p className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-sm text-rose-200">{res.error}</p>}
        </div>
      )}
    </div>
  );
}
