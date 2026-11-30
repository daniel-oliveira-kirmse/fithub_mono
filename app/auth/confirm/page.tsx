'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { EmailOtpType } from '@supabase/supabase-js';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  Dumbbell,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {
  mapAuthErrorMessage,
  validateStrongPassword,
} from '@/lib/security';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  type ThemeMode,
  applyDocumentTheme,
  getThemeStyle,
  readStoredTheme,
} from '@/lib/theme';

type ConfirmStatus =
  | 'verifying'
  | 'verified'
  | 'recovery'
  | 'password-updated'
  | 'idle'
  | 'error';

const ACCESS_MODE_KEY = 'fithub_mono_access_mode_v1';

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

export default function AuthConfirmPage() {
  const router = useRouter();
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [status, setStatus] = useState<ConfirmStatus>('verifying');
  const [confirmedEmail, setConfirmedEmail] = useState<string | null>(null);
  const [verificationKind, setVerificationKind] = useState<
    'signup' | 'magiclink' | 'email_change' | 'oauth'
  >('signup');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [redirectCountdown, setRedirectCountdown] = useState<number>(3);

  // Estado para redefinição de senha (fluxo recovery)
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFormError, setPasswordFormError] = useState<string | null>(
    null
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      const saved = readStoredTheme();
      setTheme(saved);
      applyDocumentTheme(saved);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyDocumentTheme(next);
  };

  useEffect(() => {
    let active = true;

    const verifyAuthCallback = async () => {
      if (typeof window === 'undefined') return;

      const searchParams = new URLSearchParams(window.location.search);
      const rawHash = window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(rawHash);

      const scrubUrl = () => {
        try {
          window.history.replaceState({}, '', window.location.pathname);
        } catch {
          // Ignora
        }
      };

      // 1. Verifica erros explícitos vindos do Supabase na URL (?error=... ou #error=...)
      const errCode =
        searchParams.get('error_code') ??
        hashParams.get('error_code') ??
        searchParams.get('error') ??
        hashParams.get('error');
      const errDesc =
        searchParams.get('error_description') ??
        hashParams.get('error_description');

      if (errCode || errDesc) {
        scrubUrl();
        if (!active) return;
        setErrorMessage(
          mapAuthErrorMessage(`${errCode ?? ''} ${errDesc ?? ''}`.trim())
        );
        setStatus('error');
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        if (!active) return;
        setErrorMessage(
          'A conexão com o Supabase não está configurada neste ambiente.'
        );
        setStatus('error');
        return;
      }

      const rawType = (
        searchParams.get('type') ??
        hashParams.get('type') ??
        ''
      ).toLowerCase();
      const modeParam = (searchParams.get('mode') ?? '').toLowerCase();
      const isRecoveryFlow = rawType === 'recovery' || modeParam === 'recovery';

      const kind: 'signup' | 'magiclink' | 'email_change' | 'oauth' =
        rawType === 'email_change'
          ? 'email_change'
          : rawType === 'magiclink'
            ? 'magiclink'
            : searchParams.get('code') && !rawType
              ? 'oauth'
              : 'signup';

      const tokenHash = searchParams.get('token_hash');
      const code = searchParams.get('code');
      const hashAccessToken = hashParams.get('access_token');
      const hashRefreshToken = hashParams.get('refresh_token');

      try {
        // 2. Fluxo Token Hash (?token_hash=...&type=...)
        if (tokenHash && VALID_OTP_TYPES.has(rawType as EmailOtpType)) {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: rawType as EmailOtpType,
          });
          scrubUrl();
          if (!active) return;
          if (error) {
            setErrorMessage(mapAuthErrorMessage(error.message));
            setStatus('error');
            return;
          }
          const userEmail = data.user?.email ?? data.session?.user?.email ?? null;
          setConfirmedEmail(userEmail);
          setVerificationKind(kind);
          if (isRecoveryFlow) {
            setStatus('recovery');
          } else {
            window.localStorage.setItem(ACCESS_MODE_KEY, 'cloud');
            setStatus('verified');
          }
          return;
        }

        // 3. Fluxo Hash Implícito (#access_token=...&refresh_token=...)
        if (hashAccessToken && hashRefreshToken) {
          const { data: existingSession } = await supabase.auth.getSession();
          let sessionUser = existingSession.session?.user ?? null;

          if (!sessionUser) {
            const { data, error } = await supabase.auth.setSession({
              access_token: hashAccessToken,
              refresh_token: hashRefreshToken,
            });
            if (error) {
              scrubUrl();
              if (!active) return;
              setErrorMessage(mapAuthErrorMessage(error.message));
              setStatus('error');
              return;
            }
            sessionUser = data.session?.user ?? null;
          }

          scrubUrl();
          if (!active) return;
          setConfirmedEmail(sessionUser?.email ?? null);
          setVerificationKind(kind);
          if (isRecoveryFlow) {
            setStatus('recovery');
          } else {
            window.localStorage.setItem(ACCESS_MODE_KEY, 'cloud');
            setStatus('verified');
          }
          return;
        }

        // 4. Fluxo PKCE (?code=...)
        if (code) {
          const { data: preSession } = await supabase.auth.getSession();
          let sessionUser = preSession.session?.user ?? null;

          if (!sessionUser) {
            const { data, error } =
              await supabase.auth.exchangeCodeForSession(code);
            if (error) {
              // Caso o SDK já tenha processado em paralelo, checamos getSession mais uma vez
              const { data: retrySession } = await supabase.auth.getSession();
              sessionUser = retrySession.session?.user ?? null;
              if (!sessionUser) {
                scrubUrl();
                if (!active) return;
                setErrorMessage(mapAuthErrorMessage(error.message));
                setStatus('error');
                return;
              }
            } else {
              sessionUser = data.session?.user ?? data.user ?? null;
            }
          }

          scrubUrl();
          if (!active) return;
          setConfirmedEmail(sessionUser?.email ?? null);
          setVerificationKind(kind);
          if (isRecoveryFlow) {
            setStatus('recovery');
          } else {
            window.localStorage.setItem(ACCESS_MODE_KEY, 'cloud');
            setStatus('verified');
          }
          return;
        }

        // 5. Acesso direto a /auth/confirm sem parâmetros: verifica se já há sessão ativa
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        if (data.session?.user) {
          setConfirmedEmail(data.session.user.email ?? null);
          if (isRecoveryFlow) {
            setStatus('recovery');
          } else {
            window.localStorage.setItem(ACCESS_MODE_KEY, 'cloud');
            setStatus('verified');
          }
        } else {
          setStatus('idle');
        }
      } catch {
        if (!active) return;
        setErrorMessage(
          'Não foi possível validar o link de autenticação. Verifique sua conexão e tente novamente.'
        );
        setStatus('error');
      }
    };

    const timer = window.setTimeout(() => {
      void verifyAuthCallback();
    }, 80);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  // Contagem regressiva automática após confirmação bem-sucedida
  useEffect(() => {
    if (status !== 'verified' && status !== 'password-updated') return;
    if (redirectCountdown <= 0) {
      router.replace('/');
      return;
    }
    const id = window.setTimeout(() => {
      setRedirectCountdown((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [status, redirectCountdown, router]);

  const passwordCheck = validateStrongPassword(newPassword);
  const passwordsMatch =
    newPassword.length > 0 && newPassword === confirmPassword;

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFormError(null);

    if (!passwordCheck.valid) {
      setPasswordFormError(
        passwordCheck.error ??
          'A senha deve ter ao menos 8 caracteres, 1 letra e 1 número.'
      );
      return;
    }
    if (!passwordsMatch) {
      setPasswordFormError(
        'A confirmação de senha não coincide com a nova senha digitada.'
      );
      return;
    }
    if (!supabase) return;

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordFormError(mapAuthErrorMessage(error.message));
        return;
      }
      window.localStorage.setItem(ACCESS_MODE_KEY, 'cloud');
      setNewPassword('');
      setConfirmPassword('');
      setRedirectCountdown(3);
      setStatus('password-updated');
    } catch {
      setPasswordFormError(
        'Erro de rede ao salvar a nova senha. Tente novamente.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <main
      style={getThemeStyle(theme)}
      data-theme={theme}
      className="min-h-screen bg-black text-white flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md border border-zinc-800 bg-zinc-950 rounded-xl p-6 sm:p-8 space-y-6 shadow-2xl">
        {/* Cabeçalho FitHub Mono */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-white text-black flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <span className="font-mono text-sm font-bold tracking-wider uppercase block">
                FITHUB MONO
              </span>
              <span className="font-mono text-[10px] text-zinc-500 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-zinc-400" />
                Autenticação &amp; Cloud Sync
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-zinc-800 bg-black text-zinc-400">
              AUTH // RLS
            </span>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Alternar para modo claro'
                  : 'Alternar para modo escuro'
              }
              title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
              className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
            >
              {theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* ESTADO 1: Verificando token */}
        {status === 'verifying' && (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl border border-zinc-800 bg-black mx-auto flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            </div>
            <div className="space-y-1.5">
              <span className="font-mono text-[11px] uppercase tracking-widest text-zinc-400 block">
                Validando Credencial Criptográfica
              </span>
              <h1 className="text-base sm:text-lg font-bold text-white">
                Confirmando seu acesso seguro...
              </h1>
              <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                Aguarde um instante enquanto sincronizamos seu identificador com
                o isolamento Row Level Security.
              </p>
            </div>
          </div>
        )}

        {/* ESTADO 2: Conta / E-mail Confirmado com Sucesso */}
        {status === 'verified' && (
          <div className="space-y-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-black font-mono text-[10px] uppercase tracking-widest font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {verificationKind === 'email_change'
                  ? 'E-mail Atualizado'
                  : verificationKind === 'oauth'
                    ? 'Acesso Verificado'
                    : 'Conta Confirmada'}
              </div>

              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                {verificationKind === 'email_change'
                  ? 'Seu novo endereço de e-mail está ativo'
                  : 'E-mail confirmado com sucesso!'}
              </h1>

              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                Sua conta no <strong className="text-white">FitHub Mono</strong>{' '}
                já está liberada com sincronização em nuvem e proteção isolada
                de dados.
              </p>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-black p-3.5 space-y-2 font-mono text-xs">
              {confirmedEmail && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500 text-[11px]">CONTA</span>
                  <span className="text-white font-semibold truncate">
                    {confirmedEmail}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500 text-[11px]">SINCRONIZAÇÃO</span>
                <span className="inline-flex items-center gap-1 text-zinc-200 text-[11px]">
                  <Cloud className="w-3 h-3 text-white" />
                  CLOUD SYNC ATIVO
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => router.replace('/')}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-white text-black font-medium text-sm hover:bg-zinc-200 transition-colors"
              >
                Entrar no Meu Treino Agora
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center font-mono text-[11px] text-zinc-500">
                Redirecionando automaticamente em {redirectCountdown}s...
              </p>
            </div>
          </div>
        )}

        {/* ESTADO 3: Redefinição de Senha (Recovery) */}
        {status === 'recovery' && (
          <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-700 bg-black font-mono text-[10px] uppercase tracking-widest text-white">
                <KeyRound className="w-3.5 h-3.5" />
                Redefinição de Senha Verificada
              </div>

              <h1 className="text-lg font-bold tracking-tight text-white">
                Defina sua nova senha segura
              </h1>
              {confirmedEmail && (
                <p className="font-mono text-[11px] text-zinc-400">
                  Conta: <span className="text-white">{confirmedEmail}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Nova Senha
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres, letra e número"
                  className="w-full bg-black border border-zinc-800 rounded-lg pl-3 pr-9 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                Confirmar Nova Senha
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white transition-colors"
              />
            </div>

            <div className="rounded-lg border border-zinc-800 bg-black p-3 space-y-1 font-mono text-[11px]">
              <div
                className={`flex items-center gap-1.5 ${
                  passwordCheck.hasMinLength ? 'text-white' : 'text-zinc-500'
                }`}
              >
                <Check className="w-3 h-3" />
                Mínimo de 8 caracteres
              </div>
              <div
                className={`flex items-center gap-1.5 ${
                  passwordCheck.hasLetter ? 'text-white' : 'text-zinc-500'
                }`}
              >
                <Check className="w-3 h-3" />
                Pelo menos 1 letra
              </div>
              <div
                className={`flex items-center gap-1.5 ${
                  passwordCheck.hasNumber ? 'text-white' : 'text-zinc-500'
                }`}
              >
                <Check className="w-3 h-3" />
                Pelo menos 1 número
              </div>
              <div
                className={`flex items-center gap-1.5 ${
                  passwordsMatch ? 'text-white' : 'text-zinc-500'
                }`}
              >
                <Check className="w-3 h-3" />
                Confirmação idêntica
              </div>
            </div>

            {passwordFormError && (
              <p className="text-xs text-zinc-200 border border-zinc-700 bg-zinc-900 rounded-lg px-3 py-2">
                {passwordFormError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full py-2.5 px-4 rounded-lg bg-white text-black font-medium text-sm hover:bg-zinc-200 transition-colors disabled:opacity-50"
            >
              {savingPassword
                ? 'Salvando nova senha...'
                : 'Atualizar Senha e Entrar'}
            </button>
          </form>
        )}

        {/* ESTADO 4: Senha redefinida com sucesso */}
        {status === 'password-updated' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-black font-mono text-[10px] uppercase tracking-widest font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Senha Atualizada
              </div>
              <h1 className="text-lg font-bold text-white">
                Sua nova senha já está ativa!
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400">
                Redirecionando você para o painel de treinos em{' '}
                {redirectCountdown}s...
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.replace('/')}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-white text-black font-medium text-sm hover:bg-zinc-200 transition-colors"
            >
              Ir para o Treino Diário
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ESTADO 5: Acesso direto sem token */}
        {status === 'idle' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-800 bg-black font-mono text-[10px] uppercase tracking-widest text-zinc-300">
                <MailCheck className="w-3.5 h-3.5 text-white" />
                Verificação por E-mail
              </div>
              <h1 className="text-lg font-bold text-white">
                Confirme pelo link enviado ao seu e-mail
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                Abra a mensagem enviada pelo{' '}
                <strong className="text-white">FitHub Mono</strong> na sua caixa
                de entrada (ou pasta Spam) e clique no botão de confirmação para
                ativar o Cloud Sync.
              </p>
            </div>

            <Link
              href="/"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-white text-black font-medium text-xs sm:text-sm hover:bg-zinc-200 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Ir para Login / Criar Conta
            </Link>
          </div>
        )}

        {/* ESTADO 6: Erro / Link Expirado ou Já Utilizado */}
        {status === 'error' && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-700 bg-black font-mono text-[10px] uppercase tracking-widest text-zinc-300">
                <ShieldAlert className="w-3.5 h-3.5 text-white" />
                Link Inválido ou Expirado
              </div>

              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                Não foi possível validar este link
              </h1>

              <p className="text-xs sm:text-sm text-zinc-300 border border-zinc-800 bg-black rounded-lg p-3.5 leading-relaxed">
                {errorMessage ??
                  'Este link de confirmação expirou ou já foi utilizado anteriormente.'}
              </p>

              <p className="text-xs text-zinc-500 leading-relaxed">
                Se você já clicou neste link antes, sua conta provavelmente{' '}
                <strong className="text-zinc-300">já está confirmada</strong> —
                basta entrar normalmente com seu e-mail e senha.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Link
                href="/"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-white text-black font-medium text-xs sm:text-sm hover:bg-zinc-200 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Fazer Login ou Solicitar Novo Link
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
