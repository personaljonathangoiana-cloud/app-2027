"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Check } from "lucide-react";
import { fetchPaymentPopups, markNotificationsSeen } from "@/app/aluno/actions";

export type PopupItem = { id: string; title: string; body: string; url: string; ref?: string | null; kind?: string | null };

/** Pop-up na tela do aluno para cada aviso novo (além do sininho). */
export default function NotificationPopup({ items }: { items: PopupItem[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [done, setDone] = useState<string[]>([]);
  const [, start] = useTransition();
  const [extra, setExtra] = useState<PopupItem[]>([]);
  const known = useRef<Set<string>>(new Set(items.map(i => i.id)));
  // avisos que chegam com o app aberto (Pix confirmado, check-in, mensagens...) aparecem na tela sem precisar sair e voltar
  useEffect(() => {
    let stop = false;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetchPaymentPopups();
        if (stop || !r.length) return;
        const fresh = r.filter(x => !known.current.has(x.id));
        if (!fresh.length) return;
        fresh.forEach(x => known.current.add(x.id));
        setExtra(prev => [...prev, ...fresh.filter(x => !prev.some(p => p.id === x.id))]);
        router.refresh(); // atualiza o sininho com o número de avisos
      } catch { /* sem conexão */ }
    };
    const t = setInterval(check, 5000);
    document.addEventListener("visibilitychange", check);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, []);
  const queue = [...items, ...extra.filter(e => !items.some(i => i.id === e.id))].filter(i => !done.includes(i.id));
  const cur = queue[0];
  if (!cur || pathname.startsWith("/aluno/notificacoes")) return null;

  function close(go: boolean) {
    const id = cur.id, url = cur.url;
    setDone(d => [...d, id]);
    start(async () => {
      await markNotificationsSeen([id]);
      if (go && url && url !== "/aluno/notificacoes" && url !== pathname) router.push(url); else router.refresh();
    });
  }
  const hasLink = cur.url && cur.url !== "/aluno/notificacoes" && cur.kind !== "checkin"; // check-in: só "Entendi"
  const renewal = !!cur.ref && cur.ref.startsWith("renov-pop-"); // aviso de renovação: só "Ver agora", leva à cobrança
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={cur.title}>
      <div className="card-glow animate-in w-full max-w-sm p-6 text-center">
        <div className={`mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full text-gold ${renewal ? "border-2 border-gold" : "border border-gold/50 bg-gold/10"}`}>{renewal ? <Check size={28} /> : <Bell size={26} />}</div>
        <h2 className="font-display text-xl gold-gradient-text">{cur.title}</h2>
        <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{cur.body}</p>
        {queue.length > 1 && <p className="mt-2 text-[11px] text-neutral-500">+{queue.length - 1} {queue.length - 1 === 1 ? "aviso" : "avisos"} na fila</p>}
        <div className="mt-5 flex flex-col gap-2">
          {hasLink && <button onClick={() => close(true)} className="btn-gold w-full">{cur.url.startsWith("/aluno/pagamentos/") ? "Ver recibo" : "Ver agora"}</button>}
          {!(renewal && hasLink) && <button onClick={() => close(false)} className={hasLink ? "btn-ghost w-full" : "btn-gold w-full"}>Entendi</button>}
        </div>
      </div>
    </div>
  );
}
