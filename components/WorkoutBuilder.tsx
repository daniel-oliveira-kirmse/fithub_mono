'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  CopyPlus,
  PlayCircle,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Split,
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
  MAX_NAME_LENGTH,
  MAX_REPS,
  MAX_SETS,
  MAX_SUBTITLE_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_WEIGHT_KG,
  generateSecureCustomExerciseId,
  sanitizeTextField,
} from '@/lib/security';
import {
  DAYS_OF_WEEK,
  type DayOfWeekKey,
  type ExerciseDefinition,
  REST_CODE,
  WEEK_DAYS_MON_FIRST,
  WORKOUT_PRESETS,
  type WeeklyPlan,
  type WorkoutsMap,
  buildPrepLabel,
  buildValidLabel,
  buildWarmupLabel,
  cloneWeeklyPlan,
  createEmptyWeeklyPlan,
  createExerciseFromCatalog,
  createWeeklyPlanFromPreset,
  ensureRestWorkout,
  generateUniquePlanId,
  getNextAvailableWorkoutCode,
  getOrderedWorkoutCodes,
  normalizeWorkoutCode,
  sanitizeNonNegativeNumber,
  sanitizeRestSeconds,
} from '@/lib/workout-data';

interface WorkoutBuilderProps {
  plans: WeeklyPlan[];
  activePlanId: string;
  weights: Record<string, number>;
  catalog: ExerciseCatalogItem[];
  initialSelectedDayKey?: DayOfWeekKey;
  onSelectActivePlan: (planId: string) => void;
  onUpdatePlan: (
    updatedPlan: WeeklyPlan,
    updatedWeights?: Record<string, number>
  ) => void;
  onCreatePlan: (newPlan: WeeklyPlan, activate: boolean) => void;
  onDeletePlan: (planId: string) => void;
  onCreateCustomCatalogExercise: (item: ExerciseCatalogItem) => void;
  onGoToImporter: () => void;
  onOpenSharePlan?: (planId: string) => void;
  onPreviewExerciseVideo?: (item: {
    catalogId?: string;
    name: string;
    muscleGroup: string;
    equipment?: string;
  }) => void;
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

function DayCodeRenamer({
  currentCode,
  onRename,
}: {
  currentCode: string;
  onRename: (nextCode: string) => void;
}) {
  const [draft, setDraft] = useState(currentCode);

  const commit = () => {
    const cleaned = normalizeWorkoutCode(draft);
    if (cleaned && cleaned !== currentCode) {
      onRename(cleaned);
    } else {
      setDraft(currentCode);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="text"
        maxLength={16}
        aria-label="Sigla do treino do dia"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
        onBlur={commit}
        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold uppercase text-white focus:outline-none focus:border-white"
      />
      {normalizeWorkoutCode(draft) !== currentCode && (
        <button
          type="button"
          onClick={commit}
          title="Aplicar sigla"
          className="px-2 py-1.5 rounded-lg bg-white text-black font-mono text-[10px] font-bold shrink-0"
        >
          OK
        </button>
      )}
    </div>
  );
}

export default function WorkoutBuilder({
  plans,
  activePlanId,
  weights,
  catalog,
  initialSelectedDayKey,
  onSelectActivePlan,
  onUpdatePlan,
  onCreatePlan,
  onDeletePlan,
  onCreateCustomCatalogExercise,
  onGoToImporter,
  onOpenSharePlan,
  onPreviewExerciseVideo,
}: WorkoutBuilderProps) {
  const [viewingPlanId, setViewingPlanId] = useState<string>(activePlanId);
  const effectivePlan = useMemo(
    () =>
      plans.find((p) => p.id === viewingPlanId) ??
      plans.find((p) => p.id === activePlanId) ??
      plans[0],
    [plans, viewingPlanId, activePlanId]
  );

  const [selectedDayKey, setSelectedDayKey] = useState<DayOfWeekKey>(
    initialSelectedDayKey ?? '1'
  );

  // Criar Novo Treino Semanal
  const [showNewPlanForm, setShowNewPlanForm] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanDesc, setNewPlanDesc] = useState('');
  const [newPlanStarter, setNewPlanStarter] = useState<string>('scratch');
  const [confirmDeletePlanId, setConfirmDeletePlanId] = useState<string | null>(
    null
  );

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
  const [customExRest, setCustomExRest] = useState('90');
  const [customExAddToDay, setCustomExAddToDay] = useState(true);

  const [builderFeedback, setBuilderFeedback] = useState<string | null>(null);

  const notifyBuilder = (msg: string) => {
    setBuilderFeedback(msg);
    window.setTimeout(() => {
      setBuilderFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const selectedDayInfo =
    DAYS_OF_WEEK.find((d) => d.key === selectedDayKey) ?? DAYS_OF_WEEK[1];

  const orderedCodes = useMemo(
    () =>
      effectivePlan
        ? getOrderedWorkoutCodes(effectivePlan.workouts, false)
        : [],
    [effectivePlan]
  );

  const currentDayCode = effectivePlan
    ? effectivePlan.schedule[selectedDayKey] ?? REST_CODE
    : REST_CODE;
  const isDayRest = currentDayCode === REST_CODE;
  const activeDayWorkout =
    !isDayRest && effectivePlan
      ? effectivePlan.workouts[currentDayCode]
      : undefined;

  // Outros dias da mesma semana que compartilham este mesmo código de treino
  const sharedWithDays = useMemo(() => {
    if (!effectivePlan || isDayRest) return [];
    return WEEK_DAYS_MON_FIRST.filter(
      (d) =>
        d.key !== selectedDayKey &&
        effectivePlan.schedule[d.key] === currentDayCode
    );
  }, [effectivePlan, isDayRest, selectedDayKey, currentDayCode]);

  // Métricas do Treino Semanal visualizado
  const planMetrics = useMemo(() => {
    if (!effectivePlan) {
      return { trainingDays: 0, restDays: 7, weeklyExercises: 0 };
    }
    let trainingDays = 0;
    let restDays = 0;
    let weeklyExercises = 0;
    for (const day of WEEK_DAYS_MON_FIRST) {
      const code = effectivePlan.schedule[day.key] ?? REST_CODE;
      if (code === REST_CODE) {
        restDays += 1;
      } else {
        trainingDays += 1;
        weeklyExercises += effectivePlan.workouts[code]?.exercises.length ?? 0;
      }
    }
    return { trainingDays, restDays, weeklyExercises };
  }, [effectivePlan]);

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

  // Quantidade de cada exercício do catálogo já presente no dia selecionado
  const dayCatalogCount = useMemo(() => {
    const map = new Map<string, number>();
    if (!activeDayWorkout) return map;
    for (const ex of activeDayWorkout.exercises) {
      const key = ex.catalogId ?? normalizeSearchText(ex.name);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [activeDayWorkout]);

  if (!effectivePlan) return null;

  // ================= AÇÕES DE TREINO SEMANAL =================

  const handleCreateNewPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const existingIds = new Set(plans.map((p) => p.id));
    const finalName = newPlanName.trim() || 'Novo Treino Semanal';

    let created: WeeklyPlan;
    if (newPlanStarter === 'scratch') {
      created = createEmptyWeeklyPlan(finalName, newPlanDesc, existingIds);
    } else {
      const preset =
        WORKOUT_PRESETS.find((p) => p.id === newPlanStarter) ??
        WORKOUT_PRESETS[0];
      created = createWeeklyPlanFromPreset(preset, existingIds, finalName);
      if (newPlanDesc.trim()) {
        created.description = newPlanDesc.trim();
      }
    }

    onCreatePlan(created, true);
    setViewingPlanId(created.id);
    setSelectedDayKey('1'); // Segunda-feira
    setShowNewPlanForm(false);
    setNewPlanName('');
    setNewPlanDesc('');
    setNewPlanStarter('scratch');
    notifyBuilder(
      `Treino semanal "${created.name}" criado e ativado! Configure os dias abaixo.`
    );
  };

  const handleDuplicateCurrentPlan = () => {
    const existingIds = new Set(plans.map((p) => p.id));
    const cloned = cloneWeeklyPlan(effectivePlan);
    const nextName = `${effectivePlan.name} (Cópia)`;
    const nextId = generateUniquePlanId(nextName, existingIds);

    // Garante IDs únicos de exercício para não colidir cargas com o plano original
    const newWeights: Record<string, number> = { ...weights };
    const remappedWorkouts: WorkoutsMap = {};
    for (const [code, def] of Object.entries(cloned.workouts)) {
      if (code === REST_CODE) {
        remappedWorkouts[code] = def;
        continue;
      }
      remappedWorkouts[code] = {
        ...def,
        exercises: def.exercises.map((ex, idx) => {
          const newExId = `${nextId}-${slugifyText(code)}-${slugifyText(ex.catalogId ?? ex.name)}-${idx + 1}`;
          newWeights[newExId] = sanitizeNonNegativeNumber(
            weights[ex.id] ?? ex.defaultKg,
            ex.defaultKg
          );
          return {
            ...ex,
            id: newExId,
            defaultKg: newWeights[newExId],
          };
        }),
      };
    }

    const duplicatedPlan: WeeklyPlan = {
      ...cloned,
      id: nextId,
      name: nextName,
      workouts: ensureRestWorkout(remappedWorkouts),
      createdAt: new Date().toISOString(),
    };

    onCreatePlan(duplicatedPlan, true);
    setViewingPlanId(duplicatedPlan.id);
    notifyBuilder(`Treino semanal duplicado como "${nextName}".`);
  };

  const handleDeleteCurrentPlan = () => {
    if (plans.length <= 1) return;
    if (confirmDeletePlanId !== effectivePlan.id) {
      setConfirmDeletePlanId(effectivePlan.id);
      return;
    }
    const deletedName = effectivePlan.name;
    const remaining = plans.filter((p) => p.id !== effectivePlan.id);
    onDeletePlan(effectivePlan.id);
    setViewingPlanId(remaining[0].id);
    setConfirmDeletePlanId(null);
    notifyBuilder(`Treino semanal "${deletedName}" excluído.`);
  };

  const handlePlanMetaChange = (field: 'name' | 'description', val: string) => {
    onUpdatePlan({
      ...effectivePlan,
      [field]: val,
    });
  };

  // ================= AÇÕES DO DIA DENTRO DO TREINO SEMANAL =================

  const handleSetDayAsRest = () => {
    onUpdatePlan({
      ...effectivePlan,
      schedule: {
        ...effectivePlan.schedule,
        [selectedDayKey]: REST_CODE,
      },
    });
    notifyBuilder(
      `${selectedDayInfo.full} definido como Descanso dentro de "${effectivePlan.name}".`
    );
  };

  const handleCreateOrSwitchDayToTraining = (forceNewCode?: boolean) => {
    if (!forceNewCode && orderedCodes.length > 0 && isDayRest) {
      // Se já existir treino com nome livre ou próximo código, cria uma divisão nova limpa para o dia
    }
    const nextCode = getNextAvailableWorkoutCode(effectivePlan.workouts);
    const nextWorkouts = ensureRestWorkout({
      ...effectivePlan.workouts,
      [nextCode]: {
        code: nextCode,
        title: nextCode.length <= 2 ? `TREINO ${nextCode}` : nextCode,
        subtitle: `Treino de ${selectedDayInfo.full}`,
        exercises: [],
      },
    });
    onUpdatePlan({
      ...effectivePlan,
      workouts: nextWorkouts,
      schedule: {
        ...effectivePlan.schedule,
        [selectedDayKey]: nextCode,
      },
    });
    notifyBuilder(
      `Treino ${nextCode} criado para ${selectedDayInfo.full}. Adicione os exercícios ao lado.`
    );
  };

  const handleAssignExistingCodeToDay = (code: string) => {
    if (!effectivePlan.workouts[code] && code !== REST_CODE) return;
    onUpdatePlan({
      ...effectivePlan,
      schedule: {
        ...effectivePlan.schedule,
        [selectedDayKey]: code,
      },
    });
  };

  const handleRenameDayWorkoutCode = (nextRawCode: string) => {
    if (!activeDayWorkout) return;
    const nextCode = normalizeWorkoutCode(nextRawCode);
    if (!nextCode || nextCode === REST_CODE || nextCode === activeDayWorkout.code) {
      return;
    }
    if (effectivePlan.workouts[nextCode]) {
      // Se já existe esse código, apenas vincula este dia a ele com feedback
      handleAssignExistingCodeToDay(nextCode);
      notifyBuilder(
        `${selectedDayInfo.short} agora usa o treino ${nextCode} existente nesta semana.`
      );
      return;
    }

    const oldCode = activeDayWorkout.code;
    const nextWorkouts: WorkoutsMap = {};
    for (const [k, def] of Object.entries(effectivePlan.workouts)) {
      if (k === oldCode) {
        nextWorkouts[nextCode] = {
          ...def,
          code: nextCode,
        };
      } else {
        nextWorkouts[k] = def;
      }
    }

    const nextSchedule = { ...effectivePlan.schedule };
    for (const day of DAYS_OF_WEEK) {
      if (nextSchedule[day.key] === oldCode) {
        nextSchedule[day.key] = nextCode;
      }
    }

    onUpdatePlan({
      ...effectivePlan,
      workouts: ensureRestWorkout(nextWorkouts),
      schedule: nextSchedule,
    });
    notifyBuilder(`Sigla alterada de ${oldCode} para ${nextCode}.`);
  };

  const handleMakeDayWorkoutExclusive = () => {
    if (!activeDayWorkout) return;
    let candidate = `${activeDayWorkout.code}-2`.slice(0, 16);
    let idx = 2;
    while (effectivePlan.workouts[candidate]) {
      idx += 1;
      candidate = `${activeDayWorkout.code}-${idx}`.slice(0, 16);
    }

    const usedIds = new Set<string>();
    const nextWeights = { ...weights };
    const clonedExercises: ExerciseDefinition[] = activeDayWorkout.exercises.map(
      (ex) => {
        const base = `${slugifyText(effectivePlan.id)}-${slugifyText(candidate)}-${slugifyText(ex.catalogId ?? ex.name)}`;
        let unique = base;
        let n = 2;
        while (usedIds.has(unique)) {
          unique = `${base}-${n}`;
          n += 1;
        }
        usedIds.add(unique);
        const w = sanitizeNonNegativeNumber(weights[ex.id] ?? ex.defaultKg, 20);
        nextWeights[unique] = w;
        return {
          ...ex,
          id: unique,
          defaultKg: w,
        };
      }
    );

    const nextWorkouts = ensureRestWorkout({
      ...effectivePlan.workouts,
      [candidate]: {
        code: candidate,
        title: `${activeDayWorkout.title} (${selectedDayInfo.short})`,
        subtitle: activeDayWorkout.subtitle,
        exercises: clonedExercises,
      },
    });

    onUpdatePlan(
      {
        ...effectivePlan,
        workouts: nextWorkouts,
        schedule: {
          ...effectivePlan.schedule,
          [selectedDayKey]: candidate,
        },
      },
      nextWeights
    );
    notifyBuilder(
      `${selectedDayInfo.full} agora tem treino exclusivo (${candidate}).`
    );
  };

  const handleDayWorkoutMetaChange = (
    field: 'title' | 'subtitle',
    value: string
  ) => {
    if (!activeDayWorkout) return;
    onUpdatePlan({
      ...effectivePlan,
      workouts: {
        ...effectivePlan.workouts,
        [activeDayWorkout.code]: {
          ...activeDayWorkout,
          [field]: value,
        },
      },
    });
  };

  // ================= AÇÕES DE EXERCÍCIOS NO DIA =================

  const handleAddFromCatalog = (
    item: ExerciseCatalogItem,
    restSecondsOverride?: number
  ) => {
    let targetWorkout = activeDayWorkout;
    let basePlan = effectivePlan;

    // Se o dia estava como Descanso, cria automaticamente um treino para este dia ao clicar em Adicionar
    if (!targetWorkout) {
      const nextCode = getNextAvailableWorkoutCode(effectivePlan.workouts);
      const newDef = {
        code: nextCode,
        title: nextCode.length <= 2 ? `TREINO ${nextCode}` : nextCode,
        subtitle: `Treino de ${selectedDayInfo.full}`,
        exercises: [],
      };
      basePlan = {
        ...effectivePlan,
        workouts: ensureRestWorkout({
          ...effectivePlan.workouts,
          [nextCode]: newDef,
        }),
        schedule: {
          ...effectivePlan.schedule,
          [selectedDayKey]: nextCode,
        },
      };
      targetWorkout = newDef;
    }

    const existingIds = new Set(
      plans.flatMap((p) =>
        Object.values(p.workouts).flatMap((w) => w.exercises.map((e) => e.id))
      )
    );
    const createdExercise = createExerciseFromCatalog(
      `${basePlan.id}-${targetWorkout.code}`,
      item,
      existingIds,
      20
    );
    const newExercise: ExerciseDefinition =
      restSecondsOverride !== undefined
        ? {
            ...createdExercise,
            restSeconds: sanitizeRestSeconds(restSecondsOverride, 90),
          }
        : createdExercise;

    const nextWorkouts: WorkoutsMap = {
      ...basePlan.workouts,
      [targetWorkout.code]: {
        ...targetWorkout,
        exercises: [...targetWorkout.exercises, newExercise],
      },
    };
    const nextWeights = {
      ...weights,
      [newExercise.id]: newExercise.defaultKg,
    };

    onUpdatePlan(
      {
        ...basePlan,
        workouts: nextWorkouts,
      },
      nextWeights
    );
    notifyBuilder(
      `"${item.name}" adicionado em ${selectedDayInfo.short} (${targetWorkout.code}).`
    );
  };

  const handleRemoveExercise = (exerciseId: string) => {
    if (!activeDayWorkout) return;
    onUpdatePlan({
      ...effectivePlan,
      workouts: {
        ...effectivePlan.workouts,
        [activeDayWorkout.code]: {
          ...activeDayWorkout,
          exercises: activeDayWorkout.exercises.filter(
            (e) => e.id !== exerciseId
          ),
        },
      },
    });
  };

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    if (!activeDayWorkout) return;
    const target = index + direction;
    if (target < 0 || target >= activeDayWorkout.exercises.length) return;
    const list = [...activeDayWorkout.exercises];
    const [moved] = list.splice(index, 1);
    list.splice(target, 0, moved);
    onUpdatePlan({
      ...effectivePlan,
      workouts: {
        ...effectivePlan.workouts,
        [activeDayWorkout.code]: {
          ...activeDayWorkout,
          exercises: list,
        },
      },
    });
  };

  const handleExerciseFieldChange = (
    exerciseId: string,
    patch: {
      sets?: number;
      reps?: number;
      defaultKg?: number;
      restSeconds?: number;
      warmupPct?: number | null;
      prepPct?: number | null;
    }
  ) => {
    if (!activeDayWorkout) return;
    let nextWeights: Record<string, number> | undefined;

    const updatedExercises = activeDayWorkout.exercises.map((ex) => {
      if (ex.id !== exerciseId) return ex;
      const sets =
        patch.sets !== undefined
          ? Math.min(
              MAX_SETS,
              Math.max(1, sanitizeNonNegativeNumber(patch.sets, ex.sets, true))
            )
          : ex.sets;
      const reps =
        patch.reps !== undefined
          ? Math.min(
              MAX_REPS,
              Math.max(1, sanitizeNonNegativeNumber(patch.reps, ex.reps, true))
            )
          : ex.reps;
      const defaultKg =
        patch.defaultKg !== undefined
          ? Math.min(
              MAX_WEIGHT_KG,
              sanitizeNonNegativeNumber(patch.defaultKg, ex.defaultKg)
            )
          : ex.defaultKg;
      const restSeconds =
        patch.restSeconds !== undefined
          ? sanitizeRestSeconds(patch.restSeconds, ex.restSeconds ?? 90)
          : ex.restSeconds ?? 90;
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
        restSeconds,
        warmupPct,
        prepPct,
        warmupLabel: buildWarmupLabel(warmupPct),
        prepLabel: buildPrepLabel(prepPct),
        validLabel: buildValidLabel(sets, reps),
      };
    });

    onUpdatePlan(
      {
        ...effectivePlan,
        workouts: {
          ...effectivePlan.workouts,
          [activeDayWorkout.code]: {
            ...activeDayWorkout,
            exercises: updatedExercises,
          },
        },
      },
      nextWeights
    );
  };

  const handleCreateCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = sanitizeTextField(customExName, MAX_NAME_LENGTH, '');
    if (!trimmedName) return;

    const existingCatalogIds = new Set(catalog.map((c) => c.id));
    let uniqueId = generateSecureCustomExerciseId();
    while (existingCatalogIds.has(uniqueId)) {
      uniqueId = generateSecureCustomExerciseId();
    }

    const newItem: ExerciseCatalogItem = {
      id: uniqueId,
      name: trimmedName,
      muscleGroup: customExMuscle,
      equipment: customExEquipment,
      defaultSets: Math.min(
        MAX_SETS,
        Math.max(1, sanitizeNonNegativeNumber(customExSets, 3, true))
      ),
      defaultReps: Math.min(
        MAX_REPS,
        Math.max(1, sanitizeNonNegativeNumber(customExReps, 10, true))
      ),
      defaultWarmupPct: null,
      defaultPrepPct: null,
      isSystem: false,
    };

    onCreateCustomCatalogExercise(newItem);
    if (customExAddToDay) {
      handleAddFromCatalog(
        newItem,
        sanitizeRestSeconds(customExRest, 90)
      );
    } else {
      notifyBuilder(`"${trimmedName}" salvo na base de exercícios.`);
    }

    setCustomExName('');
    setShowCustomExForm(false);
  };

  const isViewingActive = effectivePlan.id === activePlanId;

  return (
    <div className="space-y-5">
      {/* BLOCO 1: Seletor de Treinos Semanais + Criar Novo Treino Semanal */}
      <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-white" />
              <h2 className="text-base font-semibold text-white">
                Meus Treinos Semanais
              </h2>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Cada Treino Semanal reúne os treinos de cada dia, descansos,
              exercícios e cargas. Crie quantos treinos semanais quiser ou
              importe do Notion/CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewPlanForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Treino Semanal
            </button>

            <button
              type="button"
              onClick={onGoToImporter}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-white hover:border-white transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar .MD / .CSV
            </button>
          </div>
        </div>

        {/* Cartões dos Treinos Semanais existentes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {plans.map((plan) => {
            const isSelected = plan.id === effectivePlan.id;
            const isActive = plan.id === activePlanId;
            const codes = getOrderedWorkoutCodes(plan.workouts, false);
            const trainingCount = WEEK_DAYS_MON_FIRST.filter(
              (d) => (plan.schedule[d.key] ?? REST_CODE) !== REST_CODE
            ).length;

            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => {
                  setViewingPlanId(plan.id);
                  setConfirmDeletePlanId(null);
                }}
                className={`text-left border rounded-xl p-3.5 transition-all space-y-2 ${
                  isSelected
                    ? 'border-white bg-black'
                    : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-white truncate">
                    {plan.name}
                  </span>
                  {isActive && (
                    <span className="shrink-0 font-mono text-[10px] px-2 py-0.5 rounded bg-white text-black font-bold">
                      ATIVO
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-zinc-400 truncate">
                  {plan.description || 'Treino semanal personalizado'}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-800/80 font-mono text-[10px] text-zinc-400">
                  <span className="truncate">
                    {codes.length > 0 ? codes.join(' • ') : 'Sem divisões'}
                  </span>
                  <span className="shrink-0 text-zinc-300">
                    {trainingCount}T / {7 - trainingCount}D
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Formulário inline: Criar Novo Treino Semanal */}
        {showNewPlanForm && (
          <form
            onSubmit={handleCreateNewPlan}
            className="border border-zinc-700 bg-black rounded-xl p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-white" />
                <span className="font-mono text-xs uppercase tracking-wider text-white font-semibold">
                  Criar Novo Treino Semanal
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPlanForm(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                  Nome do Treino Semanal *
                </label>
                <input
                  type="text"
                  required
                  maxLength={MAX_TITLE_LENGTH}
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                  placeholder="Ex: Treino Hipertrofia PPL, Ficha da Ana"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                  Objetivo / Descrição
                </label>
                <input
                  type="text"
                  maxLength={MAX_SUBTITLE_LENGTH}
                  value={newPlanDesc}
                  onChange={(e) => setNewPlanDesc(e.target.value)}
                  placeholder="Ex: 5 dias de treino + 2 descansos"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono uppercase text-zinc-400">
                Como deseja começar?
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setNewPlanStarter('scratch')}
                  className={`text-left border rounded-lg p-2.5 transition-colors ${
                    newPlanStarter === 'scratch'
                      ? 'border-white bg-zinc-900'
                      : 'border-zinc-800 bg-zinc-950 hover:border-zinc-600'
                  }`}
                >
                  <div className="text-xs font-semibold text-white">
                    Montar do Zero (Dia a Dia)
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Escolha dia por dia seus treinos, descansos e cargas.
                  </div>
                </button>

                {WORKOUT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setNewPlanStarter(preset.id)}
                    className={`text-left border rounded-lg p-2.5 transition-colors ${
                      newPlanStarter === preset.id
                        ? 'border-white bg-zinc-900'
                        : 'border-zinc-800 bg-zinc-950 hover:border-zinc-600'
                    }`}
                  >
                    <div className="text-xs font-semibold text-white">
                      {preset.name}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2">
                      {preset.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewPlanForm(false)}
                className="px-3 py-2 rounded-lg border border-zinc-800 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200"
              >
                <Check className="w-3.5 h-3.5" />
                Criar Treino Semanal
              </button>
            </div>
          </form>
        )}
      </div>

      {/* BLOCO 2: Container Unificado do Treino Semanal Selecionado */}
      <div className="border border-zinc-700 bg-zinc-950 rounded-xl p-5 space-y-5">
        {/* Cabeçalho do Treino Semanal */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-zinc-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                Treino Semanal Selecionado
              </label>
              <input
                type="text"
                maxLength={MAX_TITLE_LENGTH}
                value={effectivePlan.name}
                onChange={(e) => handlePlanMetaChange('name', e.target.value)}
                className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                Descrição / Divisão
              </label>
              <input
                type="text"
                maxLength={MAX_SUBTITLE_LENGTH}
                value={effectivePlan.description}
                onChange={(e) =>
                  handlePlanMetaChange('description', e.target.value)
                }
                className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-black text-zinc-300">
              {planMetrics.trainingDays} treinos •{' '}
              {planMetrics.restDays === 0
                ? 'sem descanso'
                : `${planMetrics.restDays} descanso${planMetrics.restDays > 1 ? 's' : ''}`}{' '}
              • {planMetrics.weeklyExercises} ex.
            </span>

            {isViewingActive ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-black font-mono text-[11px] font-bold">
                <Check className="w-3.5 h-3.5" />
                ATIVO NO TREINO DIÁRIO
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onSelectActivePlan(effectivePlan.id);
                  notifyBuilder(
                    `"${effectivePlan.name}" agora é o seu Treino Semanal ativo!`
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white bg-white text-black font-mono text-[11px] font-bold hover:bg-zinc-200 transition-colors"
              >
                Ativar este Semanal
              </button>
            )}

            {onOpenSharePlan && (
              <button
                type="button"
                onClick={() => onOpenSharePlan(effectivePlan.id)}
                title="Compartilhar este treino semanal por Link ou QR Code"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900 text-xs text-white hover:border-white transition-colors"
              >
                <QrCode className="w-3.5 h-3.5" />
                Compartilhar / QR
              </button>
            )}

            <button
              type="button"
              onClick={handleDuplicateCurrentPlan}
              title="Duplicar este treino semanal"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-black text-xs text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              Duplicar
            </button>

            <button
              type="button"
              disabled={plans.length <= 1}
              onClick={handleDeleteCurrentPlan}
              onBlur={() => setConfirmDeletePlanId(null)}
              title={
                plans.length <= 1
                  ? 'Você precisa manter ao menos 1 treino semanal'
                  : 'Excluir este treino semanal'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors disabled:opacity-35 ${
                confirmDeletePlanId === effectivePlan.id
                  ? 'border-white bg-white text-black font-medium'
                  : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-600 hover:text-white'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmDeletePlanId === effectivePlan.id
                ? 'Confirmar'
                : 'Excluir'}
            </button>
          </div>
        </div>

        {/* Os 7 dias DENTRO deste Treino Semanal (SEG a DOM) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              Dias dentro de &ldquo;{effectivePlan.name}&rdquo; — clique em um
              dia para montar ou editar
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {WEEK_DAYS_MON_FIRST.map((day) => {
              const code = effectivePlan.schedule[day.key] ?? REST_CODE;
              const isRest = code === REST_CODE;
              const def = effectivePlan.workouts[code];
              const isSelected = day.key === selectedDayKey;
              const exCount = def?.exercises.length ?? 0;

              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setSelectedDayKey(day.key)}
                  className={`flex flex-col justify-between text-left p-3 rounded-xl border transition-all min-h-[104px] ${
                    isSelected
                      ? 'bg-white text-black border-white'
                      : isRest
                        ? 'bg-black/50 text-zinc-400 border-zinc-800/80 hover:border-zinc-600'
                        : 'bg-black text-white border-zinc-800 hover:border-zinc-500'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span className="font-mono text-xs font-bold">
                      {day.short}
                    </span>
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold truncate max-w-[78px] ${
                        isSelected
                          ? 'bg-black text-white'
                          : isRest
                            ? 'bg-zinc-900 text-zinc-500 border border-zinc-800'
                            : 'bg-zinc-900 text-white border border-zinc-700'
                      }`}
                    >
                      {code}
                    </span>
                  </div>

                  <div className="my-1.5">
                    <div
                      className={`text-xs font-semibold truncate ${
                        isSelected
                          ? 'text-black'
                          : isRest
                            ? 'text-zinc-500'
                            : 'text-white'
                      }`}
                    >
                      {isRest ? 'Descanso' : def?.title ?? code}
                    </div>
                    <div
                      className={`text-[10px] truncate ${
                        isSelected ? 'text-black/70' : 'text-zinc-500'
                      }`}
                    >
                      {isRest
                        ? 'Recuperação'
                        : def?.subtitle || 'Personalizado'}
                    </div>
                  </div>

                  <div
                    className={`font-mono text-[10px] ${
                      isSelected ? 'text-black/80 font-semibold' : 'text-zinc-500'
                    }`}
                  >
                    {isRest ? 'Folga programada' : `${exCount} exercício(s)`}
                  </div>
                </button>
              );
            })}
          </div>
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

        {/* Editor do Dia Selecionado DENTRO do Treino Semanal */}
        <div className="border border-zinc-800 bg-black rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white text-black">
                  {selectedDayInfo.full}
                </span>
                <span className="font-mono text-xs text-zinc-400">
                  dentro de &ldquo;{effectivePlan.name}&rdquo;
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                {isDayRest
                  ? 'Este dia está configurado como Descanso. Você pode mantê-lo livre ou ativar um treino.'
                  : 'Configure os exercícios, séries, repetições, descansos em segundos e cargas deste dia.'}
              </p>
            </div>

            {/* Switch Dia de Treino | Dia de Descanso */}
            <div className="inline-flex p-1 rounded-lg border border-zinc-800 bg-zinc-950 self-start">
              <button
                type="button"
                onClick={() => {
                  if (isDayRest) {
                    handleCreateOrSwitchDayToTraining(true);
                  }
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  !isDayRest
                    ? 'bg-white text-black font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Dia de Treino
              </button>
              <button
                type="button"
                onClick={handleSetDayAsRest}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  isDayRest
                    ? 'bg-white text-black font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Dia de Descanso
              </button>
            </div>
          </div>

          {isDayRest || !activeDayWorkout ? (
            <div className="border border-dashed border-zinc-800 rounded-xl p-8 text-center space-y-4">
              <div className="w-10 h-10 rounded-full border border-zinc-800 bg-zinc-950 mx-auto flex items-center justify-center">
                <Clock className="w-5 h-5 text-zinc-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white">
                  {selectedDayInfo.full} é Dia de Descanso (REST)
                </h3>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Deseja adicionar treino neste dia dentro de &ldquo;
                  {effectivePlan.name}&rdquo;? Crie uma divisão nova ou repita
                  um treino já existente da semana.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleCreateOrSwitchDayToTraining(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Criar Treino para {selectedDayInfo.short}
                </button>

                {orderedCodes.length > 0 && (
                  <select
                    aria-label={`Repetir treino em ${selectedDayInfo.full}`}
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAssignExistingCodeToDay(e.target.value);
                      }
                    }}
                    className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-white"
                  >
                    <option value="">
                      Ou repetir treino desta semana...
                    </option>
                    {orderedCodes.map((code) => (
                      <option key={code} value={code}>
                        {code} — {effectivePlan.workouts[code]?.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Metadados do treino do dia + compartilhamento */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-zinc-500 mb-1">
                    Sigla do Dia
                  </label>
                  <DayCodeRenamer
                    key={`${effectivePlan.id}-${selectedDayKey}-${activeDayWorkout.code}`}
                    currentCode={activeDayWorkout.code}
                    onRename={handleRenameDayWorkoutCode}
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block font-mono text-[10px] uppercase text-zinc-500 mb-1">
                    Nome do Treino
                  </label>
                  <input
                    type="text"
                    maxLength={MAX_TITLE_LENGTH}
                    value={activeDayWorkout.title}
                    onChange={(e) =>
                      handleDayWorkoutMetaChange('title', e.target.value)
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-white"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block font-mono text-[10px] uppercase text-zinc-500 mb-1">
                    Foco / Grupos do Dia
                  </label>
                  <input
                    type="text"
                    maxLength={MAX_SUBTITLE_LENGTH}
                    value={activeDayWorkout.subtitle}
                    onChange={(e) =>
                      handleDayWorkoutMetaChange('subtitle', e.target.value)
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-white"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block font-mono text-[10px] uppercase text-zinc-500 mb-1">
                    Divisão neste dia
                  </label>
                  <select
                    aria-label="Trocar divisão deste dia"
                    value={activeDayWorkout.code}
                    onChange={(e) =>
                      handleAssignExistingCodeToDay(e.target.value)
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-xs text-white focus:outline-none focus:border-white"
                  >
                    {orderedCodes.map((code) => (
                      <option key={code} value={code}>
                        {code} ({effectivePlan.workouts[code]?.exercises.length ?? 0} ex.)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {sharedWithDays.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs">
                  <span className="font-mono text-[11px] text-zinc-400">
                    O treino <strong className="text-white">{activeDayWorkout.code}</strong>{' '}
                    também é usado em:{' '}
                    <strong className="text-white">
                      {sharedWithDays.map((d) => d.short).join(', ')}
                    </strong>
                    .
                  </span>
                  <button
                    type="button"
                    onClick={handleMakeDayWorkoutExclusive}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-700 bg-black font-mono text-[11px] text-white hover:border-white transition-colors"
                  >
                    <Split className="w-3 h-3" />
                    Tornar exclusivo de {selectedDayInfo.short}
                  </button>
                </div>
              )}

              {/* 2 Colunas: Esquerda Exercícios do Dia | Direita Banco de Exercícios */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
                {/* Coluna Esquerda: Exercícios do Dia */}
                <div className="lg:col-span-7 border border-zinc-800 bg-zinc-950 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">
                      Exercícios de {selectedDayInfo.full} (
                      {activeDayWorkout.code})
                    </h3>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {activeDayWorkout.exercises.length} exercício(s)
                    </span>
                  </div>

                  {activeDayWorkout.exercises.length === 0 ? (
                    <div className="border border-dashed border-zinc-800 rounded-xl p-8 text-center space-y-2">
                      <BookOpen className="w-6 h-6 text-zinc-500 mx-auto" />
                      <p className="text-xs font-medium text-white">
                        Nenhum exercício adicionado para {selectedDayInfo.short}.
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        Clique em &ldquo;+ Adicionar&rdquo; no Banco de
                        Exercícios ao lado para montar este dia.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeDayWorkout.exercises.map((ex, idx) => {
                        const currentKg = sanitizeNonNegativeNumber(
                          weights[ex.id] ?? ex.defaultKg,
                          ex.defaultKg
                        );
                        const restSec = sanitizeRestSeconds(
                          ex.restSeconds,
                          90
                        );

                        return (
                          <div
                            key={ex.id}
                            className="border border-zinc-800 bg-black rounded-lg p-3 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                                    #{idx + 1}
                                  </span>
                                  {onPreviewExerciseVideo ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onPreviewExerciseVideo({
                                          catalogId: ex.catalogId,
                                          name: ex.name,
                                          muscleGroup: ex.muscleGroup,
                                          equipment: ex.equipment,
                                        })
                                      }
                                      title={`Ver vídeo e execução de ${ex.name}`}
                                      className="text-sm font-medium text-white hover:underline truncate text-left inline-flex items-center gap-1.5 group"
                                    >
                                      <span className="truncate">{ex.name}</span>
                                      <PlayCircle className="w-3.5 h-3.5 shrink-0 text-zinc-400 group-hover:text-white transition-colors" />
                                    </button>
                                  ) : (
                                    <h4 className="text-sm font-medium text-white truncate">
                                      {ex.name}
                                    </h4>
                                  )}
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
                                    idx ===
                                    activeDayWorkout.exercises.length - 1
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

                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                              <div>
                                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                  Séries
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={MAX_SETS}
                                  step={1}
                                  aria-label={`Séries de ${ex.name}`}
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
                                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                                />
                              </div>

                              <div>
                                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                  Reps
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={MAX_REPS}
                                  step={1}
                                  aria-label={`Repetições de ${ex.name}`}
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
                                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                                />
                              </div>

                              <div>
                                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                  Carga (kg)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={MAX_WEIGHT_KG}
                                  step={0.5}
                                  aria-label={`Carga de ${ex.name}`}
                                  value={currentKg}
                                  onChange={(e) =>
                                    handleExerciseFieldChange(ex.id, {
                                      defaultKg: sanitizeNonNegativeNumber(
                                        e.target.value,
                                        0
                                      ),
                                    })
                                  }
                                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                                />
                              </div>

                              <div>
                                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                  Descanso (s)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={600}
                                  step={15}
                                  aria-label={`Descanso de ${ex.name}`}
                                  value={restSec}
                                  onChange={(e) =>
                                    handleExerciseFieldChange(ex.id, {
                                      restSeconds: sanitizeRestSeconds(
                                        e.target.value,
                                        90
                                      ),
                                    })
                                  }
                                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                                />
                              </div>

                              <div>
                                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                                  Aquec.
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
                                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-1.5 py-1 font-mono text-[11px] text-white focus:outline-none focus:border-white"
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
                                  Prep.
                                </label>
                                <select
                                  value={
                                    ex.prepPct !== null
                                      ? String(ex.prepPct)
                                      : ''
                                  }
                                  onChange={(e) =>
                                    handleExerciseFieldChange(ex.id, {
                                      prepPct: e.target.value
                                        ? Number(e.target.value)
                                        : null,
                                    })
                                  }
                                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-1.5 py-1 font-mono text-[11px] text-white focus:outline-none focus:border-white"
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
                </div>

                {/* Coluna Direita: Banco de Exercícios */}
                <div className="lg:col-span-5 border border-zinc-800 bg-zinc-950 rounded-xl p-4 space-y-3.5">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-black text-[11px] font-medium text-zinc-300 hover:border-white hover:text-white transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      Criar Novo
                    </button>
                  </div>

                  {showCustomExForm && (
                    <form
                      onSubmit={handleCreateCustomExercise}
                      className="border border-zinc-700 bg-black rounded-lg p-3 space-y-2.5"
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
                        maxLength={MAX_NAME_LENGTH}
                        value={customExName}
                        onChange={(e) => setCustomExName(e.target.value)}
                        placeholder="Nome do exercício (ex: Supino Guilhotina)"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={customExMuscle}
                          onChange={(e) => setCustomExMuscle(e.target.value)}
                          className="bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white"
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
                          className="bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white"
                        >
                          {EQUIPMENT_TYPES.map((eq) => (
                            <option key={eq} value={eq}>
                              {eq}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block font-mono text-[10px] text-zinc-500 mb-0.5">
                            Séries
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={MAX_SETS}
                            value={customExSets}
                            onChange={(e) => setCustomExSets(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[10px] text-zinc-500 mb-0.5">
                            Reps
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={MAX_REPS}
                            value={customExReps}
                            onChange={(e) => setCustomExReps(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[10px] text-zinc-500 mb-0.5">
                            Desc. (s)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={600}
                            value={customExRest}
                            onChange={(e) => setCustomExRest(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                          />
                        </div>
                      </div>

                      <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customExAddToDay}
                          onChange={(e) => setCustomExAddToDay(e.target.checked)}
                          className="accent-white"
                        />
                        Já incluir em {selectedDayInfo.short} ({activeDayWorkout.code})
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
                        className="w-full bg-black border border-zinc-800 rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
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
                      className="bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-white"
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
                          : 'bg-black text-zinc-400 border-zinc-800 hover:border-zinc-600'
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
                            : 'bg-black text-zinc-400 border-zinc-800 hover:border-zinc-600'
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
                          Criar &ldquo;
                          {searchQuery || 'Exercício Personalizado'}&rdquo;
                        </button>
                      </div>
                    ) : (
                      filteredCatalog.map((item) => {
                        const countInDay =
                          dayCatalogCount.get(item.id) ??
                          dayCatalogCount.get(normalizeSearchText(item.name)) ??
                          0;

                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 border border-zinc-800/80 bg-black rounded-lg px-3 py-2 hover:border-zinc-700 transition-colors"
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
                                  aria-label={`Ver vídeo de execução de ${item.name}`}
                                  className="p-1.5 rounded-md border border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-white hover:text-white transition-colors"
                                >
                                  <PlayCircle className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleAddFromCatalog(item)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-mono text-[11px] transition-colors ${
                                  countInDay > 0
                                    ? 'border border-zinc-600 bg-zinc-900 text-white hover:border-white'
                                    : 'bg-white text-black font-medium hover:bg-zinc-200'
                                }`}
                              >
                                <Plus className="w-3 h-3" />
                                {countInDay > 0
                                  ? `No dia (${countInDay})`
                                  : 'Adicionar'}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
