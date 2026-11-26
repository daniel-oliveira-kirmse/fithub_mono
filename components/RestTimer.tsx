'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Smartphone,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface RestTimerProps {
  open: boolean;
  running: boolean;
  seconds: number;
  initialSeconds: number;
  endTimeMs: number | null;
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  onClose: () => void;
  onStartPreset: (seconds: number) => void;
  onAddSeconds: (delta: number) => void;
  onTogglePause: () => void;
  onReset: () => void;
  onSyncRemaining: (remainingSeconds: number, finished: boolean) => void;
  onToggleWakeLock: () => void;
}

function formatTimerSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playGymFinishChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [
      { freq: 880, start: 0, dur: 0.12 },
      { freq: 880, start: 0.17, dur: 0.12 },
      { freq: 1174.66, start: 0.34, dur: 0.28 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, ctx.currentTime + n.start);

      gain.gain.setValueAtTime(0.0001, ctx.currentTime + n.start);
      gain.gain.exponentialRampToValueAtTime(
        0.18,
        ctx.currentTime + n.start + 0.02
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        ctx.currentTime + n.start + n.dur
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + n.start);
      osc.stop(ctx.currentTime + n.start + n.dur + 0.02);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignora caso o navegador bloqueie áudio sem interação prévia
  }
}

export default function RestTimer({
  open,
  running,
  seconds,
  initialSeconds,
  endTimeMs,
  wakeLockActive,
  wakeLockSupported,
  onClose,
  onStartPreset,
  onAddSeconds,
  onTogglePause,
  onReset,
  onSyncRemaining,
  onToggleWakeLock,
}: RestTimerProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [justFinished, setJustFinished] = useState(false);
  const alertedEndRef = useRef<number | null>(null);

  const triggerCompletionAlert = useCallback(
    (targetEndMs: number) => {
      if (alertedEndRef.current === targetEndMs) return;
      alertedEndRef.current = targetEndMs;
      setJustFinished(true);
      if (soundEnabled) {
        playGymFinishChime();
      }
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([200, 100, 200, 100, 350]);
        } catch {
          // Ignora em dispositivos sem motor háptico
        }
      }
      window.setTimeout(() => {
        setJustFinished(false);
      }, 4000);
    },
    [soundEnabled]
  );

  // Relógio exato baseado em Date.now() + ressincronização imediata ao voltar do segundo plano
  useEffect(() => {
    if (!running || endTimeMs === null) return;

    const tick = () => {
      const diffMs = endTimeMs - Date.now();
      if (diffMs <= 0) {
        onSyncRemaining(0, true);
        triggerCompletionAlert(endTimeMs);
        return;
      }
      const nextSec = Math.ceil(diffMs / 1000);
      onSyncRemaining(nextSec, false);
    };

    const intervalId = window.setInterval(tick, 250);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [running, endTimeMs, onSyncRemaining, triggerCompletionAlert]);

  if (!open) return null;

  const progressPct =
    initialSeconds > 0
      ? Math.min(100, Math.max(0, (seconds / initialSeconds) * 100))
      : 0;

  return (
    <aside className="fixed bottom-4 right-4 z-50 w-80 border border-zinc-700 bg-zinc-950 rounded-xl p-4 shadow-2xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Timer className="w-4 h-4 text-white" />
          <span className="font-mono text-xs uppercase tracking-wider text-zinc-300 font-semibold">
            Descanso Exato
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            title={
              soundEnabled
                ? 'Alerta sonoro ativado (clique para silenciar)'
                : 'Alerta sonoro silenciado'
            }
            aria-label={soundEnabled ? 'Silenciar alerta' : 'Ativar alerta'}
            className="p-1.5 rounded-md border border-zinc-800 bg-black text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-white" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>

          {wakeLockSupported && (
            <button
              type="button"
              onClick={onToggleWakeLock}
              title={
                wakeLockActive
                  ? 'Tela acesa ativa (clique para desativar)'
                  : 'Manter tela do celular acesa durante o treino'
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border font-mono text-[10px] transition-colors ${
                wakeLockActive
                  ? 'bg-white text-black border-white font-bold'
                  : 'bg-black text-zinc-400 border-zinc-800 hover:border-zinc-600 hover:text-white'
              }`}
            >
              <Smartphone className="w-3 h-3" />
              <span>{wakeLockActive ? 'Tela ON' : 'Tela'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar cronômetro"
            className="p-1 text-zinc-500 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-2 py-1">
        <div className="font-mono text-4xl font-bold tracking-tight text-center text-white">
          {formatTimerSeconds(seconds)}
        </div>

        {/* Barra monocromática de progresso */}
        <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden border border-zinc-800">
          <div
            className="h-full bg-white transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {justFinished && seconds === 0 && (
          <div className="flex items-center justify-center gap-1.5 rounded-md border border-white bg-white text-black px-2.5 py-1 font-mono text-[11px] font-bold">
            <BellRing className="w-3.5 h-3.5" />
            <span>DESCANSO CONCLUÍDO — PRÓXIMA SÉRIE!</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {[60, 90, 120, 180].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onStartPreset(preset)}
            className="py-1.5 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-[11px] text-white hover:border-white transition-colors"
          >
            {preset}s
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={onTogglePause}
          className="py-2 rounded-md bg-white text-black font-medium text-xs hover:bg-zinc-200 inline-flex items-center justify-center gap-1.5"
        >
          {running ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              Pausar
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Iniciar
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onAddSeconds(30)}
          className="py-2 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-xs text-white hover:border-white inline-flex items-center justify-center gap-1"
        >
          <Plus className="w-3 h-3" />
          30s
        </button>

        <button
          type="button"
          onClick={onReset}
          className="py-2 rounded-md border border-zinc-800 bg-zinc-900 text-zinc-300 font-medium text-xs hover:text-white inline-flex items-center justify-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Zerar
        </button>
      </div>
    </aside>
  );
}
