'use client';

import React, { useMemo, useState } from 'react';
import { Check, Disc, Minus, Plus, X } from 'lucide-react';
import { MAX_WEIGHT_KG } from '@/lib/security';
import {
  calculatePlateBreakdown,
  sanitizeNonNegativeNumber,
} from '@/lib/workout-data';

interface PlateCalculatorModalProps {
  exerciseName: string;
  stageLabel: string;
  initialTargetKg: number;
  onApplyWeight?: (newKg: number) => void;
  onClose: () => void;
}

interface BarPreset {
  id: string;
  label: string;
  barKg: number;
  sides: 1 | 2;
}

const BAR_PRESETS: BarPreset[] = [
  { id: 'olympic', label: 'Barra Olímpica (20kg)', barKg: 20, sides: 2 },
  { id: 'standard', label: 'Barra Padrão (10kg)', barKg: 10, sides: 2 },
  { id: 'ez', label: 'Barra W (8kg)', barKg: 8, sides: 2 },
  { id: 'machine2', label: 'Leg / Hack (0kg • 2 lados)', barKg: 0, sides: 2 },
  { id: 'single', label: 'Unilateral / 1 pino (0kg)', barKg: 0, sides: 1 },
];

function getPlateHeightClass(plate: number): string {
  if (plate >= 25) return 'h-20 w-5';
  if (plate >= 20) return 'h-18 w-4.5';
  if (plate >= 15) return 'h-16 w-4';
  if (plate >= 10) return 'h-14 w-3.5';
  if (plate >= 5) return 'h-11 w-3';
  if (plate >= 2.5) return 'h-9 w-2.5';
  return 'h-7 w-2';
}

export default function PlateCalculatorModal({
  exerciseName,
  stageLabel,
  initialTargetKg,
  onApplyWeight,
  onClose,
}: PlateCalculatorModalProps) {
  const [targetKg, setTargetKg] = useState<number>(initialTargetKg);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    initialTargetKg >= 20 ? 'olympic' : 'standard'
  );
  const [include25Kg, setInclude25Kg] = useState(false);

  const activePreset =
    BAR_PRESETS.find((p) => p.id === selectedPresetId) ?? BAR_PRESETS[0];

  const availablePlates = useMemo(
    () =>
      include25Kg
        ? [25, 20, 15, 10, 5, 2.5, 1.25]
        : [20, 15, 10, 5, 2.5, 1.25],
    [include25Kg]
  );

  const breakdown = useMemo(
    () =>
      calculatePlateBreakdown(
        targetKg,
        activePreset.barKg,
        activePreset.sides,
        availablePlates
      ),
    [targetKg, activePreset, availablePlates]
  );

  const expandedPlatesVisual = useMemo(() => {
    const list: number[] = [];
    for (const entry of breakdown.platesPerSide) {
      for (let i = 0; i < Math.min(entry.count, 8); i += 1) {
        list.push(entry.plate);
      }
    }
    return list;
  }, [breakdown.platesPerSide]);

  const adjustTarget = (delta: number) => {
    setTargetKg((prev) =>
      Math.min(MAX_WEIGHT_KG, Math.max(0, Math.round((prev + delta) * 2) / 2))
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calculadora de Anilhas"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border border-zinc-700 bg-zinc-950 rounded-xl p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Disc className="w-4 h-4 text-white" />
              <h3 className="text-sm font-bold uppercase font-mono tracking-wider text-white">
                Calculadora de Anilhas
              </h3>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {exerciseName} • <span className="font-mono">{stageLabel}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar calculadora de anilhas"
            className="p-1 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Carga Alvo + Steppers */}
        <div className="flex flex-wrap items-center justify-between gap-2 border border-zinc-800 bg-black rounded-lg p-3">
          <div>
            <label
              htmlFor="plate-target-kg"
              className="block font-mono text-[10px] uppercase text-zinc-400 mb-1"
            >
              Carga Total Alvo (kg)
            </label>
            <input
              id="plate-target-kg"
              type="number"
              min={0}
              max={MAX_WEIGHT_KG}
              step={0.5}
              value={targetKg}
              onChange={(e) =>
                setTargetKg(
                  Math.min(
                    MAX_WEIGHT_KG,
                    sanitizeNonNegativeNumber(e.target.value, 0)
                  )
                )
              }
              className="w-28 bg-zinc-950 border border-zinc-700 rounded-md px-2.5 py-1.5 font-mono text-base font-bold text-white focus:outline-none focus:border-white"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustTarget(-5)}
              className="px-2.5 py-1.5 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-xs text-zinc-300 hover:border-white hover:text-white"
            >
              -5
            </button>
            <button
              type="button"
              onClick={() => adjustTarget(-2.5)}
              className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-xs text-zinc-300 hover:border-white hover:text-white"
            >
              <Minus className="w-3 h-3" />
              2.5
            </button>
            <button
              type="button"
              onClick={() => adjustTarget(2.5)}
              className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-xs text-zinc-300 hover:border-white hover:text-white"
            >
              <Plus className="w-3 h-3" />
              2.5
            </button>
            <button
              type="button"
              onClick={() => adjustTarget(5)}
              className="px-2.5 py-1.5 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-xs text-zinc-300 hover:border-white hover:text-white"
            >
              +5
            </button>
          </div>
        </div>

        {/* Presets de Barra / Máquina */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Tipo de Barra ou Equipamento
            </span>
            <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={include25Kg}
                onChange={(e) => setInclude25Kg(e.target.checked)}
                className="accent-white"
              />
              Incluir anilha de 25kg
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {BAR_PRESETS.map((preset) => {
              const active = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedPresetId(preset.id)}
                  className={`text-left px-3 py-2 rounded-lg border font-mono text-xs transition-colors ${
                    active
                      ? 'bg-white text-black border-white font-bold'
                      : 'bg-black text-zinc-300 border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Visualização Monocromática da Ponteira da Barra */}
        <div className="border border-zinc-800 bg-black rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-zinc-400">
              {activePreset.sides === 2
                ? 'Montagem em CADA LADO:'
                : 'Montagem no PINO ÚNICO:'}
            </span>
            <span className="text-white font-bold">
              {breakdown.weightPerSide} kg{' '}
              {activePreset.sides === 2 ? '/ lado' : 'em anilhas'}
            </span>
          </div>

          <div className="min-h-24 flex items-center justify-center px-3 py-2 rounded-lg border border-zinc-900 bg-zinc-950 overflow-x-auto">
            {targetKg <= activePreset.barKg ? (
              <span className="font-mono text-xs text-zinc-400">
                Somente a barra ({activePreset.barKg} kg) — sem anilhas extras.
              </span>
            ) : expandedPlatesVisual.length === 0 ? (
              <span className="font-mono text-xs text-zinc-400">
                Carga abaixo da menor anilha disponível (1.25 kg).
              </span>
            ) : (
              <div className="flex items-center">
                {/* Eixo interno */}
                <div className="w-8 h-3 bg-zinc-700 rounded-l-sm" />
                {/* Batente da barra */}
                <div className="w-2 h-10 bg-zinc-400 rounded-xs mr-1" />
                {/* Anilhas empilhadas */}
                <div className="flex items-center gap-1">
                  {expandedPlatesVisual.map((plate, idx) => (
                    <div
                      key={`${plate}-${idx}`}
                      title={`${plate} kg`}
                      className={`${getPlateHeightClass(plate)} rounded-xs bg-white text-black border border-zinc-400 flex items-center justify-center font-mono text-[9px] font-bold`}
                    >
                      {plate}
                    </div>
                  ))}
                </div>
                {/* Ponteira externa */}
                <div className="w-6 h-3 bg-zinc-600 rounded-r-sm ml-1" />
              </div>
            )}
          </div>

          {breakdown.platesPerSide.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {breakdown.platesPerSide.map((item) => (
                <span
                  key={item.plate}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-black font-mono text-xs font-bold"
                >
                  <span>{item.count}×</span>
                  <span>{item.plate} kg</span>
                </span>
              ))}
            </div>
          )}

          {breakdown.remainderKg > 0 && (
            <p className="font-mono text-[11px] text-zinc-400">
              Nota: Total exato montado ={' '}
              <strong className="text-white">
                {breakdown.achievedTotalKg} kg
              </strong>{' '}
              (diferença de {breakdown.remainderKg} kg para microanilhas).
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-zinc-800 text-xs text-zinc-300 hover:text-white"
          >
            Fechar
          </button>
          {onApplyWeight && targetKg !== initialTargetKg && (
            <button
              type="button"
              onClick={() => {
                onApplyWeight(targetKg);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-black text-xs font-semibold hover:bg-zinc-200"
            >
              <Check className="w-3.5 h-3.5" />
              Aplicar {targetKg} kg no Exercício
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
