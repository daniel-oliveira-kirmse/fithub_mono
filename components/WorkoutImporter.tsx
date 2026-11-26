'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { type ExerciseCatalogItem } from '@/lib/exercise-catalog';
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_TEXT_CHARS,
  MAX_TITLE_LENGTH,
} from '@/lib/security';
import { DAYS_OF_WEEK, type DayOfWeekKey } from '@/lib/workout-data';
import {
  SAMPLE_CSV_TEMPLATE,
  SAMPLE_MARKDOWN_TEMPLATE,
  type WorkoutImportResult,
  parseWorkoutImport,
} from '@/lib/workout-io';

interface WorkoutImporterProps {
  catalog: ExerciseCatalogItem[];
  onApplyImport: (
    result: WorkoutImportResult,
    mode: 'new-plan' | 'replace' | 'merge',
    newPlanName?: string
  ) => void;
}

function downloadTemplate(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function WorkoutImporter({
  catalog,
  onApplyImport,
}: WorkoutImporterProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState('');
  const [filename, setFilename] = useState<string | undefined>(undefined);
  const [preview, setPreview] = useState<WorkoutImportResult | null>(null);
  const [newPlanNameInput, setNewPlanNameInput] = useState('Treino Importado');
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);

  const runParse = (text: string, fname?: string) => {
    setAppliedMessage(null);
    if (text.length > MAX_IMPORT_TEXT_CHARS) {
      setPreview({
        format: fname?.toLowerCase().endsWith('.csv') ? 'csv' : 'markdown',
        workouts: {},
        scheduleOverrides: {},
        weightsOverrides: {},
        warnings: [],
        totalWorkouts: 0,
        totalExercises: 0,
        error: `O texto excede o limite máximo de segurança de ${MAX_IMPORT_TEXT_CHARS.toLocaleString('pt-BR')} caracteres.`,
      });
      return;
    }
    const parsed = parseWorkoutImport(text, fname, catalog);
    setNewPlanNameInput(parsed.planName || 'Treino Importado');
    setPreview(parsed);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_FILE_BYTES) {
        setAppliedMessage(null);
        setFilename(file.name);
        setPreview({
          format: file.name.toLowerCase().endsWith('.csv')
            ? 'csv'
            : 'markdown',
          workouts: {},
          scheduleOverrides: {},
          weightsOverrides: {},
          warnings: [],
          totalWorkouts: 0,
          totalExercises: 0,
          error: 'O arquivo excede o limite máximo de segurança de 2 MB.',
        });
        return;
      }
      const content = await file.text();
      setRawText(content);
      setFilename(file.name);
      runParse(content, file.name);
    } finally {
      e.target.value = '';
    }
  };

  const handleApply = (mode: 'new-plan' | 'replace' | 'merge') => {
    if (!preview || preview.error) return;
    const cleanName = newPlanNameInput.trim() || 'Treino Importado';
    onApplyImport(preview, mode, cleanName);
    setAppliedMessage(
      mode === 'new-plan'
        ? `Novo Treino Semanal "${cleanName}" criado e ativado: ${preview.totalWorkouts} treino(s) e ${preview.totalExercises} exercício(s).`
        : mode === 'replace'
          ? `Treino semanal atual substituído com sucesso: ${preview.totalWorkouts} treino(s) e ${preview.totalExercises} exercício(s).`
          : `Treinos mesclados ao semanal atual: ${preview.totalWorkouts} treino(s) e ${preview.totalExercises} exercício(s).`
    );
    setPreview(null);
  };

  const scheduleEntries = preview
    ? (Object.entries(preview.scheduleOverrides) as [DayOfWeekKey, string][])
    : [];

  return (
    <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            Importar Treino via Markdown (.MD) ou CSV (.CSV)
          </h2>
          <p className="text-xs text-zinc-400">
            Envie um arquivo ou cole sua ficha do Notion, planilha ou texto
            livre. Exercícios reconhecidos são vinculados automaticamente à base
            de grupos musculares.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadTemplate(
                'modelo-treino-fithub.md',
                SAMPLE_MARKDOWN_TEMPLATE,
                'text/markdown;charset=utf-8;'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-black text-xs text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Modelo .MD
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTemplate(
                'modelo-treino-fithub.csv',
                SAMPLE_CSV_TEMPLATE,
                'text/csv;charset=utf-8;'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-black text-xs text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Modelo .CSV
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Carregar Arquivo (.MD / .CSV)
          </button>

          <input
            ref={fileRef}
            type="file"
            accept=".md,.markdown,.csv,.txt,text/markdown,text/csv,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <textarea
          rows={6}
          maxLength={MAX_IMPORT_TEXT_CHARS}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            if (filename) setFilename(undefined);
          }}
          placeholder={`Cole aqui seu treino em Markdown ou CSV...\n\nExemplo Markdown:\n## PUSH — Peito e Tríceps\n- Supino Reto com Barra | Peito | 3x8 | 60kg\n- Elevação Lateral | Ombros | 4x12 | 10kg\n\nExemplo CSV:\nTreino,Exercicio,Musculo,Series,Reps,Carga_100_Kg\nPUSH,Supino Reto com Barra,Peito,3,8,60`}
          className="w-full bg-black border border-zinc-800 rounded-lg p-3 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!rawText.trim()}
              onClick={() => runParse(rawText, filename)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-white hover:border-white disabled:opacity-40 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Analisar Ficha
            </button>

            {rawText && (
              <button
                type="button"
                onClick={() => {
                  setRawText('');
                  setFilename(undefined);
                  setPreview(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-zinc-800 text-xs text-zinc-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
                Limpar
              </button>
            )}
          </div>

          {filename && (
            <span className="font-mono text-[11px] text-zinc-400">
              Arquivo: {filename}
            </span>
          )}
        </div>
      </div>

      {appliedMessage && (
        <div className="border border-zinc-700 bg-zinc-900 text-white font-mono text-xs px-3 py-2.5 rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{appliedMessage}</span>
        </div>
      )}

      {/* Erro de análise */}
      {preview?.error && (
        <div className="border border-zinc-700 bg-black text-zinc-200 font-mono text-xs px-3.5 py-3 rounded-lg flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-zinc-300" />
          <span>{preview.error}</span>
        </div>
      )}

      {/* Pré-visualização estruturada */}
      {preview && !preview.error && (
        <div className="border border-zinc-700 bg-black rounded-xl p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-zinc-800">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-white text-black font-bold">
                  {preview.format.toUpperCase()}
                </span>
                <span className="text-sm font-semibold text-white">
                  Pré-visualização da Importação
                </span>
              </div>
              <p className="font-mono text-xs text-zinc-400 mt-1">
                {preview.totalWorkouts} treino(s) • {preview.totalExercises}{' '}
                exercício(s) detectados
                {scheduleEntries.length > 0 &&
                  ` • ${scheduleEntries.length} dia(s) de agenda`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleApply('new-plan')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Criar Novo Treino Semanal
              </button>
              <button
                type="button"
                onClick={() => handleApply('merge')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-white hover:border-white transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                Mesclar ao Semanal Atual
              </button>
              <button
                type="button"
                onClick={() => handleApply('replace')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-800 bg-black text-xs font-medium text-zinc-300 hover:border-white hover:text-white transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Substituir Semanal Atual
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label
              htmlFor="import-plan-name"
              className="font-mono text-[11px] uppercase text-zinc-400 shrink-0"
            >
              Nome do Novo Treino Semanal:
            </label>
            <input
              id="import-plan-name"
              type="text"
              maxLength={MAX_TITLE_LENGTH}
              value={newPlanNameInput}
              onChange={(e) => setNewPlanNameInput(e.target.value)}
              placeholder="Ex: Treino Push/Pull/Legs"
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
            />
          </div>

          {scheduleEntries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] text-zinc-400 mr-1">
                Agenda detectada:
              </span>
              {scheduleEntries.map(([dayKey, code]) => {
                const dayLabel =
                  DAYS_OF_WEEK.find((d) => d.key === dayKey)?.short ?? dayKey;
                return (
                  <span
                    key={dayKey}
                    className="font-mono text-[11px] px-2 py-0.5 rounded border border-zinc-800 bg-zinc-950 text-zinc-200"
                  >
                    {dayLabel}: {code}
                  </span>
                );
              })}
            </div>
          )}

          {preview.warnings.length > 0 && (
            <div className="border border-zinc-800 bg-zinc-950 rounded-lg p-3 space-y-1">
              {preview.warnings.slice(0, 5).map((warn, idx) => (
                <p key={idx} className="font-mono text-[11px] text-zinc-400">
                  • {warn}
                </p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Object.values(preview.workouts).map((w) => (
              <div
                key={w.code}
                className="border border-zinc-800 bg-zinc-950 rounded-lg p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-white">
                      {w.code}
                    </span>
                    <span className="text-xs text-zinc-400 ml-2">
                      {w.subtitle}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {w.exercises.length} ex.
                  </span>
                </div>
                <ul className="space-y-1">
                  {w.exercises.map((ex) => (
                    <li
                      key={ex.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-zinc-200 truncate">{ex.name}</span>
                      <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                        {ex.muscleGroup} • {ex.sets}x{ex.reps} • {ex.defaultKg}kg
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
