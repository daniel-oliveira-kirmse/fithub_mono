'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Contrast,
  ExternalLink,
  Film,
  Link2,
  PlayCircle,
  Sparkles,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  parseCustomVideoUrl,
  resolveExerciseMediaGuide,
} from '@/lib/exercise-videos';
import { formatKg } from '@/lib/workout-data';

export interface ExerciseVideoModalContext {
  catalogId?: string;
  name: string;
  muscleGroup: string;
  equipment?: string;
  // Dados ao vivo do "exercício do momento" quando aberto pelo Treino Diário
  validLabel?: string;
  workKg?: number;
  warmupKg?: number | null;
  prepKg?: number | null;
  restSeconds?: number;
}

interface ExerciseVideoModalProps {
  exercise: ExerciseVideoModalContext;
  customVideoUrls: Record<string, string>;
  onSaveCustomVideoUrl: (lookupKey: string, url: string | null) => void;
  onStartRestTimer?: (seconds: number) => void;
  onClose: () => void;
}

type MediaSourceTab = 'custom' | 'hd' | 'animation';

export default function ExerciseVideoModal({
  exercise,
  customVideoUrls,
  onSaveCustomVideoUrl,
  onStartRestTimer,
  onClose,
}: ExerciseVideoModalProps) {
  const guide = useMemo(
    () =>
      resolveExerciseMediaGuide({
        catalogId: exercise.catalogId,
        name: exercise.name,
        muscleGroup: exercise.muscleGroup,
      }),
    [exercise.catalogId, exercise.name, exercise.muscleGroup]
  );

  const savedUrl = customVideoUrls[guide.lookupKey] ?? '';
  const parsedCustom = useMemo(
    () => parseCustomVideoUrl(savedUrl),
    [savedUrl]
  );

  const defaultTab: MediaSourceTab = parsedCustom
    ? 'custom'
    : guide.hdVideoUrl
      ? 'hd'
      : 'animation';

  const [selectedTab, setSelectedTab] = useState<MediaSourceTab>(defaultTab);
  const [monoFilter, setMonoFilter] = useState<boolean>(true);
  const [mediaLoadError, setMediaLoadError] = useState<boolean>(false);

  const [showCustomForm, setShowCustomForm] = useState<boolean>(false);
  const [urlDraft, setUrlDraft] = useState<string>(savedUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);

  // Fecha com tecla ESC
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const effectiveTab: MediaSourceTab =
    selectedTab === 'custom' && !parsedCustom
      ? guide.hdVideoUrl
        ? 'hd'
        : 'animation'
      : selectedTab === 'hd' && !guide.hdVideoUrl
        ? 'animation'
        : selectedTab;

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      onSaveCustomVideoUrl(guide.lookupKey, null);
      setSelectedTab(guide.hdVideoUrl ? 'hd' : 'animation');
      setShowCustomForm(false);
      return;
    }

    const parsed = parseCustomVideoUrl(trimmed);
    if (!parsed) {
      setUrlError(
        'Informe um link HTTPS válido (YouTube, YouTube Shorts, youtu.be ou arquivo .mp4/.webm).'
      );
      return;
    }

    onSaveCustomVideoUrl(guide.lookupKey, trimmed);
    setMediaLoadError(false);
    setSelectedTab('custom');
    setShowCustomForm(false);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2500);
  };

  const handleClearCustomUrl = () => {
    onSaveCustomVideoUrl(guide.lookupKey, null);
    setUrlDraft('');
    setUrlError(null);
    setMediaLoadError(false);
    setSelectedTab(guide.hdVideoUrl ? 'hd' : 'animation');
    setShowCustomForm(false);
  };

  const filterClasses = monoFilter ? 'grayscale contrast-125' : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Vídeo e execução de ${exercise.name}`}
      className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl border border-zinc-700 bg-zinc-950 rounded-xl p-4 sm:p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-white text-black font-bold">
                <Film className="w-3 h-3" />
                Execução &amp; Vídeo
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded border border-zinc-800 bg-black text-zinc-300">
                {exercise.muscleGroup}
              </span>
              {exercise.equipment && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded border border-zinc-800 bg-black text-zinc-400">
                  {exercise.equipment}
                </span>
              )}
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white mt-1.5 truncate">
              {exercise.name}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de vídeo do exercício"
            className="p-1.5 rounded-lg border border-zinc-800 bg-black text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Faixa de Prescrição ao Vivo ("Exercício do Momento" no Treino Diário) */}
        {exercise.validLabel && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-black px-3.5 py-2.5 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-zinc-400">
                Prescrição:{' '}
                <strong className="text-white">{exercise.validLabel}</strong>
              </span>
              {exercise.workKg !== undefined && (
                <span className="text-zinc-400">
                  Carga:{' '}
                  <strong className="text-white">
                    {formatKg(exercise.workKg)}
                  </strong>
                </span>
              )}
              {exercise.warmupKg !== undefined && exercise.warmupKg !== null && (
                <span className="text-zinc-500">
                  Aquec: {formatKg(exercise.warmupKg)}
                </span>
              )}
              {exercise.prepKg !== undefined && exercise.prepKg !== null && (
                <span className="text-zinc-500">
                  Prep: {formatKg(exercise.prepKg)}
                </span>
              )}
            </div>

            {onStartRestTimer && exercise.restSeconds !== undefined && (
              <button
                type="button"
                onClick={() => onStartRestTimer(exercise.restSeconds ?? 90)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-black text-[11px] font-bold hover:bg-zinc-200 transition-colors"
              >
                <Timer className="w-3 h-3" />
                Descanso ({exercise.restSeconds}s)
              </button>
            )}
          </div>
        )}

        {/* Controles de Fonte de Vídeo + Filtro Monocromático */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg border border-zinc-800 bg-black">
            {parsedCustom && (
              <button
                type="button"
                onClick={() => {
                  setMediaLoadError(false);
                  setSelectedTab('custom');
                }}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] transition-colors ${
                  effectiveTab === 'custom'
                    ? 'bg-white text-black font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Meu Vídeo
              </button>
            )}

            {guide.hdVideoUrl && (
              <button
                type="button"
                onClick={() => {
                  setMediaLoadError(false);
                  setSelectedTab('hd');
                }}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] transition-colors ${
                  effectiveTab === 'hd'
                    ? 'bg-white text-black font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Vídeo Real HD
              </button>
            )}

            {guide.animationUrl && (
              <button
                type="button"
                onClick={() => {
                  setMediaLoadError(false);
                  setSelectedTab('animation');
                }}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] transition-colors ${
                  effectiveTab === 'animation'
                    ? 'bg-white text-black font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Anatomia Animada
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMonoFilter((prev) => !prev)}
              title="Alternar entre estética monocromática e cores originais (destaque muscular)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-[11px] transition-colors ${
                monoFilter
                  ? 'border-zinc-700 bg-zinc-900 text-white'
                  : 'border-white bg-white text-black font-bold'
              }`}
            >
              <Contrast className="w-3.5 h-3.5" />
              {monoFilter ? 'Filtro Mono' : 'Cor Original'}
            </button>

            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-black font-mono text-[11px] text-zinc-300 hover:border-white hover:text-white transition-colors"
            >
              <Link2 className="w-3.5 h-3.5" />
              {parsedCustom ? 'Trocar Vídeo' : 'Vincular Vídeo'}
            </button>
          </div>
        </div>

        {/* Formulário inline para vincular vídeo personalizado (YouTube / Shorts / MP4) */}
        {showCustomForm && (
          <form
            onSubmit={handleSaveUrl}
            className="border border-zinc-700 bg-black rounded-xl p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-white font-semibold">
                Vincular Vídeo Personalizado (YouTube, Shorts ou .MP4)
              </span>
              {parsedCustom && (
                <button
                  type="button"
                  onClick={handleClearCustomUrl}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 hover:text-white"
                >
                  <Trash2 className="w-3 h-3" />
                  Remover link salvo
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... ou https://.../video.mp4"
                className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-white text-black font-medium text-xs hover:bg-zinc-200 shrink-0"
              >
                Salvar Vídeo
              </button>
            </div>

            {urlError && (
              <p className="font-mono text-[11px] text-zinc-300">{urlError}</p>
            )}
          </form>
        )}

        {savedFeedback && (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-xs text-white">
            <Check className="w-3.5 h-3.5" />
            <span>Vídeo personalizado salvo para {exercise.name}!</span>
          </div>
        )}

        {/* Área Principal do Player de Vídeo / Animação */}
        <div className="border border-zinc-800 bg-black rounded-xl overflow-hidden">
          {effectiveTab === 'custom' && parsedCustom ? (
            parsedCustom.kind === 'youtube' ? (
              <div className={`aspect-video w-full bg-black ${filterClasses}`}>
                <iframe
                  src={parsedCustom.embedUrl}
                  title={`Vídeo de ${exercise.name}`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : parsedCustom.kind === 'video' ? (
              <div className="aspect-video w-full bg-black flex items-center justify-center">
                <video
                  key={parsedCustom.srcUrl}
                  src={parsedCustom.srcUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  controls
                  onError={() => setMediaLoadError(true)}
                  className={`max-h-80 w-full object-contain ${filterClasses}`}
                />
              </div>
            ) : parsedCustom.kind === 'gif' ? (
              <div className="p-6 bg-white flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={parsedCustom.srcUrl}
                  alt={`Execução de ${exercise.name}`}
                  onError={() => setMediaLoadError(true)}
                  className={`max-h-64 object-contain ${filterClasses}`}
                />
              </div>
            ) : (
              <div className="p-8 text-center space-y-3">
                <PlayCircle className="w-8 h-8 text-white mx-auto" />
                <p className="text-xs text-zinc-300">
                  Link externo vinculado para este exercício:
                </p>
                <a
                  href={parsedCustom.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-black text-xs font-bold hover:bg-zinc-200"
                >
                  Abrir Vídeo Externo
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )
          ) : effectiveTab === 'hd' && guide.hdVideoUrl && !mediaLoadError ? (
            <div className="relative bg-black">
              <video
                key={guide.hdVideoUrl}
                src={guide.hdVideoUrl}
                autoPlay
                loop
                muted
                playsInline
                controls
                onError={() => {
                  if (guide.animationUrl) {
                    setSelectedTab('animation');
                  } else {
                    setMediaLoadError(true);
                  }
                }}
                className={`w-full aspect-video object-cover ${filterClasses}`}
              />
              <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-950 border-t border-zinc-800 font-mono text-[10px] text-zinc-400">
                <span>Loop 720p sem áudio (não pausa sua música)</span>
                <span>CC0 Public Domain</span>
              </div>
            </div>
          ) : guide.animationUrl && !mediaLoadError ? (
            <div>
              <div className="p-6 bg-white flex items-center justify-center min-h-56">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={guide.animationUrl}
                  src={guide.animationUrl}
                  alt={`Animação biomecânica de ${exercise.name}`}
                  onError={() => setMediaLoadError(true)}
                  className={`w-48 h-48 sm:w-56 sm:h-56 object-contain ${filterClasses}`}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-zinc-950 border-t border-zinc-800 font-mono text-[10px] text-zinc-400">
                <span>
                  {monoFilter
                    ? 'Dica: clique em "Filtro Mono" acima para destacar o músculo-alvo em cor'
                    : 'Músculo primário e sinergistas destacados'}
                </span>
                <a
                  href="https://gymvisual.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white underline underline-offset-2"
                >
                  © Gym visual — gymvisual.com
                </a>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center space-y-2.5">
              <AlertCircle className="w-6 h-6 text-zinc-400 mx-auto" />
              <p className="text-xs text-zinc-300 font-medium">
                Prévia de vídeo indisponível offline ou para exercício personalizado sem link vinculado.
              </p>
              <p className="text-[11px] text-zinc-500">
                Confira o guia técnico passo a passo abaixo ou clique em
                &ldquo;Vincular Vídeo&rdquo; para salvar um vídeo do YouTube.
              </p>
            </div>
          )}
        </div>

        {/* Guia Técnico Biomecânico em Português */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="border border-zinc-800 bg-black rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-white font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Posição &amp; Execução Correta</span>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              <strong className="text-white">Ajuste inicial:</strong>{' '}
              {guide.cues.setup}
            </p>
            <ul className="space-y-1.5 text-xs text-zinc-400">
              {guide.cues.execution.map((step, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="font-mono text-[10px] text-white mt-0.5">
                    {idx + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-zinc-800 bg-black rounded-xl p-3.5 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="font-mono text-[11px] uppercase tracking-wider text-white font-semibold">
                Respiração &amp; Erros a Evitar
              </div>
              <p className="text-xs text-zinc-300">
                <strong className="text-white">Respiração:</strong>{' '}
                {guide.cues.breathing}
              </p>
              <div className="space-y-1 pt-1">
                <span className="block font-mono text-[10px] uppercase text-zinc-500">
                  Evite na série:
                </span>
                {guide.cues.mistakes.map((err, idx) => (
                  <p key={idx} className="text-xs text-zinc-400">
                    • {err}
                  </p>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800 flex items-center justify-between gap-2">
              <a
                href={guide.youtubeSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-300 hover:text-white underline underline-offset-2"
              >
                <span>Buscar tutoriais no YouTube</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg bg-white text-black text-xs font-semibold hover:bg-zinc-200"
              >
                Voltar ao Treino
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
