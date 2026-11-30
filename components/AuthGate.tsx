'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CloudOff,
  Database,
  Dumbbell,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {
  mapAuthErrorMessage,
  validateStrongPassword,
} from '@/lib/security';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type AuthViewMode = 'login' | 'signup' | 'forgot' | 'update-password';

interface AuthGateProps {
  theme: 'dark' | 'light';
  rootThemeStyle: React.CSSProperties;
  isPasswordRecovery: boolean;
  onToggleTheme: () => void;
  onEnterCloudMode: () => void;
  onEnterLocalMode: () => void;
  onPasswordRecoveryDone: () => void;
}

export default function AuthGate({
  theme,
  rootThemeStyle,
  isPasswordRecovery,
  onToggleTheme,
  onEnterCloudMode,
  onEnterLocalMode,
  onPasswordRecoveryDone,
}: AuthGateProps) {
  const [viewMode, setViewMode] = useState<AuthViewMode>(
    isPasswordRecovery ? 'update-password' : 'login'
  );
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [authLoading, setAuthLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState<string | null>(
    null
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const [failedCount, setFailedCount] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const effectiveMode: AuthViewMode = isPasswordRecovery
    ? 'update-password'
    : viewMode;

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const id = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownSeconds]);

  const passwordCheck = validateStrongPassword(passwordInput);
  const passwordsMatch =
    passwordInput.length > 0 && passwordInput === confirmPasswordInput;

  const switchMode = (next: AuthViewMode) => {
    setViewMode(next);
    setAuthError(null);
    setAuthSuccess(null);
  };

  const registerFailure = (rawMessage: string) => {
    setAuthError(mapAuthErrorMessage(rawMessage));
    const nextFails = failedCount + 1;
    setFailedCount(nextFails);
    if (nextFails >= 3) {
      setCooldownSeconds(Math.min(30, (nextFails - 2) * 10));
    }
  };

  const handleGoogleLogin = async () => {
    if (!supabase || !isSupabaseConfigured || cooldownSeconds > 0) return;
    setOauthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/confirm`,
        },
      });
      if (error) {
        registerFailure(error.message);
        setOauthLoading(false);
      }
    } catch {
      registerFailure('network error');
      setOauthLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const targetEmail = (pendingConfirmEmail ?? emailInput).trim();
    if (
      !supabase ||
      !isSupabaseConfigured ||
      !targetEmail ||
      cooldownSeconds > 0
    ) {
      return;
    }
    setResendingEmail(true);
    setAuthError(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/confirm`,
        },
      });
      if (error) {
        registerFailure(error.message);
      } else {
        setCooldownSeconds(30);
        setAuthSuccess(
          `Novo link de confirmação enviado para ${targetEmail}. Verifique sua caixa de entrada e Spam.`
        );
      }
    } catch {
      registerFailure('network error');
    } finally {
      setResendingEmail(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !isSupabaseConfigured) {
      setAuthError(
        'Supabase não configurado no .env.local. Utilize o Modo Offline.'
      );
      return;
    }
    if (cooldownSeconds > 0) return;

    setAuthError(null);
    setAuthSuccess(null);

    if (effectiveMode === 'signup' || effectiveMode === 'update-password') {
      if (!passwordCheck.valid) {
        setAuthError(
          passwordCheck.error ??
            'A senha deve ter ao menos 8 caracteres, 1 letra e 1 número.'
        );
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError('A confirmação de senha não coincide com a senha digitada.');
        return;
      }
    }

    setAuthLoading(true);
    try {
      if (effectiveMode === 'login') {
        const cleanEmail = emailInput.trim();
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: passwordInput,
        });
        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setPendingConfirmEmail(cleanEmail);
          }
          registerFailure(error.message);
        } else {
          setFailedCount(0);
          setPendingConfirmEmail(null);
          onEnterCloudMode();
        }
        return;
      }

      if (effectiveMode === 'signup') {
        const cleanEmail = emailInput.trim();
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: passwordInput,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/confirm`,
          },
        });
        if (error) {
          registerFailure(error.message);
        } else if (data.session?.user) {
          setFailedCount(0);
          setPendingConfirmEmail(null);
          onEnterCloudMode();
        } else {
          setFailedCount(0);
          setPendingConfirmEmail(cleanEmail);
          setPasswordInput('');
          setConfirmPasswordInput('');
          setViewMode('login');
          setAuthSuccess(
            'Conta criada com segurança! Enviamos um link de confirmação ao seu e-mail para ativar o acesso.'
          );
        }
        return;
      }

      if (effectiveMode === 'forgot') {
        const cleanEmail = emailInput.trim();
        if (!cleanEmail) {
          setAuthError('Informe o e-mail cadastrado para recuperar a senha.');
          return;
        }
        const { error } = await supabase.auth.resetPasswordForEmail(
          cleanEmail,
          {
            redirectTo: `${window.location.origin}/auth/confirm?mode=recovery`,
          }
        );
        if (error) {
          registerFailure(error.message);
        } else {
          setCooldownSeconds(30);
          setAuthSuccess(
            'Se o e-mail estiver cadastrado, enviamos um link seguro para redefinição de senha.'
          );
        }
        return;
      }

      if (effectiveMode === 'update-password') {
        const { error } = await supabase.auth.updateUser({
          password: passwordInput,
        });
        if (error) {
          registerFailure(error.message);
        } else {
          setPasswordInput('');
          setConfirmPasswordInput('');
          onPasswordRecoveryDone();
        }
      }
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <main
      style={rootThemeStyle}
      data-theme={theme}
      className="min-h-screen bg-black text-white flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md border border-zinc-800 bg-zinc-950 rounded-xl p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="border-b border-zinc-800 pb-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-white text-black flex items-center justify-center">
                <Dumbbell className="w-4 h-4" />
              </div>
              <div>
                <span className="font-mono text-sm font-bold tracking-wider uppercase block">
                  FITHUB MONO
                </span>
                <span className="font-mono text-[10px] text-zinc-500 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-zinc-400" />
                  Acesso Protegido &amp; Isolado
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-zinc-800 text-zinc-400">
                v3.0 PWA
              </span>
              <button
                type="button"
                onClick={onToggleTheme}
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
        </div>

        {!isSupabaseConfigured && (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-400">
            <CloudOff className="w-4 h-4 text-zinc-400 shrink-0" />
            <span>
              Variáveis do Supabase ausentes neste ambiente. O app opera com
              isolamento local via Modo Offline.
            </span>
          </div>
        )}

        {isSupabaseConfigured && (
          <div className="space-y-4">
            {/* Seletor Entrar / Criar Conta */}
            {(effectiveMode === 'login' || effectiveMode === 'signup') && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-zinc-800 bg-black">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    effectiveMode === 'login'
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    effectiveMode === 'signup'
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Criar Conta
                </button>
              </div>
            )}

            {/* Cabeçalho de Recuperação ou Redefinição de Senha */}
            {effectiveMode === 'forgot' && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-400 hover:text-white mb-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Voltar ao Login
                </button>
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-white" />
                  <h2 className="text-sm font-semibold text-white">
                    Recuperar Senha por E-mail
                  </h2>
                </div>
                <p className="text-xs text-zinc-400">
                  Enviaremos um link seguro para redefinir sua senha de acesso.
                </p>
              </div>
            )}

            {effectiveMode === 'update-password' && (
              <div className="space-y-1 border border-zinc-800 bg-black rounded-lg p-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-white" />
                  <h2 className="text-sm font-semibold text-white">
                    Definir Nova Senha Segura
                  </h2>
                </div>
                <p className="text-xs text-zinc-400">
                  Crie uma nova senha forte para proteger sua conta FitHub Mono.
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {effectiveMode !== 'update-password' && (
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1.5"
                  >
                    E-mail
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    maxLength={160}
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="atleta@exemplo.com"
                    className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                  />
                </div>
              )}

              {effectiveMode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-mono uppercase tracking-wider text-zinc-400"
                    >
                      {effectiveMode === 'update-password'
                        ? 'Nova Senha'
                        : 'Senha'}
                    </label>
                    {effectiveMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="font-mono text-[11px] text-zinc-400 hover:text-white underline underline-offset-2"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={effectiveMode === 'login' ? 6 : 8}
                      maxLength={128}
                      autoComplete={
                        effectiveMode === 'login'
                          ? 'current-password'
                          : 'new-password'
                      }
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-black border border-zinc-800 rounded-lg pl-3 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Ocultar senha' : 'Mostrar senha'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {(effectiveMode === 'signup' ||
                effectiveMode === 'update-password') && (
                <>
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1.5"
                    >
                      Confirmar Senha
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="Repita a senha"
                      className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                    />
                  </div>

                  {/* Checklist monocromático de senha forte */}
                  <div className="border border-zinc-800 bg-black rounded-lg p-3 space-y-1.5 font-mono text-[11px]">
                    <div className="text-zinc-400 uppercase text-[10px] tracking-wider">
                      Requisitos de Segurança:
                    </div>
                    <div
                      className={`flex items-center gap-1.5 ${
                        passwordCheck.hasMinLength
                          ? 'text-white'
                          : 'text-zinc-500'
                      }`}
                    >
                      <Check className="w-3 h-3 shrink-0" />
                      <span>Mínimo de 8 caracteres</span>
                    </div>
                    <div
                      className={`flex items-center gap-1.5 ${
                        passwordCheck.hasLetter ? 'text-white' : 'text-zinc-500'
                      }`}
                    >
                      <Check className="w-3 h-3 shrink-0" />
                      <span>Pelo menos 1 letra</span>
                    </div>
                    <div
                      className={`flex items-center gap-1.5 ${
                        passwordCheck.hasNumber ? 'text-white' : 'text-zinc-500'
                      }`}
                    >
                      <Check className="w-3 h-3 shrink-0" />
                      <span>Pelo menos 1 número</span>
                    </div>
                    <div
                      className={`flex items-center gap-1.5 ${
                        passwordsMatch ? 'text-white' : 'text-zinc-500'
                      }`}
                    >
                      <Check className="w-3 h-3 shrink-0" />
                      <span>Confirmação idêntica</span>
                    </div>
                  </div>
                </>
              )}

              {authError && (
                <p className="text-xs font-mono text-zinc-200 border border-zinc-700 bg-zinc-900 rounded-lg px-3 py-2">
                  {authError}
                </p>
              )}

              {authSuccess && (
                <p className="text-xs font-mono text-white border border-zinc-600 bg-zinc-900 rounded-lg px-3 py-2">
                  {authSuccess}
                </p>
              )}

              {pendingConfirmEmail && effectiveMode === 'login' && (
                <button
                  type="button"
                  disabled={resendingEmail || cooldownSeconds > 0}
                  onClick={() => void handleResendConfirmation()}
                  className="w-full py-2 px-3 rounded-lg border border-zinc-700 bg-black font-mono text-[11px] text-zinc-200 hover:border-white hover:text-white transition-colors disabled:opacity-50"
                >
                  {resendingEmail
                    ? 'Reenviando link...'
                    : cooldownSeconds > 0
                      ? `Reenviar disponível em ${cooldownSeconds}s`
                      : `Reenviar link de confirmação para ${pendingConfirmEmail}`}
                </button>
              )}

              <button
                type="submit"
                disabled={authLoading || oauthLoading || cooldownSeconds > 0}
                className="w-full bg-white text-black font-medium text-sm py-2.5 rounded-lg hover:bg-zinc-200 transition-colors disabled:opacity-50"
              >
                {cooldownSeconds > 0
                  ? `Aguarde ${cooldownSeconds}s...`
                  : authLoading
                    ? 'Processando...'
                    : effectiveMode === 'signup'
                      ? 'Criar Conta Segura'
                      : effectiveMode === 'forgot'
                        ? 'Enviar Link de Recuperação'
                        : effectiveMode === 'update-password'
                          ? 'Salvar Nova Senha e Entrar'
                          : 'Entrar'}
              </button>
            </form>

            {(effectiveMode === 'login' || effectiveMode === 'signup') && (
              <>
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-zinc-800" />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    ou
                  </span>
                  <div className="h-px flex-1 bg-zinc-800" />
                </div>

                <button
                  type="button"
                  disabled={authLoading || oauthLoading || cooldownSeconds > 0}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 rounded-lg border border-zinc-700 bg-black text-white text-sm font-medium hover:border-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2.5"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="w-4 h-4 fill-current"
                  >
                    <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
                  </svg>
                  <span>
                    {oauthLoading
                      ? 'Redirecionando ao Google...'
                      : 'Continuar com Google'}
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {effectiveMode !== 'update-password' && (
          <div className="pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={onEnterLocalMode}
              className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                isSupabaseConfigured
                  ? 'bg-zinc-900 text-white border border-zinc-800 hover:border-zinc-600'
                  : 'bg-white text-black hover:bg-zinc-200'
              }`}
            >
              <Database className="w-4 h-4" />
              Modo Offline
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
