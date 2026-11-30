'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Compass,
  Dumbbell,
  Moon,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import {
  type ThemeMode,
  applyDocumentTheme,
  getThemeStyle,
  readStoredTheme,
} from '@/lib/theme';

export default function NotFoundPage() {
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
        {/* Top Bar */}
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
                <ShieldAlert className="w-3 h-3 text-zinc-400" />
                Navegação &amp; Roteamento Seguro
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest px-2 py-1 rounded border border-zinc-800 bg-black text-zinc-300">
              HTTP 404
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

        {/* Display Principal 404 Monocromático */}
        <div className="space-y-3 py-2">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-zinc-800 bg-black font-mono text-[11px] uppercase tracking-widest text-zinc-400">
            <Compass className="w-3.5 h-3.5 text-white" />
            404 // Rota Não Encontrada
          </div>

          <div className="font-mono text-5xl sm:text-6xl font-bold tracking-tighter text-white leading-none pt-1">
            404
          </div>

          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
            Esta página não existe ou foi movida
          </h1>

          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            O endereço acessado não corresponde a nenhuma tela ativa do{' '}
            <strong className="text-white">FitHub Mono</strong>. Se você veio de
            um link de confirmação ou compartilhamento, retorne ao painel
            principal para sincronizar sua sessão com segurança.
          </p>
        </div>

        {/* Diagnóstico Rápido */}
        <div className="rounded-lg border border-zinc-800 bg-black p-3.5 space-y-1.5 font-mono text-[11px] text-zinc-400">
          <div className="flex items-center justify-between">
            <span>STATUS DO SISTEMA</span>
            <span className="text-white font-semibold">OPERACIONAL</span>
          </div>
          <div className="flex items-center justify-between">
            <span>DADOS LOCAIS &amp; CLOUD</span>
            <span className="text-zinc-300">INTACTOS / PROTEGIDOS</span>
          </div>
        </div>

        {/* Ações */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-white text-black font-medium text-xs sm:text-sm hover:bg-zinc-200 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao Meu Treino
          </Link>

          <Link
            href="/auth/confirm"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-zinc-800 bg-black text-zinc-300 font-mono text-xs hover:border-white hover:text-white transition-colors"
          >
            Verificar Sessão Cloud
          </Link>
        </div>
      </div>
    </main>
  );
}
