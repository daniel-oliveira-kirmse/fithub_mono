'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CopyPlus,
  Dumbbell,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  EQUIPMENT_TYPES,
  type ExerciseCatalogItem,
  MUSCLE_GROUPS,
  normalizeSearchText,
  slugifyText,
} from '@/lib/exercise-catalog';
import {
  DAYS_OF_WEEK,
  type DayOfWeekKey,
  type ExerciseDefinition,
  REST_CODE,
  type ScheduleMap,
  WORKOUT_PRESETS,
  type WorkoutCode,
  type WorkoutsMap,
  buildPrepLabel,
  buildValidLabel,
  buildWarmupLabel,
  cloneWorkoutsMap,
  createExerciseFromCatalog,
  ensureRestWorkout,
  getOrderedWorkoutCodes,
  normalizeWorkoutCode,
  sanitizeNonNegativeNumber,
} from '@/lib/workout-data';

interface WorkoutBuilderProps {
  workouts: WorkoutsMap;
  schedule: ScheduleMap;
  weights: Record<string, number>;
  catalog: ExerciseCatalogItem[];
  initialSelectedCode?: string;
  onUpdateWorkouts: (
    next: WorkoutsMap,
    updatedWeights?: Record<string, number>
  ) => void;
  onUpdateSchedule: (next: ScheduleMap) => void;
  onApplyPreset: (
    presetWorkouts: WorkoutsMap,
    presetSchedule: ScheduleMap
  ) => void;
  onCreateCustomCatalogExercise: (item: ExerciseCatalogItem) => void;
  onGoToImporter: () => void;
}

const WARMUP_OPTIONS: { label: string; value: string }[] = [
  { label: 'Sem aquec.', value: '' },
  { label: '30%', value: '0.3' },
  { label: '35%', value: '0.35' },
  { label: '40%', value: '0.4' },
  { label: '50%', value: '0.5' },
];

const PREP_OPTIONS: { label: string; value: string }[] = [
  { label: 'Sem prep.', value: '' },
  { label: '70%', value: '0.7' },
  { label: '75%', value: '0.75' },
  { label: '80%', value: '0.8' },
  { label: '85%', value: '0.85' },
];

export default function WorkoutBuilder({
  workouts,
  schedule,
  weights,
  catalog,
  initialSelectedCode,
  onUpdateWorkouts,
  onUpdateSchedule,
  onApplyPreset,
  onCreateCustomCatalogExercise,
  onGoToImporter,
}: WorkoutBuilderProps) {
  const orderedCodes = useMemo(
    () => getOrderedWorkoutCodes(workouts, false),
    [workouts]
  );

  const [selectedCode, setSelectedCode] = useState<string>(() => {
    if (
      initialSelectedCode &&
      initialSelectedCode !== REST_CODE &&
      workouts[initialSelectedCode]
    ) {
      return initialSelectedCode;
    }
    return orderedCodes[0] ?? '';
  });

  const activeCode =
    selectedCode && selectedCode !== REST_CODE && workouts[selectedCode]
      ? selectedCode
      : orderedCodes[0] ?? '';

  const activeWorkout = activeCode ? workouts[activeCode] : undefined;

  // Estados de painéis e confirmações
  const [showPresets, setShowPresets] = useState(false);
  const [confirmPresetId, setConfirmPresetId] = useState<string | null>(null);
  const [confirmResetZero, setConfirmResetZero] = useState(false);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(
    null
  );

  // Novo treino inline
  const [showNewWorkoutForm, setShowNewWorkoutForm] = useState(false);
  const [newWorkoutCode, setNewWorkoutCode] = useState('');
  const [newWorkoutTitle, setNewWorkoutTitle] = useState('');
  const [newWorkoutSubtitle, setNewWorkoutSubtitle] = useState('');
  const [newWorkoutDays, setNewWorkoutDays] = useState<DayOfWeekKey[]>([]);
  const [newWorkoutError, setNewWorkoutError] = useState<string | null>(null);

  // Catálogo: busca e filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<string>('ALL');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('ALL');

  // Novo exercício personalizado no catálogo
  const [showCustomExForm, setShowCustomExForm] = useState(false);
  const [customExName, setCustomExName] = useState('');
  const [customExMuscle, setCustomExMuscle] = useState<string>(MUSCLE_GROUPS[0]);
  const [customExEquipment, setCustomExEquipment] = useState<string>(
    EQUIPMENT_TYPES[0]
  );
  const [customExSets, setCustomExSets] = useState('3');
  const [customExReps, setCustomExReps] = useState('10');
  const [customExAddToWorkout, setCustomExAddToWorkout] = useState(true);
  const [builderFeedback, setBuilderFeedback] = useState<string | null>(null);

  const notifyBuilder = (msg: string) => {
    setBuilderFeedback(msg);
    window.setTimeout(() => {
      setBuilderFeedback((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Estatísticas da agenda semanal
  const scheduleStats = useMemo(() => {
    let restDays = 0;
    let trainingDays = 0;
    for (const day of DAYS_OF_WEEK) {
      if ((schedule[day.key] ?? REST_CODE) === REST_CODE) {
        restDays += 1;
      } else {
        trainingDays += 1;
      }
    }
    return { restDays, trainingDays };
  }, [schedule]);

  // Grupos musculares disponíveis no catálogo
  const availableMuscles = useMemo(() => {
    const set = new Set<string>(MUSCLE_GROUPS);
    for (const item of catalog) {
      if (item.muscleGroup) set.add(item.muscleGroup);
    }
    return Array.from(set);
  }, [catalog]);

  // Catálogo filtrado
  const filteredCatalog = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return catalog.filter((item) => {
      if (muscleFilter !== 'ALL' && item.muscleGroup !== muscleFilter) {
        return false;
      }
      if (equipmentFilter !== 'ALL' && item.equipment !== equipmentFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = normalizeSearchText(
        `${item.name} ${item.muscleGroup} ${item.equipment}`
      );
      return haystack.includes(q);
    });
  }, [catalog, searchQuery, muscleFilter, equipmentFilter]);

  // Contagem de quantas vezes cada exercício do catálogo já está no treino ativo
  const activeCatalogCount = useMemo(() => {
    const map = new Map<string, number>();
    if (!activeWorkout) return map;
    for (const ex of activeWorkout.exercises) {
      const key = ex.catalogId ?? normalizeSearchText(ex.name);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [activeWorkout]);

  // Handlers de Agenda
  const handleDayScheduleChange = (
    dayKey: DayOfWeekKey,
    code: WorkoutCode
  ) => {
    onUpdateSchedule({
      ...schedule,
      [dayKey]: code,
    });
  };

  // Criar novo treino
  const handleCreateWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    setNewWorkoutError(null);
    const code = normalizeWorkoutCode(newWorkoutCode || newWorkoutTitle);
    if (!code || code === REST_CODE) {
      setNewWorkoutError(
        'Escolha um código válido diferente de REST (ex: A, D, PUSH, PERNAS).'
      );
      return;
    }
    if (workouts[code]) {
      setNewWorkoutError(`Já existe um treino com o código "${code}".`);
      return;
    }

    const title =
      newWorkoutTitle.trim() ||
      (code.length <= 2 ? `TREINO ${code}` : code);
    const subtitle =
      newWorkoutSubtitle.trim() || 'Treino Personalizado';

    const nextWorkouts = ensureRestWorkout({
      ...workouts,
      [code]: {
        code,
        title,
        subtitle,
        exercises: [],
      },
    });
    onUpdateWorkouts(nextWorkouts);

    if (newWorkoutDays.length > 0) {
      const nextSchedule = { ...schedule };
      for (const dayKey of newWorkoutDays) {
        nextSchedule[dayKey] = code;
      }
      onUpdateSchedule(nextSchedule);
    }

    setSelectedCode(code);
    setShowNewWorkoutForm(false);
    setNewWorkoutCode('');
    setNewWorkoutTitle('');
    setNewWorkoutSubtitle('');
    setNewWorkoutDays([]);
    notifyBuilder(
      `Treino ${code} criado! Adicione exercícios do catálogo ao lado.`
    );
  };

  // Começar do zero
  const handleResetFromScratch = () => {
    if (!confirmResetZero) {
      setConfirmResetZero(true);
      return;
    }
    const freshWorkouts = ensureRestWorkout({
      A: {
        code: 'A',
        title: 'TREINO A',
        subtitle: 'Treino Personalizado',
        exercises: [],
      },
    });
    const freshSchedule: ScheduleMap = {
      '0': REST_CODE,
      '1': 'A',
      '2': REST_CODE,
      '3': REST_CODE,
      '4': REST_CODE,
      '5': REST_CODE,
      '6': REST_CODE,
    };
    onApplyPreset(freshWorkouts, freshSchedule);
    setSelectedCode('A');
    setConfirmResetZero(false);
    notifyBuilder(
      'Ficha zerada! Você está no Treino A vazio pronto para montar do zero.'
    );
  };

  // Duplicar treino selecionado
  const handleDuplicateWorkout = () => {
    if (!activeWorkout) return;
    let candidate = `${activeWorkout.code}-2`.slice(0, 16);
    let idx = 2;
    while (workouts[candidate]) {
      idx += 1;
      candidate = `${activeWorkout.code}-${idx}`.slice(0, 16);
    }

    const usedIds = new Set<string>();
    const clonedExercises: ExerciseDefinition[] = activeWorkout.exercises.map(
      (ex) => {
        const base = `${slugifyText(candidate)}-${slugifyText(ex.catalogId ?? ex.name)}`;
        let unique = base;
        let n = 2;
        while (usedIds.has(unique)) {
          unique = `${base}-${n}`;
          n += 1;
        }
        usedIds.add(unique);
        return {
          ...ex,
          id: unique,
          defaultKg: sanitizeNonNegativeNumber(weights[ex.id] ?? ex.defaultKg, 20),
        };
      }
    );

    const nextWeights = { ...weights };
    for (const ex of clonedExercises) {
      nextWeights[ex.id] = ex.defaultKg;
    }

    const nextWorkouts = ensureRestWorkout({
      ...workouts,
      [candidate]: {
        code: candidate,
        title: `${activeWorkout.title} (Cópia)`,
        subtitle: activeWorkout.subtitle,
        exercises: clonedExercises,
      },
    });
    onUpdateWorkouts(nextWorkouts, nextWeights);
    setSelectedCode(candidate);
    notifyBuilder(`Treino ${activeWorkout.code} duplicado como ${candidate}.`);
  };

  // Excluir treino selecionado
  const handleDeleteWorkout = (code: string) => {
    if (confirmDeleteCode !== code) {
      setConfirmDeleteCode(code);
      return;
    }

    const nextWorkouts = { ...workouts };
    delete nextWorkouts[code];

    const nextSchedule: ScheduleMap = { ...schedule };
    for (const day of DAYS_OF_WEEK) {
      if (nextSchedule[day.key] === code) {
        nextSchedule[day.key] = REST_CODE;
      }
    }

    onUpdateWorkouts(ensureRestWorkout(nextWorkouts));
    onUpdateSchedule(nextSchedule);
    setConfirmDeleteCode(null);
    const remaining = getOrderedWorkoutCodes(nextWorkouts, false);
    setSelectedCode(remaining[0] ?? '');
    notifyBuilder(
      `Treino ${code} excluído. Os dias vinculados passaram para Descanso (REST).`
    );
  };

  // Editar metadados do treino selecionado
  const handleWorkoutMetaChange = (
    field: 'title' | 'subtitle',
    value: string
  ) => {
    if (!activeWorkout) return;
    onUpdateWorkouts({
      ...workouts,
      [activeWorkout.code]: {
        ...activeWorkout,
        [field]: value,
      },
    });
  };

  // Adicionar exercício do catálogo ao treino ativo
  const handleAddFromCatalog = (item: ExerciseCatalogItem) => {
    if (!activeWorkout) {
      notifyBuilder('Crie ou selecione um treino antes de adicionar exercícios.');
      return;
    }
    const existingIds = new Set(
      Object.values(workouts).flatMap((w) => w.exercises.map((e) => e.id))
    );
    const newExercise = createExerciseFromCatalog(
      activeWorkout.code,
      item,
      existingIds,
      20
    );

    const nextWorkouts: WorkoutsMap = {
      ...workouts,
      [activeWorkout.code]: {
        ...activeWorkout,
        exercises: [...activeWorkout.exercises, newExercise],
      },
    };
    const nextWeights = {
      ...weights,
      [newExercise.id]: newExercise.defaultKg,
    };

    onUpdateWorkouts(nextWorkouts, nextWeights);
    notifyBuilder(`"${item.name}" adicionado ao treino ${activeWorkout.code}.`);
  };

  // Remover exercício do treino ativo
  const handleRemoveExercise = (exerciseId: string) => {
    if (!activeWorkout) return;
    onUpdateWorkouts({
      ...workouts,
      [activeWorkout.code]: {
        ...activeWorkout,
        exercises: activeWorkout.exercises.filter((e) => e.id !== exerciseId),
      },
    });
  };

  // Reordenar exercício no treino ativo
  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    if (!activeWorkout) return;
    const target = index + direction;
    if (target < 0 || target >= activeWorkout.exercises.length) return;
    const list = [...activeWorkout.exercises];
    const [moved] = list.splice(index, 1);
    list.splice(target, 0, moved);
    onUpdateWorkouts({
      ...workouts,
      [activeWorkout.code]: {
        ...activeWorkout,
        exercises: list,
      },
    });
  };

  // Atualizar propriedades do exercício no treino ativo
  const handleExerciseFieldChange = (
    exerciseId: string,
    patch: {
      sets?: number;
      reps?: number;
      defaultKg?: number;
      warmupPct?: number | null;
      prepPct?: number | null;
    }
  ) => {
    if (!activeWorkout) return;
    let nextWeights: Record<string, number> | undefined;

    const updatedExercises = activeWorkout.exercises.map((ex) => {
      if (ex.id !== exerciseId) return ex;
      const sets =
        patch.sets !== undefined
          ? Math.max(1, sanitizeNonNegativeNumber(patch.sets, ex.sets, true))
          : ex.sets;
      const reps =
        patch.reps !== undefined
          ? Math.max(1, sanitizeNonNegativeNumber(patch.reps, ex.reps, true))
          : ex.reps;
      const defaultKg =
        patch.defaultKg !== undefined
          ? sanitizeNonNegativeNumber(patch.defaultKg, ex.defaultKg)
          : ex.defaultKg;
      const warmupPct =
        patch.warmupPct !== undefined ? patch.warmupPct : ex.warmupPct;
      const prepPct = patch.prepPct !== undefined ? patch.prepPct : ex.prepPct;

      if (patch.defaultKg !== undefined) {
        nextWeights = { ...weights, [exerciseId]: defaultKg };
      }

      return {
        ...ex,
        sets,
        reps,
        defaultKg,
        warmupPct,
        prepPct,
        warmupLabel: buildWarmupLabel(warmupPct),
        prepLabel: buildPrepLabel(prepPct),
        validLabel: buildValidLabel(sets, reps),
      };
    });

    onUpdateWorkouts(
      {
        ...workouts,
        [activeWorkout.code]: {
          ...activeWorkout,
          exercises: updatedExercises,
        },
      },
      nextWeights
    );
  };

  // Criar exercício personalizado no catálogo
  const handleCreateCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customExName.trim();
    if (!trimmedName) return;

    const baseId = `custom-${slugifyText(trimmedName)}`;
    const existingCatalogIds = new Set(catalog.map((c) => c.id));
    let uniqueId = baseId;
    let count = 2;
    while (existingCatalogIds.has(uniqueId)) {
      uniqueId = `${baseId}-${count}`;
      count += 1;
    }

    const newItem: ExerciseCatalogItem = {
      id: uniqueId,
      name: trimmedName,
      muscleGroup: customExMuscle,
      equipment: customExEquipment,
      defaultSets: Math.max(1, sanitizeNonNegativeNumber(customExSets, 3, true)),
      defaultReps: Math.max(1, sanitizeNonNegativeNumber(customExReps, 10, true)),
      defaultWarmupPct: null,
      defaultPrepPct: null,
      isSystem: false,
    };

    onCreateCustomCatalogExercise(newItem);
    if (customExAddToWorkout && activeWorkout) {
      handleAddFromCatalog(newItem);
    } else {
      notifyBuilder(`"${trimmedName}" salvo na sua base de exercícios.`);
    }

    setCustomExName('');
    setShowCustomExForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Seção 1: Divisão Semanal & Ações Rápidas */}
      <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-white">
                Montar Semana &amp; Treinos Personalizados
              </h2>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded border border-zinc-800 bg-black text-zinc-400">
                {scheduleStats.trainingDays} dias de treino •{' '}
                {scheduleStats.restDays === 0
                  ? 'sem descanso'
                  : `${scheduleStats.restDays} descanso${scheduleStats.restDays > 1 ? 's' : ''}`}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Escolha livremente qual treino ou descanso (REST) cai em cada dia
              da semana, ou comece de um modelo pronto.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowPresets((prev) => !prev);
                setConfirmPresetId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-white hover:border-white transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Modelos Prontos
            </button>

            <button
              type="button"
              onClick={handleResetFromScratch}
              onBlur={() => setConfirmResetZero(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                confirmResetZero
                  ? 'border-white bg-white text-black'
                  : 'border-zinc-800 bg-black text-zinc-300 hover:border-zinc-600 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {confirmResetZero ? 'Confirmar Zerar Ficha?' : 'Começar do Zero'}
            </button>

            <button
              type="button"
              onClick={onGoToImporter}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar .MD / .CSV
            </button>
          </div>
        </div>

        {/* Painel de Modelos Prontos */}
        {showPresets && (
          <div className="border border-zinc-800 bg-black rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-zinc-300">
                Escolha um modelo de divisão semanal
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowPresets(false);
                  setConfirmPresetId(null);
                }}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {WORKOUT_PRESETS.map((preset) => {
                const isConfirming = confirmPresetId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className="border border-zinc-800 bg-zinc-950 rounded-lg p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <h3 className="text-xs font-semibold text-white">
                        {preset.name}
                      </h3>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        {preset.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isConfirming) {
                          setConfirmPresetId(preset.id);
                          return;
                        }
                        const nextWorkouts = cloneWorkoutsMap(preset.workouts);
                        onApplyPreset(nextWorkouts, { ...preset.schedule });
                        const firstCode =
                          getOrderedWorkoutCodes(nextWorkouts, false)[0] ?? '';
                        setSelectedCode(firstCode);
                        setConfirmPresetId(null);
                        setShowPresets(false);
                        notifyBuilder(
                          `Modelo "${preset.name}" aplicado com sucesso!`
                        );
                      }}
                      className={`w-full py-1.5 px-3 rounded-md text-xs font-medium transition-colors ${
                        isConfirming
                          ? 'bg-white text-black'
                          : 'border border-zinc-700 bg-zinc-900 text-white hover:border-white'
                      }`}
                    >
                      {isConfirming ? 'Clique novamente para substituir' : 'Usar este Modelo'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Grade de 7 dias da semana */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {DAYS_OF_WEEK.map((day) => {
            const currentCode = schedule[day.key] ?? REST_CODE;
            const isRest = currentCode === REST_CODE;
            return (
              <div
                key={day.key}
                className={`border rounded-lg p-3 space-y-2 ${
                  isRest
                    ? 'border-zinc-800/80 bg-black/60'
                    : 'border-zinc-800 bg-black'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-white">
                    {day.short}
                  </span>
                  <span className="text-[10px] text-zinc-500">{day.full}</span>
                </div>
                <select
                  aria-label={`Treino de ${day.full}`}
                  value={workouts[currentCode] ? currentCode : REST_CODE}
                  onChange={(e) =>
                    handleDayScheduleChange(day.key, e.target.value)
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-2 py-1.5 font-mono text-xs text-white focus:outline-none focus:border-white"
                >
                  {orderedCodes.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                  <option value={REST_CODE}>REST (Descanso)</option>
                </select>
              </div>
            );
          })}
        </div>

        {builderFeedback && (
          <div className="border border-zinc-700 bg-zinc-900 text-white font-mono text-xs px-3 py-2 rounded-lg flex items-center justify-between">
            <span>{builderFeedback}</span>
            <button
              type="button"
              onClick={() => setBuilderFeedback(null)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Seção 2: Seletor de Treinos + Criar Novo Treino */}
      <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {orderedCodes.map((code) => {
              const w = workouts[code];
              const isSelected = code === activeCode;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setSelectedCode(code);
                    setConfirmDeleteCode(null);
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border font-mono text-xs transition-colors ${
                    isSelected
                      ? 'bg-white text-black border-white font-bold'
                      : 'bg-black text-zinc-300 border-zinc-800 hover:border-zinc-600 hover:text-white'
                  }`}
                >
                  <span>{code}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] ${
                      isSelected
                        ? 'bg-black text-white'
                        : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {w?.exercises.length ?? 0}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setShowNewWorkoutForm((prev) => !prev);
                setNewWorkoutError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-zinc-600 bg-zinc-900/50 text-xs font-medium text-white hover:border-white transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Treino
            </button>
          </div>

          {activeWorkout && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDuplicateWorkout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-black text-xs text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                Duplicar
              </button>

              <button
                type="button"
                onClick={() => handleDeleteWorkout(activeWorkout.code)}
                onBlur={() => setConfirmDeleteCode(null)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                  confirmDeleteCode === activeWorkout.code
                    ? 'border-white bg-white text-black font-medium'
                    : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-600 hover:text-white'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {confirmDeleteCode === activeWorkout.code
                  ? 'Confirmar Excluir'
                  : 'Excluir'}
              </button>
            </div>
          )}
        </div>

        {/* Formulário inline: Criar Novo Treino */}
        {showNewWorkoutForm && (
          <form
            onSubmit={handleCreateWorkout}
            className="border border-zinc-800 bg-black rounded-xl p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-white font-semibold">
                Criar Novo Treino do Zero
              </span>
              <button
                type="button"
                onClick={() => setShowNewWorkoutForm(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                  Código curto *
                </label>
                <input
                  type="text"
                  required
                  maxLength={16}
                  value={newWorkoutCode}
                  onChange={(e) => setNewWorkoutCode(e.target.value)}
                  placeholder="Ex: PUSH, D, GLUTEOS"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                  Título do treino
                </label>
                <input
                  type="text"
                  value={newWorkoutTitle}
                  onChange={(e) => setNewWorkoutTitle(e.target.value)}
                  placeholder="Ex: PUSH DAY"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                  Foco / Subtítulo
                </label>
                <input
                  type="text"
                  value={newWorkoutSubtitle}
                  onChange={(e) => setNewWorkoutSubtitle(e.target.value)}
                  placeholder="Ex: Peito, Ombros e Tríceps"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-mono uppercase text-zinc-400">
                Atribuir automaticamente aos dias (opcional):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DAYS_OF_WEEK.map((day) => {
                  const active = newWorkoutDays.includes(day.key);
                  return (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() =>
                        setNewWorkoutDays((prev) =>
                          prev.includes(day.key)
                            ? prev.filter((d) => d !== day.key)
                            : [...prev, day.key]
                        )
                      }
                      className={`px-2.5 py-1 rounded-md border font-mono text-[11px] transition-colors ${
                        active
                          ? 'bg-white text-black border-white font-bold'
                          : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>

            {newWorkoutError && (
              <p className="text-xs font-mono text-zinc-200 border border-zinc-700 bg-zinc-900 rounded-lg px-3 py-2">
                {newWorkoutError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewWorkoutForm(false)}
                className="px-3 py-2 rounded-lg border border-zinc-800 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200"
              >
                <Check className="w-3.5 h-3.5" />
                Criar Treino
              </button>
            </div>
          </form>
        )}

        {/* Seção 3: 2 Colunas — Esquerda: Exercícios do Treino | Direita: Banco de Exercícios */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
          {/* Coluna Esquerda: Ficha do Treino Selecionado */}
          <div className="lg:col-span-7 border border-zinc-800 bg-black rounded-xl p-4 space-y-4">
            {!activeWorkout ? (
              <div className="py-16 text-center space-y-3">
                <Dumbbell className="w-8 h-8 text-zinc-500 mx-auto" />
                <p className="text-sm font-medium text-white">
                  Nenhum treino criado ainda
                </p>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                  Clique em &ldquo;+ Novo Treino&rdquo; acima para criar seu
                  primeiro treino do zero ou escolha um modelo pronto.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-zinc-800">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
                      Título ({activeWorkout.code})
                    </label>
                    <input
                      type="text"
                      value={activeWorkout.title}
                      onChange={(e) =>
                        handleWorkoutMetaChange('title', e.target.value)
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
                      Subtítulo / Foco Muscular
                    </label>
                    <input
                      type="text"
                      value={activeWorkout.subtitle}
                      onChange={(e) =>
                        handleWorkoutMetaChange('subtitle', e.target.value)
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-white"
                    />
                  </div>
                </div>

                {activeWorkout.exercises.length === 0 ? (
                  <div className="border border-dashed border-zinc-800 rounded-xl p-8 text-center space-y-2">
                    <BookOpen className="w-6 h-6 text-zinc-500 mx-auto" />
                    <p className="text-xs font-medium text-white">
                      Este treino ainda não tem exercícios.
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Selecione exercícios no Banco de Exercícios ao lado (ou
                      abaixo no celular) para montar o treino{' '}
                      <span className="font-mono text-white">
                        {activeWorkout.code}
                      </span>
                      .
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activeWorkout.exercises.map((ex, idx) => {
                      const currentKg = sanitizeNonNegativeNumber(
                        weights[ex.id] ?? ex.defaultKg,
                        ex.defaultKg
                      );

                      return (
                        <div
                          key={ex.id}
                          className="border border-zinc-800 bg-zinc-950 rounded-lg p-3 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                                  #{idx + 1}
                                </span>
                                <h4 className="text-sm font-medium text-white truncate">
                                  {ex.name}
                                </h4>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-[11px] text-zinc-400">
                                <span>{ex.muscleGroup}</span>
                                {ex.equipment && (
                                  <>
                                    <span className="text-zinc-700">•</span>
                                    <span>{ex.equipment}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveExercise(idx, -1)}
                                title="Mover para cima"
                                className="p-1.5 rounded border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-600 disabled:opacity-30"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  idx === activeWorkout.exercises.length - 1
                                }
                                onClick={() => handleMoveExercise(idx, 1)}
                                title="Mover para baixo"
                                className="p-1.5 rounded border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-600 disabled:opacity-30"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveExercise(ex.id)}
                                title="Remover exercício"
                                className="p-1.5 rounded border border-zinc-800 text-zinc-400 hover:text-white hover:border-white"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            <div>
                              <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                Séries
                              </label>
                              <input
                                type="number"
                                min={1}
                                step={1}
                                value={ex.sets}
                                onChange={(e) =>
                                  handleExerciseFieldChange(ex.id, {
                                    sets: sanitizeNonNegativeNumber(
                                      e.target.value,
                                      1,
                                      true
                                    ),
                                  })
                                }
                                className="w-full bg-black border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                              />
                            </div>

                            <div>
                              <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                Reps alvo
                              </label>
                              <input
                                type="number"
                                min={1}
                                step={1}
                                value={ex.reps}
                                onChange={(e) =>
                                  handleExerciseFieldChange(ex.id, {
                                    reps: sanitizeNonNegativeNumber(
                                      e.target.value,
                                      1,
                                      true
                                    ),
                                  })
                                }
                                className="w-full bg-black border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                              />
                            </div>

                            <div>
                              <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                Carga (kg)
                              </label>
                              <input
                                type="number"
                                min={0}
                                step={0.5}
                                value={currentKg}
                                onChange={(e) =>
                                  handleExerciseFieldChange(ex.id, {
                                    defaultKg: sanitizeNonNegativeNumber(
                                      e.target.value,
                                      0
                                    ),
                                  })
                                }
                                className="w-full bg-black border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                              />
                            </div>

                            <div>
                              <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                Aquecimento
                              </label>
                              <select
                                value={
                                  ex.warmupPct !== null
                                    ? String(ex.warmupPct)
                                    : ''
                                }
                                onChange={(e) =>
                                  handleExerciseFieldChange(ex.id, {
                                    warmupPct: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  })
                                }
                                className="w-full bg-black border border-zinc-800 rounded-md px-2 py-1 font-mono text-[11px] text-white focus:outline-none focus:border-white"
                              >
                                {WARMUP_OPTIONS.map((opt) => (
                                  <option key={opt.label} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                Preparatória
                              </label>
                              <select
                                value={
                                  ex.prepPct !== null ? String(ex.prepPct) : ''
                                }
                                onChange={(e) =>
                                  handleExerciseFieldChange(ex.id, {
                                    prepPct: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  })
                                }
                                className="w-full bg-black border border-zinc-800 rounded-md px-2 py-1 font-mono text-[11px] text-white focus:outline-none focus:border-white"
                              >
                                {PREP_OPTIONS.map((opt) => (
                                  <option key={opt.label} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Coluna Direita: Banco de Exercícios */}
          <div className="lg:col-span-5 border border-zinc-800 bg-black rounded-xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Banco de Exercícios
                </h3>
                <p className="text-[11px] text-zinc-400 font-mono">
                  {filteredCatalog.length} de {catalog.length} exercícios
                  disponíveis
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomExForm((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-[11px] font-medium text-zinc-300 hover:border-white hover:text-white transition-colors"
              >
                <Plus className="w-3 h-3" />
                Criar Novo
              </button>
            </div>

            {/* Criar exercício personalizado no catálogo */}
            {showCustomExForm && (
              <form
                onSubmit={handleCreateCustomExercise}
                className="border border-zinc-700 bg-zinc-950 rounded-lg p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase text-white">
                    Novo Exercício Personalizado
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustomExForm(false)}
                    className="text-zinc-500 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  required
                  value={customExName}
                  onChange={(e) => setCustomExName(e.target.value)}
                  placeholder="Nome do exercício (ex: Supino Guilhotina)"
                  className="w-full bg-black border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={customExMuscle}
                    onChange={(e) => setCustomExMuscle(e.target.value)}
                    className="bg-black border border-zinc-800 rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white"
                  >
                    {availableMuscles.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>

                  <select
                    value={customExEquipment}
                    onChange={(e) => setCustomExEquipment(e.target.value)}
                    className="bg-black border border-zinc-800 rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white"
                  >
                    {EQUIPMENT_TYPES.map((eq) => (
                      <option key={eq} value={eq}>
                        {eq}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-mono text-[10px] text-zinc-500 mb-0.5">
                      Séries padrão
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={customExSets}
                      onChange={(e) => setCustomExSets(e.target.value)}
                      className="w-full bg-black border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-zinc-500 mb-0.5">
                      Reps padrão
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={customExReps}
                      onChange={(e) => setCustomExReps(e.target.value)}
                      className="w-full bg-black border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customExAddToWorkout}
                    onChange={(e) => setCustomExAddToWorkout(e.target.checked)}
                    className="accent-white"
                  />
                  Já incluir no treino selecionado ({activeCode || '—'})
                </label>

                <button
                  type="submit"
                  className="w-full py-1.5 rounded-md bg-white text-black text-xs font-medium hover:bg-zinc-200"
                >
                  Salvar no Banco de Exercícios
                </button>
              </form>
            )}

            {/* Busca e Filtro de Equipamento */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar exercício (ex: supino, agachamento)..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                aria-label="Filtrar por equipamento"
                value={equipmentFilter}
                onChange={(e) => setEquipmentFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-white"
              >
                <option value="ALL">Equipamento: Todos</option>
                {EQUIPMENT_TYPES.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>

            {/* Pills de Grupo Muscular */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setMuscleFilter('ALL')}
                className={`shrink-0 px-2.5 py-1 rounded-full border font-mono text-[11px] transition-colors ${
                  muscleFilter === 'ALL'
                    ? 'bg-white text-black border-white font-bold'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-600'
                }`}
              >
                Todos
              </button>
              {availableMuscles.map((muscle) => (
                <button
                  key={muscle}
                  type="button"
                  onClick={() => setMuscleFilter(muscle)}
                  className={`shrink-0 px-2.5 py-1 rounded-full border font-mono text-[11px] transition-colors ${
                    muscleFilter === muscle
                      ? 'bg-white text-black border-white font-bold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  {muscle}
                </button>
              ))}
            </div>

            {/* Lista de Exercícios */}
            <div className="max-h-[540px] overflow-y-auto space-y-1.5 pr-1">
              {filteredCatalog.length === 0 ? (
                <div className="border border-dashed border-zinc-800 rounded-lg p-6 text-center space-y-2">
                  <p className="text-xs text-zinc-400">
                    Nenhum exercício encontrado para esse filtro.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomExForm(true);
                      if (searchQuery.trim()) {
                        setCustomExName(searchQuery.trim());
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white text-black text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Criar &ldquo;{searchQuery || 'Exercício Personalizado'}&rdquo;
                  </button>
                </div>
              ) : (
                filteredCatalog.map((item) => {
                  const countInWorkout =
                    activeCatalogCount.get(item.id) ??
                    activeCatalogCount.get(normalizeSearchText(item.name)) ??
                    0;

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 border border-zinc-800/80 bg-zinc-950 rounded-lg px-3 py-2 hover:border-zinc-700 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-white truncate">
                            {item.name}
                          </span>
                          {!item.isSystem && (
                            <span className="font-mono text-[9px] px-1 py-0.5 rounded border border-zinc-700 text-zinc-300">
                              CUSTOM
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-zinc-500 truncate mt-0.5">
                          {item.muscleGroup} • {item.equipment} •{' '}
                          {item.defaultSets}x{item.defaultReps}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!activeWorkout}
                        onClick={() => handleAddFromCatalog(item)}
                        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-mono text-[11px] transition-colors disabled:opacity-40 ${
                          countInWorkout > 0
                            ? 'border border-zinc-600 bg-zinc-900 text-white hover:border-white'
                            : 'bg-white text-black font-medium hover:bg-zinc-200'
                        }`}
                      >
                        <Plus className="w-3 h-3" />
                        {countInWorkout > 0
                          ? `Na ficha (${countInWorkout})`
                          : 'Adicionar'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
