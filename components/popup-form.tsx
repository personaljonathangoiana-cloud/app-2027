"use client";
import { useState } from "react";
import { SubmitButton } from "@/components/confirm-button";

const TEMPLATES: { label: string; title: string; body: string }[] = [
  { label: "Aula cancelada", title: "Aula cancelada", body: "Hoje não teremos aula. Vamos remarcar? Me chama no app." },
  { label: "Feriado", title: "Aviso de feriado", body: "No feriado não teremos aulas. Bom descanso e até a volta! 💪" },
  { label: "Treino novo", title: "Treino novo disponível 🔥", body: "Seu treino foi atualizado. Abra o app e confira!" },
  { label: "Hidratação", title: "Bora beber água! 💧", body: "Lembrete do seu personal: hidratação faz parte do resultado." },
  { label: "Motivação", title: "Disciplina é o que conecta você aos seus objetivos", body: "Hoje é dia de fazer acontecer. Conto com você! 👊" },
  { label: "Evento", title: "Evento especial", body: "Vai rolar um treino especial! Confira os detalhes com seu personal." }
];

export default function PopupForm({ students, action }: { students: { id: string; full_name: string }[]; action: (fd: FormData) => void | Promise<void> }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {TEMPLATES.map(t => (
          <button key={t.label} type="button" onClick={() => { setTitle(t.title); setBody(t.body); }} className="rounded-full border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:border-gold hover:text-gold-light">{t.label}</button>
        ))}
      </div>
      <select name="target" defaultValue="" className="input">
        <option value="">📢 Todos os alunos ativos</option>
        {students.map(s => <option key={s.id} value={s.id}>Somente: {s.full_name}</option>)}
      </select>
      <input name="title" required maxLength={80} value={title} onChange={e => setTitle(e.target.value)} className="input" placeholder="Título (aparece em destaque no celular)" />
      <textarea name="body" required maxLength={300} rows={4} value={body} onChange={e => setBody(e.target.value)} className="input" placeholder="Mensagem" />
      <div>
        <label className="label">Ao tocar, abrir</label>
        <select name="url" defaultValue="/aluno/notificacoes" className="input">
          <option value="/aluno/notificacoes">Notificações</option>
          <option value="/aluno/inicio">Início</option>
          <option value="/aluno/treinos">Treinos</option>
          <option value="/aluno/mensagens">Mensagens</option>
          <option value="/aluno/evolucao">Evolução</option>
        </select>
      </div>
      <SubmitButton className="btn-gold w-full" pendingText="Enviando...">Enviar pop-up</SubmitButton>
    </form>
  );
}
