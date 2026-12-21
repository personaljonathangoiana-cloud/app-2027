/** Módulo Campanhas: tipos, modelos, calendário sazonal e métricas. Sem dependências de servidor (usado também no cliente). */

export type Campaign = {
  id: string; name: string; kind: string; objective: string | null; audience: string | null; strategy: string | null; offer: string | null;
  starts_on: string | null; ends_on: string | null; channel: string | null; budget: number | string; spent: number | string;
  conversion_goal: number | string | null; status: string; season_key: string | null; source_campaign_id: string | null; created_at: string;
};
export type Lead = {
  id: string; campaign_id: string | null; student_id: string | null; name: string; phone: string | null; origin: string; stage: string;
  value: number | string; notes: string | null; converted_at: string | null; created_at: string;
};
export type MAction = { id: string; campaign_id: string | null; title: string; channel: string | null; due_on: string | null; done: boolean; notes: string | null };

export const STATUSES = [
  { key: "rascunho", label: "Rascunho" }, { key: "programada", label: "Programada" }, { key: "ativa", label: "Ativa" },
  { key: "encerrada", label: "Encerrada" }, { key: "cancelada", label: "Cancelada" }
];
export const STATUS_NAME: Record<string, string> = Object.fromEntries(STATUSES.map(s => [s.key, s.label]));

export const STAGES = [
  { key: "interesse", label: "Demonstrou interesse" }, { key: "informacao", label: "Pediu informações" },
  { key: "experimental", label: "Agendou experimental" }, { key: "contratou", label: "Contratou" }, { key: "perdido", label: "Não fechou" }
];
export const STAGE_NAME: Record<string, string> = Object.fromEntries(STAGES.map(s => [s.key, s.label]));

export const ORIGINS = ["Instagram", "WhatsApp", "Indicação", "Site", "Presencial", "Google", "Outro"];
export const CHANNELS = ["Instagram", "Stories", "Reels", "WhatsApp", "Indicação", "Panfleto/Presencial", "Google", "E-mail", "Outro"];

export type KindTemplate = { key: string; label: string; desc: string; objective: string; audience: string; strategy: string; offer: string; channel: string };
export const KINDS: KindTemplate[] = [
  { key: "captacao", label: "Captação de novos alunos", desc: "Atrair pessoas que ainda não treinam com você.", objective: "Gerar novos contatos qualificados e converter em alunos.", audience: "Adultos da região que buscam saúde, estética e acompanhamento profissional.", strategy: "Conteúdo de autoridade (antes/depois de rotina, bastidores, depoimentos) levando ao WhatsApp para agendar uma avaliação.", offer: "Avaliação inicial com plano personalizado.", channel: "Instagram" },
  { key: "eletro", label: "Eletroestimulação", desc: "Apresentar a eletroestimulação e seus resultados.", objective: "Gerar curiosidade e agendamento de sessões de eletroestimulação.", audience: "Pessoas com pouco tempo, 30+ e quem busca resultado com baixo impacto.", strategy: "Vídeos curtos mostrando a sessão, explicação simples da ciência e depoimentos, convidando para experimentar.", offer: "Sessão experimental de eletroestimulação.", channel: "Reels" },
  { key: "experimental", label: "Primeira sessão experimental", desc: "Converter interessados em quem conhece a aula.", objective: "Aumentar o número de aulas experimentais agendadas.", audience: "Leads que pediram informações e ainda não treinaram.", strategy: "Convite direto por WhatsApp e Stories, com vagas limitadas na semana e lembrete no dia anterior.", offer: "Aula experimental com avaliação rápida, sem compromisso.", channel: "WhatsApp" },
  { key: "renovacao", label: "Renovação de pacotes", desc: "Fazer quem terminou o pacote continuar.", objective: "Renovar pacotes antes ou logo após a última aula.", audience: "Alunos com pacote acabando ou concluído.", strategy: "Mensagem personalizada na penúltima/última aula, mostrando a evolução do aluno e facilitando o pagamento por Pix.", offer: "Condição de renovação para quem fecha na semana da última aula.", channel: "WhatsApp" },
  { key: "reativacao", label: "Reativação de antigos alunos", desc: "Trazer de volta quem parou de treinar.", objective: "Reativar alunos inativos.", audience: "Ex-alunos e alunos sem aula há mais de 30 dias.", strategy: "Mensagem pessoal lembrando da evolução e convidando para uma aula de retomada.", offer: "Aula de retomada com reavaliação.", channel: "WhatsApp" },
  { key: "indicacao", label: "Indicação de amigos", desc: "Alunos trazendo novos alunos.", objective: "Gerar leads por indicação dos alunos atuais.", audience: "Alunos ativos satisfeitos.", strategy: "Convite no app e no WhatsApp: o aluno indica um amigo para uma experimental e ambos ganham um benefício.", offer: "Benefício para quem indica e para quem é indicado (bônus de aula ou avaliação).", channel: "WhatsApp" },
  { key: "saude", label: "Saúde e bem-estar", desc: "Conteúdo e ação voltados à saúde.", objective: "Posicionar a marca como referência em saúde e gerar contatos.", audience: "Pessoas preocupadas com saúde, postura, dor e qualidade de vida.", strategy: "Série de conteúdos educativos curtos com convite para uma avaliação.", offer: "Avaliação de postura e mobilidade.", channel: "Instagram" },
  { key: "feminino", label: "Público feminino", desc: "Ações pensadas para mulheres.", objective: "Atrair mulheres para treino e eletroestimulação.", audience: "Mulheres de 25 a 55 anos que buscam bem-estar, tônus e autoestima.", strategy: "Conteúdo com foco em saúde e autoestima, depoimentos de alunas e convite para experimentar.", offer: "Experiência exclusiva para mulheres com avaliação corporal.", channel: "Instagram" },
  { key: "40mais", label: "Público 40+ e melhor idade", desc: "Treino seguro e acompanhado para 40+.", objective: "Atrair e reter alunos 40+.", audience: "Pessoas de 40 anos ou mais, foco em saúde, força, mobilidade e independência.", strategy: "Comunicação clara e acolhedora, mostrando segurança, acompanhamento individual e resultados em saúde.", offer: "Avaliação funcional e aula experimental acompanhada.", channel: "WhatsApp" },
  { key: "datas", label: "Datas comemorativas", desc: "Ações em datas do calendário.", objective: "Aproveitar a data para gerar contatos e vendas.", audience: "Definir conforme a data.", strategy: "Campanha curta ligada ao tema da data, com oferta de experiência e não de desconto.", offer: "Experiência ou bônus especial da data.", channel: "Instagram" },
  { key: "clientes_atuais", label: "Ofertas para clientes atuais", desc: "Benefícios exclusivos para quem já treina.", objective: "Aumentar a fidelidade e o ticket dos alunos atuais.", audience: "Alunos ativos.", strategy: "Comunicação exclusiva no app e no WhatsApp com benefício por tempo limitado.", offer: "Benefício exclusivo para alunos (aula bônus, upgrade ou avaliação).", channel: "WhatsApp" }
];
export const KIND_NAME: Record<string, string> = Object.fromEntries(KINDS.map(k => [k.key, k.label]));

/* ------------------------------ calendário sazonal ------------------------------ */
export type Season = {
  key: string; month: number; title: string; theme: string; date: string; startBy: string; leadWeeks: number;
  kind: string; audience: string; offer: string; channel: string; ideas: string[];
};
type SeasonDef = Omit<Season, "date" | "startBy"> & { when: (y: number) => Date };

const D = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return D(y, month - 1, day);
}
function nthWeekday(y: number, m: number, weekday: number, n: number) {
  const first = D(y, m, 1).getUTCDay();
  return D(y, m, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7);
}
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const iso = (d: Date) => d.toISOString().slice(0, 10);

const SEASON_DEFS: SeasonDef[] = [
  { key: "verao-habitos", month: 1, title: "Projeto Verão e novos hábitos", theme: "Transformação e novos hábitos no começo do ano.", when: y => D(y, 0, 2), leadWeeks: 4, kind: "captacao", audience: "Quem faz promessa de início de ano e quer mudar de hábitos.", offer: "Avaliação + plano de 90 dias de transformação.", channel: "Instagram", ideas: ["Série \"90 dias de transformação\"", "Convite para avaliação gratuita nas primeiras semanas do ano"] },
  { key: "carnaval", month: 2, title: "Carnaval e retomada da rotina", theme: "Cuidar do corpo antes do Carnaval e retomar a rotina depois.", when: y => addDays(easter(y), -47), leadWeeks: 3, kind: "datas", audience: "Alunos atuais e interessados que querem voltar à rotina.", offer: "Aula de retomada pós-Carnaval com reavaliação.", channel: "Stories", ideas: ["Stories de contagem regressiva", "Mensagem de retomada na quarta-feira de cinzas"] },
  { key: "dia-mulher", month: 3, title: "Dia da Mulher e saúde feminina", theme: "Saúde, força e autoestima da mulher.", when: y => D(y, 2, 8), leadWeeks: 3, kind: "feminino", audience: "Mulheres de 25 a 55 anos.", offer: "Experiência exclusiva para mulheres com avaliação corporal.", channel: "Instagram", ideas: ["Depoimentos de alunas", "Reels sobre saúde da mulher e treino"] },
  { key: "outono", month: 4, title: "Outono e retomada dos cuidados", theme: "Temperaturas mais amenas: momento de retomar o treino.", when: y => D(y, 3, 1), leadWeeks: 3, kind: "saude", audience: "Quem parou no verão e quem quer começar.", offer: "Avaliação de retomada.", channel: "Instagram", ideas: ["Conteúdo \"o melhor momento para começar\"", "Convite para quem treinou no verão manter o ritmo"] },
  { key: "dia-maes", month: 5, title: "Dia das Mães", theme: "Presentear com saúde e cuidado.", when: y => nthWeekday(y, 4, 0, 2), leadWeeks: 4, kind: "datas", audience: "Filhos que querem presentear e mães que querem cuidar de si.", offer: "Vale-experiência de sessão para presentear, com avaliação.", channel: "Instagram", ideas: ["Vale-presente digital", "Stories com depoimento de mães alunas"] },
  { key: "namorados", month: 6, title: "Dia dos Namorados", theme: "Treinar a dois e cuidar da saúde do casal.", when: y => D(y, 5, 12), leadWeeks: 3, kind: "datas", audience: "Casais e pessoas que querem presentear.", offer: "Experiência em dupla (duas sessões experimentais).", channel: "Instagram", ideas: ["Desafio do casal", "Vale-experiência para presentear"] },
  { key: "inverno", month: 6, title: "Inverno: manter a constância", theme: "No frio a rotina cai: manter a constância dá resultado.", when: y => D(y, 5, 21), leadWeeks: 2, kind: "clientes_atuais", audience: "Alunos atuais e quem está desmotivado no frio.", offer: "Desafio de constância com benefício para quem completar.", channel: "WhatsApp", ideas: ["Desafio de frequência", "Eletroestimulação como aliada no frio"] },
  { key: "ferias", month: 7, title: "Férias e manutenção dos resultados", theme: "Não perder resultado durante as férias.", when: y => D(y, 6, 1), leadWeeks: 3, kind: "clientes_atuais", audience: "Alunos atuais e quem tem mais tempo livre.", offer: "Plano de manutenção para as férias.", channel: "WhatsApp", ideas: ["Plano de manutenção flexível", "Convite para quem tem tempo nas férias"] },
  { key: "dia-pais", month: 8, title: "Dia dos Pais", theme: "Saúde e presente para os pais.", when: y => nthWeekday(y, 7, 0, 2), leadWeeks: 4, kind: "datas", audience: "Filhos que querem presentear e pais 40+.", offer: "Vale-experiência com avaliação funcional.", channel: "Instagram", ideas: ["Vale-presente digital", "Conteúdo de saúde 40+"] },
  { key: "primavera", month: 9, title: "Primavera e renovação", theme: "Renovação de hábitos com a chegada da primavera.", when: y => D(y, 8, 22), leadWeeks: 3, kind: "captacao", audience: "Quem quer começar a se preparar para o verão.", offer: "Avaliação + plano de renovação.", channel: "Instagram", ideas: ["Série \"renove sua rotina\"", "Convite para aula experimental"] },
  { key: "outubro-rosa", month: 10, title: "Outubro Rosa e saúde da mulher", theme: "Conscientização e cuidado com a saúde da mulher.", when: y => D(y, 9, 1), leadWeeks: 3, kind: "feminino", audience: "Mulheres e familiares.", offer: "Experiência de bem-estar para mulheres.", channel: "Instagram", ideas: ["Conteúdo de prevenção e hábitos saudáveis", "Ação de bem-estar para mulheres"] },
  { key: "black-friday", month: 11, title: "Black Friday e ofertas especiais", theme: "Ofertas especiais sem desvalorizar o posicionamento premium.", when: y => addDays(nthWeekday(y, 10, 4, 4), 1), leadWeeks: 4, kind: "datas", audience: "Leads que ainda não fecharam e alunos que querem renovar antecipado.", offer: "Pacote especial com bônus (aulas extras ou reavaliação), em vez de desconto aberto.", channel: "WhatsApp", ideas: ["Lista de espera antecipada", "Renovação antecipada com bônus"] },
  { key: "verao-planejamento", month: 12, title: "Preparação para o verão e planejamento do próximo ano", theme: "Preparar o verão e planejar o próximo ano.", when: y => D(y, 11, 1), leadWeeks: 4, kind: "captacao", audience: "Quem quer chegar bem ao verão e alunos que querem planejar o próximo ano.", offer: "Plano de verão + renovação antecipada do ano.", channel: "Instagram", ideas: ["Planejamento de metas do próximo ano", "Convite para plano anual com benefício"] }
];

/** Oportunidades dos próximos meses, ordenadas por data. `today` no formato AAAA-MM-DD. */
export function upcomingSeasons(today: string, count = 12): Season[] {
  const y = Number(today.slice(0, 4));
  const out: Season[] = [];
  for (const yr of [y, y + 1]) for (const def of SEASON_DEFS) {
    const date = iso(def.when(yr));
    const { when: _w, ...rest } = def; void _w;
    out.push({ ...rest, date, startBy: iso(addDays(def.when(yr), -def.leadWeeks * 7)) });
  }
  return out.filter(s => s.date >= iso(addDays(new Date(today + "T00:00:00Z"), -7))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, count);
}
export function seasonByKey(key: string, today: string) { return upcomingSeasons(today, 30).find(s => s.key === key) || null; }

/* ---------------------------------- métricas ---------------------------------- */
export type Stats = { leads: number; info: number; trial: number; contracts: number; revenue: number; conversion: number; spent: number; roi: number | null };
export function statsFor(leads: Lead[], spent = 0): Stats {
  const n = (...st: string[]) => leads.filter(l => st.includes(l.stage)).length;
  const contracts = n("contratou");
  const revenue = leads.filter(l => l.stage === "contratou").reduce((t, l) => t + Number(l.value || 0), 0);
  return {
    leads: leads.length, info: n("informacao", "experimental", "contratou"), trial: n("experimental", "contratou"), contracts, revenue,
    conversion: leads.length ? Math.round((contracts / leads.length) * 1000) / 10 : 0, spent,
    roi: spent > 0 ? Math.round(((revenue - spent) / spent) * 1000) / 10 : null
  };
}

export const digits = (v: string | null | undefined) => (v || "").replace(/\D/g, "");
/** Compara telefones ignorando DDI e formatação (últimos 10 dígitos). */
export const samePhone = (a: string | null | undefined, b: string | null | undefined) => {
  const x = digits(a).slice(-10), y = digits(b).slice(-10);
  return x.length >= 8 && x === y;
};
