import type { Message } from "@/lib/types";
import { fmtDate } from "@/lib/format";

/** Lista de mensagens. `me` indica quem está vendo (as mensagens dele ficam à direita, em dourado). */
export default function ChatThread({ messages, me }: { messages: Message[]; me: "trainer" | "student" }) {
  if (!messages.length) return <p className="py-10 text-center text-sm text-neutral-500">Nenhuma mensagem ainda. Comece a conversa!</p>;
  return (
    <ul className="space-y-2.5">
      {messages.map(m => {
        const mine = m.sender === me;
        return (
          <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${mine ? "rounded-br-md gold-gradient text-black" : "rounded-bl-md border border-neutral-800 bg-neutral-900 text-neutral-100"}`}>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-1 text-right text-[10px] ${mine ? "text-black/60" : "text-neutral-500"}`}>{fmtDate(m.created_at, { dateStyle: "short", timeStyle: "short" })}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
