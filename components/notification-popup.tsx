"use client";
import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { markNotificationsSeen } from "@/app/aluno/actions";

export type PopupItem = { id: string; title: string; body: string; url: string };

/** Pop-up na tela do aluno para cada aviso novo (além do sininho). */
export default function NotificationPopup({ items }: { items: PopupItem[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [done, setDone] = useState<string[]>([]);
  const [, start] = useTransition();
  const queue = items.filter(i => !done.includes(i.id));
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
  const hasLink = cur.url && cur.url !== "/aluno/notificacoes";
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={cur.title}>
      <div className="card-glow animate-in w-full max-w-sm p-6 text-center">
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full border border-gold/50 bg-gold/10 text-gold"><Bell size={26} /></div>
        <h2 className="font-display text-xl gold-gradient-text">{cur.title}</h2>
        <p className="mt-2 whitespace-pre-line text-sm text-neutral-300">{cur.body}</p>
        {queue.length > 1 && <p className="mt-2 text-[11px] text-neutral-500">+{queue.length - 1} {queue.length - 1 === 1 ? "aviso" : "avisos"} na fila</p>}
        <div className="mt-5 flex flex-col gap-2">
          {hasLink && <button onClick={() => close(true)} className="btn-gold w-full">Ver agora</button>}
          <button onClick={() => close(false)} className={hasLink ? "btn-ghost w-full" : "btn-gold w-full"}>Entendi</button>
        </div>
      </div>
    </div>
  );
}
