# JG Personal Trainer — app completo (Next.js + Supabase, PWA)

Painel do personal no padrão **preto e dourado** + área do aluno instalável no celular.

## O que já funciona

**Painel do personal (`/admin`)**
- **Dashboard** fiel à referência: alunos ativos, aulas no mês, aulas agendadas, faturamento (com % vs. mês anterior), gráfico de faturamento (6 ou 12 meses), próximas aulas, distribuição de treinos, banner com frase + assinatura, agenda do dia, receita do mês, evolução, meta do mês e notificações.
- **Alunos**: cadastro/edição/exclusão, busca, ativo/inativo, objetivos e restrições, **código de acesso** (gera, envia pelo WhatsApp, bloqueia, desconecta aparelhos).
- **Treinos**: biblioteca de exercícios com **upload de vídeo** (privado) ou link do YouTube, **mapa muscular clicável** (principal = vermelho, secundário = azul, estabilizador = verde), 29 exercícios básicos prontos para importar; fichas A/B/C por aluno com séries, repetições, carga, descanso, instruções, reordenar e duplicar para outro aluno.
- **Agenda**: visão semanal, agendar (com repetição semanal), concluir, cancelar, reabrir.
- **Financeiro**: gerar mensalidades do mês automaticamente, receber (Pix, cartão...), atrasados com lembrete pelo WhatsApp, meta mensal.
- **Avaliações**: peso, altura, % gordura, 10 circunferências, fotos privadas, gráficos e comparativo primeira × última.
- **Comunicação**: chat com cada aluno e avisos (para todos ou um aluno).
- **Relatórios**: faturamento 12 meses, treinos por semana, ranking de frequência, exportação CSV.
- **Configurações**: nome, marca, frase do banner, foto do banner, meta, WhatsApp, troca de senha.

**Área do aluno (`/aluno`)** — entra só com o código `JG-XXXX-XXXX`
- Início (próxima aula, fichas, avisos, treinos no mês, semanas seguidas).
- **Treino guiado**: vídeo, músculos trabalhados, marcar séries, **cronômetro de descanso** com som/vibração, carga usada (mostra a da última vez), progresso salvo se o app fechar, finalizar com nível de esforço e comentário.
- Evolução (peso, medidas, fotos, histórico de treinos) e mensagens com o personal.
- **PWA**: instalável (Android e iPhone), ícone dourado, tela offline.

## Segurança implementada
- Código do aluno guardado só como **HMAC-SHA256** (nunca em texto); exibido uma única vez.
- Sessão do aluno em cookie **HttpOnly + Secure + SameSite**, 30 dias, revogável (por aparelho ou bloqueio total); nada no `sessionStorage`.
- **Rate limiting**: 8 tentativas erradas por IP a cada 15 min (IP guardado como hash).
- O aluno nunca acessa o banco direto: toda leitura/gravação passa pelo servidor, que valida a sessão e filtra pelo `student_id` da sessão (nunca o enviado pelo navegador).
- RLS em todas as tabelas; buckets privados com URLs assinadas; uploads validados por tipo e tamanho e restritos à pasta do personal.
- Lista de e-mails autorizados no painel (`ADMIN_EMAILS`), cabeçalhos de segurança, CSV protegido contra injeção de fórmulas.

---

## Como colocar no ar (passo a passo)

### 1) Supabase
1. Crie um projeto em https://supabase.com.
2. **SQL Editor** → cole e execute **todo** o arquivo `supabase/schema.sql` (cria tabelas, regras de segurança e os buckets de arquivos). Pode rodar de novo sem problema.
3. **Authentication → Users → Add user**: crie seu usuário (e-mail + senha forte, marque "Auto confirm").
4. **Authentication → Sign In / Providers → Email**: **desative "Allow new users to sign up"** (só você entra no painel).
5. **Authentication → URL Configuration**: em *Site URL* coloque o endereço do app (ex.: `https://seu-app.vercel.app`) e em *Redirect URLs* adicione `https://seu-app.vercel.app/auth/callback` (para "Esqueci minha senha").
6. **Project Settings → API**: copie `Project URL`, `anon key` e `service_role key`.

### 2) Variáveis de ambiente
Copie `.env.example` para `.env.local` e preencha. Gere o segredo dos alunos com:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```
> `SUPABASE_SERVICE_ROLE_KEY` e `STUDENT_SESSION_SECRET` são secretos: nunca use prefixo `NEXT_PUBLIC_` e nunca faça commit do `.env.local`.

### 3) Rodar no computador (opcional)
```bash
npm install
npm run dev
```
Abra http://localhost:3000 → "Sou o personal".

### 4) Publicar (GitHub + Vercel)
1. Suba a pasta para um repositório **privado** no GitHub.
2. Em https://vercel.com → *Add New Project* → importe o repositório.
3. Em *Environment Variables*, cadastre as mesmas variáveis do `.env.local`.
4. *Deploy*. Depois atualize a *Site URL* do Supabase com o endereço final.

### 5) Primeiro uso
1. Entre em `/login` → **Configurações**: confira nome, marca, meta e envie a foto do banner.
2. **Treinos → Biblioteca** → "Adicionar exercícios básicos" e anexe seus vídeos.
3. **Alunos → Novo aluno** → "Gerar código de acesso" → "Enviar no WhatsApp".
4. Crie as fichas do aluno. Ele acessa `seu-app/aluno`, digita o código e instala na tela inicial.

## Limites e observações
- Vídeos: até **50 MB** (limite do plano gratuito do Supabase). Grave em 720p ou comprima antes.
- Plano gratuito do Supabase pausa projetos sem uso por 7 dias — para uso real, considere o plano Pro e ative backups.
- Datas no horário de Brasília (America/Sao_Paulo).
- Para trocar as cores do mapa muscular, edite `ROLE_COLORS` em `lib/muscles.ts`. A marca das telas públicas (login/aluno) pode ser ajustada com `NEXT_PUBLIC_BRAND_NAME` e `NEXT_PUBLIC_BRAND_SUBTITLE`.

## LGPD — antes de usar com alunos reais
- Publique política de privacidade e termos; colete **consentimento** para dados de saúde e fotos.
- Registre só o necessário; exclua dados de ex-alunos quando não forem mais necessários (excluir aluno remove tudo).
- Limpeza opcional periódica: comandos no fim do `schema.sql`.

## Estrutura
```
app/admin/...        painel (dashboard, alunos, treinos, agenda, financeiro, avaliações, comunicação, relatórios, configurações)
app/aluno/...        área do aluno (código, início, treinos, evolução, mensagens)
app/api/student/...  login/logout do aluno (cookie HttpOnly)
components/          visual (cartões, navegação, mapa muscular, gráficos, formulários)
lib/                 segurança, sessão do aluno, formatação, músculos
supabase/schema.sql  banco completo + RLS + storage
public/              manifest, service worker, ícones
```
