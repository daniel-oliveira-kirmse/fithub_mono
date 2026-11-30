# FitHub Mono — High-Precision Workout & Performance PWA

Aplicação web progressiva (**PWA**) estritamente monocromática (Dark & Light Mode) para prescrição de **Treinos Semanais**, execução diária em academia, progressão de cargas e análise de performance com operação híbrida **Cloud Sync (Supabase)** e **Modo Offline Isolado**.

---

## Principais Funcionalidades

- **Hierarquia Completa de Treinos Semanais:**
  - Crie múltiplos **Treinos Semanais** do zero (dia a dia de Segunda a Domingo), use 5 presets clássicos (*Meu Treino ABC + Upper/Lower*, *Push/Pull/Legs 6x*, *Upper/Lower 4x*, *ABC Clássico*, *Full Body 3x*) ou duplique planos existentes.
  - Base integrada com **128 exercícios** em português organizados por 12 grupos musculares e 7 tipos de equipamento + criação de exercícios personalizados com UUID criptográfico.
- **Execução Inteligente em Academia (Treino Diário):**
  - **Vídeo & Guia Biomecânico do Exercício do Momento:** clique diretamente no nome do exercício ou em **Vídeo** para abrir o player interativo com vídeos reais em loop HD (`.mp4`) e animações anatômicas para todos os **128 exercícios** da base, alternância **Filtro Mono / Cor Original**, prescrição ao vivo da sessão, dicas técnicas em português e vinculação de links próprios (YouTube / Shorts / `.mp4`).
  - **Registro Rápido ou Série a Série + RIR/RPE:** alterne entre preenchimento rápido em 1 linha ou expanda série por série com carga individual, repetições, *RIR* (*Falha / RIR 0*, *RIR 1*, *RIR 2*, *RIR 3+*) e cálculo automático de **1RM Estimado** (Epley).
  - **Detector Automático de Recordes (`PR`) & Sobrecarga Progressiva (`↑ Subir +2.5kg`):** destaca recordes históricos de carga ou 1RM e sugere progressão quando a meta da sessão anterior foi batida.
  - **Calculadora de Anilhas Integrada:** clique no ícone de anilha em qualquer carga (aquecimento, preparatória ou 100%) para ver exatamente quantas anilhas montar de cada lado da barra ou máquina.
  - **Botão "Máquina Ocupada" (`⇄ Substituir hoje`):** sugere substitutos equivalentes do mesmo grupo muscular (priorizando equipamentos livres/diferentes) apenas para a sessão do dia, sem alterar seu Treino Semanal fixo.
  - **Modo Semana de Deload (`-20%`):** reduz temporariamente cargas em `-20%` e volume em `-1` série para recuperação articular e do SNC sem sobrescrever suas cargas reais de 100%.
  - **Cronômetro Real de Academia:** contagem exata por timestamp (`Date.now()`) imune ao bloqueio de tela/segundo plano, alerta sonoro via *Web Audio API*, vibração háptica e *Screen Wake Lock API* (**Tela Acesa**).
- **Compartilhamento Instantâneo por Link & QR Code:**
  - Gere um link compactado (`?share=...`) e um **QR Code SVG monocromático** 100% local para compartilhar qualquer Treino Semanal em 1 clique.
- **Performance, Constância & Evolução Corporal:**
  - KPIs de taxa de constância, tonelagem total levantada, heatmap de 28 dias, evolução de carga + 1RM máximo, volume semanal por grupo muscular e gráfico comparativo **Peso Corporal (kg) × Força (1RM)**.
- **Importação & Exportação Universal:**
  - Importador inteligente de fichas em **Markdown (`.md`)** e **CSV (`.csv`)**, exportador pronto para **Notion** e backup completo validado em **JSON (`.json`)**.

---

## Segurança & Confiabilidade

- **Row Level Security (RLS) + Constraints `CHECK` no PostgreSQL:** isolamento estrito por `auth.uid() = user_id`, limites de bytes em colunas `JSONB` (`pg_column_size`), limites de caracteres e tetos numéricos em todas as tabelas ([supabase-schema.sql](./supabase-schema.sql)).
- **Isolamento de `localStorage` Multi-Usuário:** separação estrita entre `:offline` e `:cloud:<userId>` com limpeza completa do cache em nuvem no **Logout**.
- **Debounce (`700ms`) + Fila Offline Automática:** alterações feitas sem sinal 4G na academia entram na fila persistente e sincronizam automaticamente quando a conexão retorna.
- **Headers HTTP & Sanitização:** `Content-Security-Policy` (CSP), `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, proteção contra *CSV Formula Injection*, *Prototype Pollution* e limite de upload de `2 MB`.
- **Autenticação Completa:** Login, Cadastro com requisito de senha forte, Recuperação/Redefinição de senha por e-mail e Login Social com Google.

---

## Como Executar Localmente

1. Instale as dependências:
   ```bash
   npm install
   ```
2. *(Opcional — Modo Cloud)* Crie `.env.local` com as chaves públicas do seu projeto Supabase:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
   ```
   E execute o script idempotente [supabase-schema.sql](./supabase-schema.sql) no **SQL Editor** do painel do Supabase.
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
4. Build e validação de produção:
   ```bash
   npm run lint
   npm run build
   npm run start
   ```
