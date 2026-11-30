<div align="center">

<img src="./public/icon.svg" alt="FitHub Mono Logo" width="72" height="72" />

# FITHUB MONO

**High-Precision Monochromatic Workout, Progression & Performance PWA**

Aplicação web progressiva (**PWA**) de alta precisão, estritamente monocromática (**Dark & Light Mode**), projetada para prescrição de **Treinos Semanais**, execução em tempo real na academia, controle de sobrecarga progressiva e análise biomecânica/estatística — operando de forma híbrida com **Cloud Sync (Supabase + RLS)** e **Modo Offline Isolado**.

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.4-09090b?style=flat-square&logo=nextdotjs&logoColor=ffffff&labelColor=27272a" alt="Next.js 16.4" />
  <img src="https://img.shields.io/badge/React-19.3-09090b?style=flat-square&logo=react&logoColor=ffffff&labelColor=27272a" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.0-09090b?style=flat-square&logo=typescript&logoColor=ffffff&labelColor=27272a" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-09090b?style=flat-square&logo=tailwindcss&logoColor=ffffff&labelColor=27272a" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-09090b?style=flat-square&logo=supabase&logoColor=ffffff&labelColor=27272a" alt="Supabase PostgreSQL + RLS" />
  <img src="https://img.shields.io/badge/PWA-Offline_First-09090b?style=flat-square&logo=pwa&logoColor=ffffff&labelColor=27272a" alt="PWA Offline First" />
</p>

</div>

---

## Índice

- [Visão Geral](#visão-geral)
- [Principais Funcionalidades](#principais-funcionalidades)
- [Arquitetura Híbrida (Offline-First + Cloud Sync)](#arquitetura-híbrida-offline-first--cloud-sync)
- [Segurança & Confiabilidade](#segurança--confiabilidade)
- [Stack Tecnológica](#stack-tecnológica)
- [Estrutura do Repositório](#estrutura-do-repositório)
- [Modelo de Dados (PostgreSQL / Supabase)](#modelo-de-dados-postgresql--supabase)
- [Como Executar Localmente](#como-executar-localmente)
- [Configuração de Produção (Supabase & Vercel)](#configuração-de-produção-supabase--vercel)

---

## Visão Geral

O **FitHub Mono** foi construído para resolver um problema real de quem treina com seriedade: aplicativos tradicionais de academia costumam ser poluídos, lentos em ambientes sem sinal de celular ou engessados para divisões personalizadas.

A interface adota uma **identidade visual 100% monocromática** (`#000000`, `#ffffff` e escala `zinc`) com tipografia técnica (`Inter` + `JetBrains Mono`), priorizando legibilidade imediata entre séries, zero distração visual e resposta instantânea — mesmo quando o celular perde o 4G dentro da academia.

---

## Principais Funcionalidades

### 1. Execução em Tempo Real (`Treino Diário`)
- **Vídeo & Guia Biomecânico do Exercício do Momento:** clique sobre o nome de qualquer exercício (ou no botão **Vídeo**) para abrir o player interativo com **128 animações anatômicas** e **41 vídeos reais em HD 720p** em loop, alternância **Filtro Mono / Cor Original**, prescrição ao vivo da sessão, guia técnico em português (*Posição, Execução, Respiração e Erros a Evitar*) e vínculo de links personalizados (`YouTube`, `Shorts` ou `.mp4`).
- **Cálculo Automático de Aquecimento & Preparatória:** calcula automaticamente as cargas percentuais de aquecimento (ex.: `35%`) e série preparatória (ex.: `80%`) a partir da sua carga de trabalho (`100%`).
- **Registro Rápido ou Série a Série com RIR / RPE:** preencha em linha única ou expanda cada exercício série por série com carga individual, repetições realizadas, escala de esforço **RIR** (*Falha / RIR 0*, *RIR 1*, *RIR 2*, *RIR 3+*) e estimativa instantânea de **1RM** (fórmula de Epley).
- **Detector de Recordes (`PR`) & Sobrecarga Progressiva (`↑ Subir +2.5kg`):** identifica automaticamente novos recordes pessoais de carga ou 1RM e sugere incremento de carga quando todas as séries/repetições da sessão anterior foram cumpridas.
- **Calculadora de Anilhas Integrada:** exibe a montagem exata de anilhas por lado (`25`, `20`, `15`, `10`, `5`, `2.5`, `1.25 kg`) para barras olímpicas, standard, W ou máquinas articuladas.
- **Substituição Inteligente "Máquina Ocupada" (`⇄ Substituir hoje`):** sugere exercícios biomecanicamente equivalentes do mesmo grupo muscular (priorizando equipamentos livres/diferentes) apenas para o treino de hoje, preservando seu plano semanal original.
- **Modo Semana de Deload (`-20%`):** aplica redução temporária de `-20%` nas cargas e `-1` série no volume para recuperação articular e do SNC sem sobrescrever suas cargas titulares de `100%`.
- **Cronômetro de Precisão para Academia:** contagem baseada em timestamp exato (`Date.now()`), imune ao bloqueio de tela ou segundo plano no celular, com alerta sonoro sintetizado via *Web Audio API*, vibração háptica e trava de **Tela Acesa** (*Screen Wake Lock API*).

### 2. Construtor Completo de `Treinos Semanais`
- **Hierarquia Semanal Real:** organize divisões como `A`, `B`, `C`, `UPPER`, `LOWER`, `PUSH`, `PULL`, `LEGS` e dias de descanso (`REST`) dentro de múltiplos **Planos Semanais** independentes (`Segunda` a `Domingo`).
- **Criação do Zero ou via 5 Presets Clássicos:** comece em branco ou a partir de *ABC + Upper/Lower*, *Push/Pull/Legs 6x*, *Upper/Lower 4x*, *ABC Clássico* ou *Full Body 3x*.
- **Catálogo Nativo de 128 Exercícios:** base curada em português distribuída em **12 grupos musculares** e **7 categorias de equipamento**, além de criação de exercícios personalizados com UUID criptográfico.

### 3. Performance, Constância & Evolução Corporal
- **Indicadores Executivos (KPIs):** taxa percentual de constância, contagem de presenças vs. faltas, tonelagem total levantada (`kg`) e recordes históricos.
- **Visualização de Dados:** *Heatmap* de frequência dos últimos 28 dias, curva de progressão de carga + 1RM máximo por exercício, distribuição semanal de séries por grupo muscular e gráfico comparativo **Peso Corporal (`kg`) × Força (`1RM`)**.

### 4. Compartilhamento QR & Portabilidade Universal
- **Compartilhamento por Link Compactado & QR Code Nativo:** codifica qualquer Treino Semanal diretamente na URL (`?share=...` com compressão *DEFLATE* Base64URL) e gera um **QR Code SVG monocromático** 100% local (sem APIs externas).
- **Importação & Exportação Flexível:** importador tolerante a formatos em **Markdown (`.md`)** e **CSV (`.csv`)**, exportador formatado para **Notion** e backup completo validado em **JSON (`.json`)**.

---

## Arquitetura Híbrida (Offline-First + Cloud Sync)

```mermaid
flowchart LR
  UI["Interface React 19 + Next.js 16"]
  LS["localStorage Isolado (:offline | :cloud:uid)"]
  QUEUE["Fila Offline + Debounce 700ms"]
  SW["Service Worker PWA v4"]
  AUTH["Supabase Auth + /auth/confirm"]
  DB[("PostgreSQL + RLS (6 Tabelas)")]

  UI <--> LS
  UI --> QUEUE
  UI <--> SW
  QUEUE <-->|"Reconexão automática"| DB
  UI <--> AUTH
  AUTH --> DB
```

---

## Segurança & Confiabilidade

O projeto implementa controles de segurança em profundidade no cliente, nas bordas HTTP e no banco de dados:

| Camada | Implementação Técnica |
| :--- | :--- |
| **Banco de Dados (RLS & Constraints)** | Políticas estritas `auth.uid() = user_id` em todas as tabelas de usuário, limites de payload em colunas `JSONB` via `pg_column_size(...)` e travas `CHECK` de comprimento e intervalo numérico ([`supabase-schema.sql`](./supabase-schema.sql)). |
| **Isolamento Multi-Usuário Local** | Particionamento de chaves `localStorage` entre `:offline` e `:cloud:<userId>`, com limpeza integral do escopo autenticado no momento do *Logout*. |
| **Resiliência de Rede** | *Debounce* de `700ms` com controle monotônico de sequência e fila offline persistente que reenvia alterações automaticamente ao recuperar conexão (`online` event). |
| **Cabeçalhos HTTP & CSP** | `Content-Security-Policy` restritiva, `Strict-Transport-Security (HSTS)`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e `Permissions-Policy` ([`next.config.ts`](./next.config.ts)). |
| **Sanitização de Entrada/Saída** | Prevenção contra *CSV Formula Injection* (`=`, `+`, `-`, `@`), bloqueio de chaves de *Prototype Pollution* (`__proto__`, `constructor`, `prototype`), validação estrutural de backups `.JSON` e teto de `2 MB` para uploads ([`lib/security.ts`](./lib/security.ts)). |
| **Fluxo de Autenticação Dedicado** | Validação de senha forte, *cooldown* progressivo contra força bruta, rota dedicada [`/auth/confirm`](./app/auth/confirm/page.tsx) com limpeza de tokens da URL, páginas `404`/`500` próprias e templates HTML monocromáticos de e-mail ([`supabase/email-templates/`](./supabase/email-templates/)). |

---

## Stack Tecnológica

| Categoria | Tecnologias |
| :--- | :--- |
| **Framework & Runtime** | [Next.js 16.4](https://nextjs.org/) (App Router + Turbopack), [React 19.3](https://react.dev/), [TypeScript 5](https://www.typescriptlang.org/) |
| **Estilização & Design System** | [Tailwind CSS v4](https://tailwindcss.com/), CSS Custom Properties (`dark` / `light`), [Lucide Icons](https://lucide.dev/), fontes `Inter` & `JetBrains Mono` |
| **Visualização de Dados** | [Recharts 3](https://recharts.org/) |
| **Backend & Autenticação** | [Supabase](https://supabase.com/) (`@supabase/supabase-js` v2, PostgreSQL, Row Level Security, Google OAuth) |
| **APIs Nativas Web / PWA** | Service Worker Cache API, Screen Wake Lock API, Web Audio API, Vibration API, CompressionStream (`deflate-raw`) |

---

## Estrutura do Repositório

```text
fithub-mono/
├── app/
│   ├── auth/confirm/page.tsx      # Callback seguro de confirmação de e-mail, OAuth e redefinição de senha
│   ├── error.tsx                  # Boundary monocromático de recuperação de erros em rotas
│   ├── global-error.tsx           # Fallback raiz de erro crítico
│   ├── globals.css                # Tokens de tema monocromático (Dark & Light)
│   ├── layout.tsx                 # Metadados PWA, fontes e configuração de viewport
│   ├── not-found.tsx              # Página 404 personalizada na identidade FitHub Mono
│   └── page.tsx                   # Orquestrador principal (Treino Diário, Semanal, Performance e Backup)
├── components/
│   ├── AuthGate.tsx               # Tela de Login, Cadastro Forte, Recuperação, Google OAuth e Modo Offline
│   ├── ExerciseSwapModal.tsx      # Substituição equivalente para "Máquina Ocupada"
│   ├── ExerciseVideoModal.tsx     # Player de vídeo HD / animação biomecânica + dicas técnicas
│   ├── PlateCalculatorModal.tsx   # Calculadora visual de anilhas por lado da barra
│   ├── RestTimer.tsx              # Cronômetro exato por timestamp + áudio + Wake Lock
│   ├── SharePlanModal.tsx         # Compartilhamento de planos por link compactado e QR Code SVG
│   ├── WorkoutBuilder.tsx         # Editor completo de Treinos Semanais e catálogo de exercícios
│   └── WorkoutImporter.tsx        # Importador inteligente de fichas Markdown (.md) e CSV (.csv)
├── lib/
│   ├── exercise-catalog.ts        # Catálogo nativo com 128 exercícios, grupos musculares e busca normalizada
│   ├── exercise-videos.ts         # Mapeamento verificado de vídeos HD, animações e guias técnicos em PT-BR
│   ├── qr-code.ts                 # Gerador local de matriz QR Code (ISO/IEC 18004) em SVG monocromático
│   ├── security.ts                # Sanitização, anti-CSV injection, validação de senha e limites de segurança
│   ├── share-plan.ts              # Serialização e compressão DEFLATE Base64URL de planos semanais
│   ├── supabase.ts                # Cliente Supabase resiliente com detecção de configuração
│   ├── theme.ts                   # Persistência e aplicação reativa de tema Dark/Light
│   ├── workout-data.ts            # Tipagens centrais, presets semanais, cálculos de 1RM/Deload e validadores
│   └── workout-io.ts              # Parsers e geradores de Markdown, CSV (Notion) e backups
├── public/
│   ├── icon.svg                   # Emblema vetorial monocromático
│   ├── icon-192.png / 512.png     # Ícones instaláveis do PWA (Android / iOS / Desktop)
│   ├── manifest.json              # Web App Manifest
│   └── sw.js                      # Service Worker offline-first com proteção de rotas /auth/
├── supabase/
│   └── email-templates/           # 4 templates HTML monocromáticos para o Supabase Auth + guia de ativação
└── supabase-schema.sql            # Script SQL 100% idempotente (tabelas, índices, RLS, CHECKs e seed de 128 exercícios)
```

---

## Modelo de Dados (PostgreSQL / Supabase)

Todas as tabelas são criadas pelo script idempotente [`supabase-schema.sql`](./supabase-schema.sql) com **Row Level Security** ativada:

| Tabela | Finalidade | Isolamento RLS |
| :--- | :--- | :--- |
| `public.user_schedules` | Mapeamento dos 7 dias da semana para códigos de treino do plano ativo | `auth.uid() = user_id` |
| `public.user_workouts` | Envelope `JSONB` v3 contendo todos os Treinos Semanais do usuário | `auth.uid() = user_id` |
| `public.attendance_logs` | Histórico diário de presença (`completed`), falta (`missed`) e tonelagem | `auth.uid() = user_id` |
| `public.exercise_logs` | Snapshot histórico de cargas, séries, repetições e volume gerado por exercício | `auth.uid() = user_id` |
| `public.exercise_catalog` | Base global de 128 exercícios (`is_system = true`) + exercícios privados por usuário | Leitura pública do sistema / Escrita restrita ao dono |
| `public.body_weight_logs` | Registro cronológico de peso corporal (`kg`) e observações | `auth.uid() = user_id` |

---

## Como Executar Localmente

### Pré-requisitos
- **Node.js** `20.x` ou superior
- **npm** `10.x` ou superior

### Passo a passo

1. **Clone o repositório e instale as dependências:**
   ```bash
   git clone https://github.com/daniel-oliveira-kirmse/fithub_mono.git
   cd fithub_mono
   npm install
   ```

2. **Configure as variáveis de ambiente *(opcional para Modo Offline)*:**
   ```bash
   cp .env.example .env.local
   ```
   Preencha `.env.local` com as credenciais públicas do seu projeto Supabase:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
   ```
   > **Nota:** Caso `.env.local` não seja configurado, o aplicativo funciona integralmente através do **Modo Offline Isolado** usando `localStorage`.

3. **Inicie o servidor de desenvolvimento:**
   ```bash
   npm run dev
   ```
   Acesse `http://localhost:3000`.

4. **Validação de qualidade e build de produção:**
   ```bash
   npm run lint
   npm run build
   npm run start
   ```

---

## Configuração de Produção (Supabase & Vercel)

1. **Provisionar Banco de Dados:**
   - No painel do Supabase, abra **SQL Editor**, cole o conteúdo integral de [`supabase-schema.sql`](./supabase-schema.sql) e clique em **Run**.
2. **Configurar URLs Autorizadas (`Authentication → URL Configuration`):**
   - Defina **Site URL** com o domínio final de produção (ex.: `https://seu-app.vercel.app`, sem barra final).
   - Em **Redirect URLs**, adicione `https://seu-app.vercel.app/**` e `http://localhost:3000/**`.
3. **Personalizar E-mails Transacionais (`Authentication → Email Templates`):**
   - Aplique os templates HTML monocromáticos em português disponíveis em [`supabase/email-templates/`](./supabase/email-templates/README.md) para *Confirm signup*, *Reset password*, *Magic Link* e *Change Email Address*.
4. **Deploy na Vercel:**
   - Conecte o repositório GitHub à Vercel, adicione `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` em **Environment Variables** e publique a branch `main`.

---

<div align="center">

Desenvolvido com foco em **precisão de treino, minimalismo monocromático e engenharia segura**.

</div>
