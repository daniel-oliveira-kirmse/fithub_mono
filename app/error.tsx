'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Dumbbell,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import {
  type ThemeMode,
  applyDocumentTheme,
  getThemeStyle,
  readStoredTheme,
} from '@/lib/theme';

export default function ErrorBoundaryPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [theme, setTheme] = useState<ThemeMode>('dark');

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

  return (
    <main
      style={getThemeStyle(theme)}
      data-theme={theme}
      className="min-h-screen bg-black text-white flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg border border-zinc-800 bg-zinc-950 rounded-xl p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-white text-black flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <span className="font-mono text-sm font-bold tracking-wider uppercase block">
                FITHUB MONO
              </span>
              <span className="font-mono text-[10px] text-zinc-500 block">
                Proteção de Estado &amp; Recuperação
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-zinc-800 bg-black text-zinc-300">
              ERRO DE EXECUÇÃO
            </span>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Alternar para modo claro'
                  : 'Alternar para modo escuro'
              }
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

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-zinc-800 bg-black font-mono text-[11px] uppercase tracking-widest text-zinc-300">
            <AlertTriangle className="w-3.5 h-3.5 text-white" />
            Interrupção Temporária na Interface
          </div>

          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
            Não foi possível renderizar esta ação agora
          </h1>

          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            Seus treinos semanais, cargas e registros salvos localmente ou na
            nuvem permanecem protegidos. Clique em{' '}
            <strong className="text-white">Recarregar Tela</strong> para
            continuar de onde parou.
          </p>
        </div>

        {error?.digest && (
          <div className="rounded-lg border border-zinc-800 bg-black px-3.5 py-2.5 font-mono text-[11px] text-zinc-500 flex items-center justify-between">
            <span>CÓDIGO DE DIAGNÓSTICO</span>
            <span className="text-zinc-300">{error.digest}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-white text-black font-medium text-xs sm:text-sm hover:bg-zinc-200 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Recarregar Tela
          </button>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-zinc-800 bg-black text-zinc-300 font-mono text-xs hover:border-white hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao Início
          </Link>
        </div>
      </div>
    </main>
  );
}
