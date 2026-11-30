# Templates de E-mail Monocromáticos & Configuração de URLs no Supabase

Estes templates seguem 100% a identidade visual monocromática do **FitHub Mono** (compatíveis com Gmail Web/Mobile, Apple Mail e Outlook) e conectam os links diretamente à página personalizada `/auth/confirm` do sistema.

---

## 1. Corrigir o Domínio de Redirecionamento (evita o erro `404 DEPLOYMENT_NOT_FOUND` da Vercel)

No painel do **Supabase**, acesse **Authentication → URL Configuration**:

1. **Site URL:** coloque exatamente a URL real de produção do seu projeto na Vercel (com `https://` e sem barra no final — ex.: `https://fithub-mono.vercel.app`, exatamente como aparece no botão *Visit* do painel da Vercel).
   > **Atenção:** o endereço `https://fithubmono.vercel.app` (sem hífen) não possui deploy na Vercel, por isso gerava `404 DEPLOYMENT_NOT_FOUND`.
2. **Redirect URLs:** clique em **Add URL** e adicione:
   - `https://<SEU-DOMINIO-REAL>.vercel.app/**`
   - `http://localhost:3000/**`

Clique em **Save**.

---

## 2. Ativar os E-mails Personalizados em Português

No painel do **Supabase**, acesse **Authentication → Email Templates** e cole o assunto (**Subject heading**) e o código HTML (**Message body — Source**) correspondentes:

| Aba no Supabase | Subject heading sugerido | Arquivo HTML para colar |
| :--- | :--- | :--- |
| **Confirm signup** | `FitHub Mono — Confirme seu e-mail para ativar sua conta` | [`confirm-signup.html`](./confirm-signup.html) |
| **Reset password** | `FitHub Mono — Redefinição de senha segura` | [`reset-password.html`](./reset-password.html) |
| **Magic Link** | `FitHub Mono — Seu link de acesso rápido` | [`magic-link.html`](./magic-link.html) |
| **Change Email Address** | `FitHub Mono — Confirme a alteração do seu e-mail` | [`change-email.html`](./change-email.html) |

Clique em **Save** em cada aba alterada.
