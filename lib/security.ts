export const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_IMPORT_TEXT_CHARS = 500_000;
export const MAX_IMPORT_EXERCISES = 500;
export const MAX_NOTES_LENGTH = 1000;
export const MAX_NAME_LENGTH = 120;
export const MAX_TITLE_LENGTH = 80;
export const MAX_SUBTITLE_LENGTH = 160;
export const MAX_WEIGHT_KG = 2000;
export const MAX_REPS = 1000;
export const MAX_SETS = 100;
export const MAX_TONNAGE_KG = 20_000_000;
export const MIN_BODY_WEIGHT_KG = 20;
export const MAX_BODY_WEIGHT_KG = 400;

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isDangerousObjectKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

export function stripControlChars(value: string): string {
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

export function sanitizeTextField(
  value: unknown,
  maxLength: number,
  fallback = ''
): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = stripControlChars(value).trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLength);
}

export function stripFormulaPrefix(value: string): string {
  return value.replace(/^[=+\-@]+/, '').trim();
}

export function escapeCsvCellSafe(value: string): string {
  const clean = stripControlChars(value);
  const trimmed = clean.trim();
  const isFormulaRisk =
    /^[=+\-@\t\r]/.test(trimmed) &&
    !/^[+-]?\d+(?:[.,]\d+)?$/.test(trimmed);

  const safeValue = isFormulaRisk ? `'${clean}` : clean;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

export function generateSecureCustomExerciseId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `custom-${crypto.randomUUID()}`;
  }
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(
      ''
    );
    return `custom-${hex}`;
  }
  return `custom-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 12)}`;
}

export function validateStrongPassword(password: string): {
  valid: boolean;
  hasMinLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  error?: string;
} {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[A-Za-zÀ-ÿ]/.test(password);
  const hasNumber = /\d/.test(password);
  const valid = hasMinLength && hasLetter && hasNumber;

  if (!valid) {
    return {
      valid: false,
      hasMinLength,
      hasLetter,
      hasNumber,
      error:
        'A senha deve ter no mínimo 8 caracteres, incluindo pelo menos 1 letra e 1 número.',
    };
  }

  return { valid: true, hasMinLength, hasLetter, hasNumber };
}

export function mapAuthErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes('invalid login credentials') ||
    lower.includes('invalid credentials')
  ) {
    return 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada.';
  }
  if (
    lower.includes('otp_expired') ||
    lower.includes('expired') ||
    lower.includes('invalid or has expired') ||
    lower.includes('token has expired')
  ) {
    return 'Este link de confirmação expirou ou já foi utilizado. Faça login caso já tenha confirmado sua conta ou solicite um novo link.';
  }
  if (
    lower.includes('flow_state_not_found') ||
    lower.includes('code verifier') ||
    lower.includes('both auth code and code verifier')
  ) {
    return 'A sessão de verificação expirou ou o link foi aberto em outro navegador. Faça login diretamente com seu e-mail e senha.';
  }
  if (lower.includes('access_denied')) {
    return 'Acesso negado ou link de verificação inválido. Solicite um novo envio na tela de acesso.';
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered')
  ) {
    return 'Este e-mail já possui cadastro. Use a aba "Entrar" ou recupere sua senha.';
  }
  if (
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('for security purposes')
  ) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.';
  }
  if (lower.includes('provider is not enabled')) {
    return 'O login com Google ainda não está habilitado no painel do Supabase.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Sem conexão com o servidor de autenticação. Verifique sua internet ou use o Modo Offline.';
  }
  return sanitizeTextField(
    rawMessage,
    200,
    'Não foi possível concluir a autenticação.'
  );
}

export function getScopedStorageKey(baseKey: string, scope: string): string {
  return `${baseKey}:${scope}`;
}
