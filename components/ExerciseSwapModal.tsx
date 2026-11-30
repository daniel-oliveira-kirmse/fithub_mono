'use client';

import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, PlayCircle, RotateCcw, Search, X } from 'lucide-react';
import {
  EQUIPMENT_TYPES,
  type ExerciseCatalogItem,
  normalizeSearchText,
} from '@/lib/exercise-catalog';
import { type ExerciseDefinition } from '@/lib/workout-data';

interface ExerciseSwapModalProps {
  originalExercise: ExerciseDefinition;
  currentActiveExercise: ExerciseDefinition;
  isCurrentlySwapped: boolean;
  catalog: ExerciseCatalogItem[];
  onSelectSubstitute: (item: ExerciseCatalogItem) => void;
  onRestoreOriginal: () => void;
  onPreviewExerciseVideo?: (item: {
    catalogId?: string;
    name: string;
    muscleGroup: string;
    equipment?: string;
  }) => void;
  onClose: () => void;
}

export default function ExerciseSwapModal({
  originalExercise,
  currentActiveExercise,
  isCurrentlySwapped,
  catalog,
  onSelectSubstitute,
  onRestoreOriginal,
  onPreviewExerciseVideo,
  onClose,
}: ExerciseSwapModalProps) {
  const [search, setSearch] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('ALL');
  const [onlySameMuscle, setOnlySameMuscle] = useState(true);

  const suggestions = useMemo(() => {
    const q = normalizeSearchText(search);
    const origNormName = normalizeSearchText(originalExercise.name);
    const currentNormName = normalizeSearchText(currentActiveExercise.name);

    return catalog
      .filter((item) => {
        const normItem = normalizeSearchText(item.name);
        if (normItem === origNormName || normItem === currentNormName) {
          return false;
        }
        if (
          onlySameMuscle &&
          normalizeSearchText(item.muscleGroup) !==
            normalizeSearchText(originalExercise.muscleGroup)
        ) {
          return false;
        }
        if (equipmentFilter !== 'ALL' && item.equipment !== equipmentFilter) {
          return false;
        }
        if (!q) return true;
        return normalizeSearchText(
          `${item.name} ${item.muscleGroup} ${item.equipment}`
        ).includes(q);
      })
      .sort((a, b) => {
        // Prioriza equipamentos diferentes do equipamento ocupado hoje
        const origEq = originalExercise.equipment ?? '';
        const aDiff = origEq && a.equipment !== origEq ? 0 : 1;
        const bDiff = origEq && b.equipment !== origEq ? 0 : 1;
        if (aDiff !== bDiff) return aDiff - bDiff;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
  }, [
    catalog,
    search,
    equipmentFilter,
    onlySameMuscle,
    originalExercise,
    currentActiveExercise,
  ]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Substituir Exercício Hoje"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl border border-zinc-700 bg-zinc-950 rounded-xl p-5 space-y-4 shadow-2xl max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-white" />
              <h3 className="text-sm font-bold uppercase font-mono tracking-wider text-white">
                Máquina Ocupada — Substituir Hoje
              </h3>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Troca válida <strong>apenas na sessão de hoje</strong> sem alterar
              seu Treino Semanal fixo. Original:{' '}
              <span className="text-white font-medium">
                {originalExercise.name}
              </span>{' '}
              ({originalExercise.muscleGroup}).
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar substituição"
            className="p-1 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isCurrentlySwapped && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-xs">
            <span className="font-mono text-zinc-300">
              Ativo hoje:{' '}
              <strong className="text-white">
                {currentActiveExercise.name}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                onRestoreOriginal();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white text-black font-mono text-[11px] font-bold hover:bg-zinc-200"
            >
              <RotateCcw className="w-3 h-3" />
              Voltar ao Original ({originalExercise.name})
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Buscar substituto de ${originalExercise.muscleGroup}...`}
              className="w-full bg-black border border-zinc-800 rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
            />
          </div>

          <select
            aria-label="Filtrar equipamento alternativo"
            value={equipmentFilter}
            onChange={(e) => setEquipmentFilter(e.target.value)}
            className="bg-black border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-white"
          >
            <option value="ALL">Qualquer Equipamento</option>
            {EQUIPMENT_TYPES.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between font-mono text-[11px] text-zinc-400">
          <span>{suggestions.length} opções equivalentes disponíveis</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-300">
            <input
              type="checkbox"
              checked={onlySameMuscle}
              onChange={(e) => setOnlySameMuscle(e.target.checked)}
              className="accent-white"
            />
            Somente {originalExercise.muscleGroup}
          </label>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-48">
          {suggestions.length === 0 ? (
            <div className="border border-dashed border-zinc-800 rounded-lg p-8 text-center text-xs text-zinc-400">
              Nenhum exercício encontrado com esses filtros. Desmarque o filtro
              de equipamento ou grupo muscular.
            </div>
          ) : (
            suggestions.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 border border-zinc-800 bg-black rounded-lg px-3 py-2.5 hover:border-zinc-600 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">
                    {item.name}
                  </div>
                  <div className="font-mono text-[10px] text-zinc-400 mt-0.5">
                    {item.muscleGroup} •{' '}
                    <span className="text-zinc-200">{item.equipment}</span>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1.5">
                  {onPreviewExerciseVideo && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewExerciseVideo({
                          catalogId: item.id,
                          name: item.name,
                          muscleGroup: item.muscleGroup,
                          equipment: item.equipment,
                        })
                      }
                      title={`Ver vídeo de execução de ${item.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300 font-mono text-[11px] hover:border-white hover:text-white transition-colors"
                    >
                      <PlayCircle className="w-3 h-3" />
                      Vídeo
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onSelectSubstitute(item);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white text-black font-mono text-[11px] font-bold hover:bg-zinc-200 transition-colors"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    Usar Hoje
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
