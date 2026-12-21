import type { Campaign, Season } from "@/lib/marketing";
import { KIND_NAME } from "@/lib/marketing";

export const AI_MODES = [
  { key: "sugerir", label: "Sugerir campanhas da época", needsCampaign: false },
  { key: "oportunidades", label: "Identificar oportunidades de venda", needsCampaign: false },
  { key: "estrategia", label: "Criar estratégia comercial", needsCampaign: false },
  { key: "instagram", label: "Texto para Instagram (legenda)", needsCampaign: false },
  { key: "stories", label: "Sequência de Stories", needsCampaign: false },
  { key: "whatsapp", label: "Mensagem de WhatsApp", needsCampaign: false },
  { key: "reels", label: "Roteiro de Reels", needsCampaign: false },
  { key: "oferta", label: "Ofertas que mantêm o posicionamento premium", needsCampaign: false },
  { key: "publico", label: "Recomendar públicos", needsCampaign: false },
  { key: "recuperar", label: "Recuperar leads que não fecharam", needsCampaign: false },
  { key: "renovacao", label: "Oportunidades de renovação de pacotes", needsCampaign: false }
] as const;
export type AiMode = (typeof AI_MODES)[number]["key"];

export type AiContext = {
  brand: string; owner: string; motto: string; whatsapp: string | null;
  prices: { classes: number; avg: number }[];
  activeStudents: number; renewals: number; inactive: number; openLeads: number; lostLeads: number;
  campaigns: { name: string; kind: string; status: string }[];
  seasons: Season[]; today: string; campaign: Campaign | null;
};

const MODE_TASK: Record<AiMode, string> = {
  sugerir: "Sugira 3 campanhas para as próximas oportunidades do calendário. Para cada uma: nome, objetivo, público, oferta (sem desconto agressivo), canal, quando começar e 3 ações práticas.",
  oportunidades: "Analise os números do negócio e liste as 5 maiores oportunidades de venda agora, em ordem de impacto, com a ação concreta para cada uma.",
  estrategia: "Monte uma estratégia comercial completa (objetivo, público, mensagem central, oferta, canais, cronograma semanal e meta) para a campanha indicada ou, se não houver, para a oportunidade mais próxima.",
  instagram: "Escreva 3 opções de legenda de Instagram (curta, média e storytelling) com chamada para ação para o WhatsApp, e sugestões de hashtags.",
  stories: "Crie uma sequência de 6 Stories (texto de cada tela, sugestão de visual e chamada para ação na última).",
  whatsapp: "Escreva 3 mensagens de WhatsApp (primeiro contato, follow-up e fechamento), curtas, humanas e sem parecer robô.",
  reels: "Crie 2 roteiros de Reels de até 30 segundos (gancho nos 3 primeiros segundos, cenas, fala e chamada final).",
  oferta: "Proponha 4 ofertas que gerem urgência e valor sem desvalorizar o posicionamento premium (priorize bônus, experiência e exclusividade, não desconto aberto).",
  publico: "Recomende os 4 públicos mais promissores para a campanha indicada ou para as próximas oportunidades, com dor principal, onde encontrar e a mensagem certa.",
  recuperar: "Crie um plano e 3 mensagens para recuperar leads que não fecharam (um lead que sumiu, um que achou caro e um que adiou).",
  renovacao: "Aponte as oportunidades de renovação de pacotes com base nos números e escreva a mensagem para cada caso (pacote acabando, pacote acabou, aluno sumido)."
};

export function buildPrompt(mode: AiMode, ctx: AiContext, extra: string) {
  const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const prices = ctx.prices.length ? ctx.prices.map(p => `${p.classes} aulas ≈ ${fmt(p.avg)}`).join("; ") : "sem pacotes lançados ainda";
  const seasons = ctx.seasons.slice(0, 4).map(s => `${s.title} (${s.date}, começar até ${s.startBy})`).join("; ");
  const camp = ctx.campaign ? `Campanha em foco: "${ctx.campaign.name}" (${KIND_NAME[ctx.campaign.kind] || ctx.campaign.kind}). Objetivo: ${ctx.campaign.objective || "—"}. Público: ${ctx.campaign.audience || "—"}. Oferta: ${ctx.campaign.offer || "—"}. Canal: ${ctx.campaign.channel || "—"}.` : "Nenhuma campanha específica selecionada.";
  const system = [
    `Você é o estrategista de marketing e vendas de ${ctx.brand}, negócio de ${ctx.owner}, personal trainer e instrutor de eletroestimulação no Brasil.`,
    "Posicionamento: premium, acompanhamento individual, resultado com segurança. Nunca use tom de promoção barata, nem prometa resultado garantido ou use linguagem sensacionalista de saúde.",
    "Escreva em português do Brasil, direto, prático e pronto para copiar. Use apenas os dados fornecidos; não invente preços, números ou depoimentos. Quando faltar dado, diga o que falta."
  ].join("\n");
  const user = [
    `Hoje é ${ctx.today}.`,
    `Negócio: ${ctx.brand}. Lema: ${ctx.motto}.`,
    `Preços médios cadastrados: ${prices}.`,
    `Alunos ativos: ${ctx.activeStudents}. Pacotes acabando ou concluídos: ${ctx.renewals}. Alunos sem aula há mais de 30 dias: ${ctx.inactive}. Leads em aberto: ${ctx.openLeads}. Leads que não fecharam: ${ctx.lostLeads}.`,
    `Campanhas atuais: ${ctx.campaigns.length ? ctx.campaigns.map(c => `${c.name} [${c.status}]`).join("; ") : "nenhuma"}.`,
    `Próximas oportunidades do calendário: ${seasons}.`,
    camp,
    `Tarefa: ${MODE_TASK[mode]}`,
    extra ? `Instruções adicionais do dono: ${extra}` : ""
  ].filter(Boolean).join("\n");
  return { system, user };
}

/* Modo sem chave de API: modelos de texto preenchidos com os dados do negócio. */
export function templateFor(mode: AiMode, ctx: AiContext, extra: string) {
  const s = ctx.seasons[0];
  const c = ctx.campaign;
  const brand = ctx.brand, wa = ctx.whatsapp ? ` Chame no WhatsApp: ${ctx.whatsapp}.` : " Chame no WhatsApp.";
  const tema = c?.name || s?.title || "sua evolução";
  const oferta = c?.offer || s?.offer || "uma avaliação com plano personalizado";
  const nota = extra ? `\n\n(Considerar: ${extra})` : "";
  switch (mode) {
    case "sugerir": return ctx.seasons.slice(0, 3).map((x, i) => `${i + 1}. ${x.title}\n• Começar até: ${x.startBy} (data: ${x.date})\n• Objetivo: ${x.theme}\n• Público: ${x.audience}\n• Oferta: ${x.offer}\n• Canal: ${x.channel}\n• Ideias: ${x.ideas.join("; ")}`).join("\n\n") + nota;
    case "oportunidades": return [
      `1. Renovação: ${ctx.renewals} aluno(s) com pacote acabando ou concluído. Fale com cada um por WhatsApp na última aula.`,
      `2. Reativação: ${ctx.inactive} aluno(s) sem aula há mais de 30 dias. Convide para uma aula de retomada.`,
      `3. Leads: ${ctx.openLeads} em aberto. Faça follow-up em até 24 horas e ofereça a aula experimental.`,
      `4. Leads que não fecharam: ${ctx.lostLeads}. Recontate com uma novidade ou condição da época.`,
      `5. Próxima data forte: ${s ? `${s.title} (${s.date}) — comece a divulgar até ${s.startBy}` : "defina o próximo evento do calendário"}.`
    ].join("\n") + nota;
    case "estrategia": return `Estratégia: ${tema}\n\nObjetivo: ${c?.objective || s?.theme || "gerar contatos qualificados e converter em alunos"}\nPúblico: ${c?.audience || s?.audience || "adultos que buscam saúde e resultado com acompanhamento"}\nOferta: ${oferta}\nCanal principal: ${c?.channel || s?.channel || "Instagram + WhatsApp"}\n\nCronograma sugerido:\n• Semana 1: aquecimento com conteúdo (3 posts + Stories diários)\n• Semana 2: lançamento da oferta e convite no WhatsApp\n• Semana 3: prova social (depoimentos) e lembrete de vagas\n• Semana 4: encerramento com urgência e follow-up dos leads\n\nMeta: defina o número de contratações desejado e acompanhe na aba Leads.` + nota;
    case "instagram": return `Opção curta:\n${tema} começa com uma decisão. Acompanhamento individual de verdade, com método e resultado. ${oferta.charAt(0).toUpperCase() + oferta.slice(1)}.${wa}\n\nOpção média:\nNa ${brand}, cada aluno tem plano, acompanhamento e evolução medida. Neste momento: ${oferta}. Vagas limitadas.${wa}\n\nOpção storytelling:\nMuita gente adia o cuidado com a saúde esperando o momento perfeito. Quem começa com acompanhamento profissional sente a diferença em poucas semanas. Se você quer começar com segurança, ${oferta}.${wa}\n\nHashtags: #personaltrainer #eletroestimulacao #saude #treino #qualidadedevida` + nota;
    case "stories": return `1. Gancho: "Você ainda está adiando ${tema.toLowerCase()}?"\n2. Problema: o que impede a pessoa de começar (tempo, dor, motivação).\n3. Solução: acompanhamento individual na ${brand}.\n4. Prova: depoimento ou antes/depois autorizado.\n5. Oferta: ${oferta}.\n6. Chamada: "Responda este Stories com QUERO" ou chame no WhatsApp.` + nota;
    case "whatsapp": return `Primeiro contato:\nOi, [nome]! Aqui é ${ctx.owner}, da ${brand}. Vi que você se interessou por ${tema.toLowerCase()}. Posso te explicar como funciona e ver o melhor horário para você?\n\nFollow-up (24h depois):\nOi, [nome], tudo bem? Passando para saber se ficou alguma dúvida. Tenho horários esta semana para ${oferta}.\n\nFechamento:\n[nome], seu horário está reservado para [dia/hora]. Para garantir, é só confirmar por aqui. Vai ser uma ótima aula!` + nota;
    case "reels": return `Roteiro 1 (até 30s)\n• 0-3s (gancho): "O erro que quase todo mundo comete ao começar a treinar."\n• 3-20s: mostre 2 cenas curtas de aula e explique em uma frase o diferencial do acompanhamento individual.\n• 20-30s: "${oferta.charAt(0).toUpperCase() + oferta.slice(1)}. Chame no WhatsApp."\n\nRoteiro 2 (até 30s)\n• 0-3s: pergunta direta sobre ${tema.toLowerCase()}.\n• 3-22s: 3 benefícios em texto na tela, com imagem da sessão.\n• 22-30s: chamada para ação e localização.` + nota;
    case "oferta": return `1. Aula experimental com avaliação: valor percebido alto, sem desconto.\n2. Bônus de aula extra para quem fechar o pacote em até 7 dias.\n3. Reavaliação gratuita aos 30 dias para novos alunos.\n4. Convite para um amigo (aula experimental para ambos).\n\nEvite desconto aberto: prefira bônus e exclusividade para manter o posicionamento premium.` + nota;
    case "publico": return `1. Mulheres 30-55 anos: foco em bem-estar, tônus e autoestima.\n2. Público 40+: saúde, mobilidade, força e independência.\n3. Pessoas com pouco tempo: eletroestimulação como alternativa eficiente.\n4. Indicações dos alunos atuais: maior confiança e conversão.\n\nPara cada público, adapte a mensagem e acompanhe a origem do lead na aba Leads.` + nota;
    case "recuperar": return `Plano: contate os ${ctx.lostLeads} lead(s) que não fecharam em lotes pequenos, um por dia.\n\nSumiu:\nOi, [nome]! Passei para saber se ainda faz sentido conversarmos sobre treino. Tenho horário esta semana, se quiser vir conhecer.\n\nAchou caro:\n[nome], entendo. Posso te mostrar um formato que cabe melhor? Temos opções de pacote e uma aula experimental para você sentir o valor.\n\nAdiou:\nOi, [nome]! Lembrei de você: abri novos horários. Quer reservar uma aula experimental?` + nota;
    case "renovacao": return `Você tem ${ctx.renewals} aluno(s) com pacote acabando ou concluído e ${ctx.inactive} sem aula há mais de 30 dias.\n\nPacote acabando:\n[nome], você está na reta final do pacote! Quer já garantir a renovação para não perder o ritmo? Posso te passar o Pix.\n\nPacote acabou:\n[nome], parabéns por concluir o pacote! Para manter sua evolução, já deixei seu horário reservado. Quer renovar?\n\nAluno sumido:\nOi, [nome], sentimos sua falta! Que tal uma aula de retomada com reavaliação esta semana?` + nota;
  }
}
