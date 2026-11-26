'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BarChart3,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Dumbbell,
  FileSpreadsheet,
  FileText,
  Flame,
  History,
  LogOut,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Sun,
  Timer,
  TrendingUp,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import AuthGate from '@/components/AuthGate';
import WorkoutBuilder from '@/components/WorkoutBuilder';
import WorkoutImporter from '@/components/WorkoutImporter';
import {
  type ExerciseCatalogItem,
  SYSTEM_EXERCISE_CATALOG,
  mergeCatalogs,
} from '@/lib/exercise-catalog';
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_NOTES_LENGTH,
  MAX_REPS,
  MAX_WEIGHT_KG,
  getScopedStorageKey,
  isDangerousObjectKey,
  sanitizeTextField,
} from '@/lib/security';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  type AttendanceLog,
  type BackupPayload,
  DAYS_OF_WEEK,
  DEFAULT_SCHEDULE,
  DEFAULT_WEEKLY_PLAN_ID,
  DEFAULT_WORKOUTS,
  type DayOfWeekKey,
  type ExerciseLog,
  REST_CODE,
  type ScheduleMap,
  WEEK_DAYS_MON_FIRST,
  type WeeklyPlan,
  type WeeklyPlansState,
  type WorkoutCode,
  type WorkoutsMap,
  calcPercentageKg,
  cloneWorkoutsMap,
  createDefaultWeeklyPlan,
  ensureRestWorkout,
  formatKg,
  generateUniquePlanId,
  getAllWorkoutExercises,
  getDefaultWeightsFromWorkouts,
  getOrderedWorkoutCodes,
  parseWeeklyPlansEnvelope,
  sanitizeNonNegativeNumber,
  sanitizeRestSeconds,
  validateAndSanitizeBackup,
  validateAndSanitizeCatalogItems,
  validateAndSanitizeWorkouts,
} from '@/lib/workout-data';
import {
  type WorkoutImportResult,
  generateWorkoutCsv,
  generateWorkoutMarkdown,
} from '@/lib/workout-io';

type ActiveTab = 'daily' | 'builder' | 'analytics' | 'config';
type AppAccessMode = 'pending' | 'cloud' | 'local';
type ThemeMode = 'dark' | 'light';

const THEME_CSS_VARS: Record<ThemeMode, Record<string, string>> = {
  dark: {
    '--background': '#000000',
    '--foreground': '#ffffff',
    '--color-black': '#000000',
    '--color-white': '#ffffff',
    '--color-zinc-950': '#09090b',
    '--color-zinc-900': '#18181b',
    '--color-zinc-800': '#27272a',
    '--color-zinc-700': '#3f3f46',
    '--color-zinc-600': '#52525b',
    '--color-zinc-500': '#71717a',
    '--color-zinc-400': '#a1a1aa',
    '--color-zinc-300': '#d4d4d8',
    '--color-zinc-200': '#e4e4e7',
  },
  light: {
    '--background': '#ffffff',
    '--foreground': '#09090b',
    '--color-black': '#ffffff',
    '--color-white': '#09090b',
    '--color-zinc-950': '#fafafa',
    '--color-zinc-900': '#f4f4f5',
    '--color-zinc-800': '#e4e4e7',
    '--color-zinc-700': '#d4d4d8',
    '--color-zinc-600': '#a1a1aa',
    '--color-zinc-500': '#71717a',
    '--color-zinc-400': '#52525b',
    '--color-zinc-300': '#3f3f46',
    '--color-zinc-200': '#27272a',
  },
};

const LS_KEYS = {
  ACCESS_MODE: 'fithub_mono_access_mode_v1',
  THEME: 'fithub_mono_theme_v1',
  SCHEDULE: 'fithub_mono_schedule_v1',
  WORKOUTS: 'fithub_mono_workouts_v2',
  WEEKLY_PLANS: 'fithub_mono_weekly_plans_v3',
  CUSTOM_CATALOG: 'fithub_mono_custom_catalog_v1',
  WEIGHTS: 'fithub_mono_weights_v1',
  REPS: 'fithub_mono_reps_v1',
  COMPLETED_EXERCISES: 'fithub_mono_completed_exercises_v1',
  ATTENDANCE: 'fithub_mono_attendance_logs_v1',
  EXERCISE_LOGS: 'fithub_mono_exercise_logs_v1',
};

const PENDING_SYNC_KEY = 'fithub_mono_pending_sync_v1';

const SCOPED_DATA_KEYS = [
  LS_KEYS.SCHEDULE,
  LS_KEYS.WORKOUTS,
  LS_KEYS.WEEKLY_PLANS,
  LS_KEYS.CUSTOM_CATALOG,
  LS_KEYS.WEIGHTS,
  LS_KEYS.REPS,
  LS_KEYS.COMPLETED_EXERCISES,
  LS_KEYS.ATTENDANCE,
  LS_KEYS.EXERCISE_LOGS,
] as const;

interface PendingAttendanceItem {
  log_date: string;
  workout_code: string;
  status: AttendanceLog['status'];
  notes: string | null;
  tonnage_kg: number;
}

interface PendingExerciseSnapshot {
  log_date: string;
  workout_code: string;
  rows: {
    log_date: string;
    workout_code: string;
    exercise_id: string;
    exercise_name: string;
    muscle_group: string;
    work_weight_kg: number;
    reps_performed: number;
    sets_performed: number;
  }[];
}

interface PendingSyncQueue {
  plansEnvelope?: WeeklyPlansState;
  attendanceUpserts: Record<string, PendingAttendanceItem>;
  exerciseSnapshots: Record<string, PendingExerciseSnapshot>;
  customExercises: Record<string, ExerciseCatalogItem>;
}

function createEmptyPendingQueue(): PendingSyncQueue {
  return {
    attendanceUpserts: {},
    exerciseSnapshots: {},
    customExercises: {},
  };
}

function countPendingQueueItems(queue: PendingSyncQueue): number {
  return (
    (queue.plansEnvelope ? 1 : 0) +
    Object.keys(queue.attendanceUpserts).length +
    Object.keys(queue.exerciseSnapshots).length +
    Object.keys(queue.customExercises).length
  );
}

function readPendingQueue(userId: string): PendingSyncQueue {
  const key = getScopedStorageKey(PENDING_SYNC_KEY, `cloud:${userId}`);
  const parsed = safeJsonParse<Partial<PendingSyncQueue> | null>(
    localStorage.getItem(key),
    null
  );
  if (!parsed || typeof parsed !== 'object') {
    return createEmptyPendingQueue();
  }
  return {
    plansEnvelope: parsed.plansEnvelope,
    attendanceUpserts:
      parsed.attendanceUpserts && typeof parsed.attendanceUpserts === 'object'
        ? parsed.attendanceUpserts
        : {},
    exerciseSnapshots:
      parsed.exerciseSnapshots && typeof parsed.exerciseSnapshots === 'object'
        ? parsed.exerciseSnapshots
        : {},
    customExercises:
      parsed.customExercises && typeof parsed.customExercises === 'object'
        ? parsed.customExercises
        : {},
  };
}

function writePendingQueue(userId: string, queue: PendingSyncQueue): number {
  const key = getScopedStorageKey(PENDING_SYNC_KEY, `cloud:${userId}`);
  const count = countPendingQueueItems(queue);
  if (count === 0) {
    localStorage.removeItem(key);
  } else {
    localStorage.setItem(key, JSON.stringify(queue));
  }
  return count;
}

function readScopedStorageItem(baseKey: string, scope: string): string | null {
  const scopedVal = localStorage.getItem(getScopedStorageKey(baseKey, scope));
  if (scopedVal !== null) return scopedVal;
  // Retrocompatibilidade apenas para o Modo Offline (nunca vaza entre contas Cloud)
  if (scope === 'offline') {
    return localStorage.getItem(baseKey);
  }
  return null;
}

function clearCloudScopeStorage(userId: string) {
  const scope = `cloud:${userId}`;
  for (const key of SCOPED_DATA_KEYS) {
    localStorage.removeItem(getScopedStorageKey(key, scope));
    localStorage.removeItem(key);
  }
  localStorage.removeItem(getScopedStorageKey(PENDING_SYNC_KEY, scope));
}

function isSchemaMissingError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === '42P01' || err.code === 'PGRST205') return true;
  const msg = (err.message ?? '').toLowerCase();
  return msg.includes('does not exist') || msg.includes('schema cache');
}

function loadHydratedDataForScope(scope: string): {
  plans: WeeklyPlan[];
  activePlanId: string;
  customCatalog: ExerciseCatalogItem[];
  weights: Record<string, number>;
  repsMap: Record<string, number>;
  completedByDate: Record<string, Record<string, boolean>>;
  attendanceLogs: AttendanceLog[];
  exerciseLogs: ExerciseLog[];
} {
  const savedSchedule = safeJsonParse<ScheduleMap>(
    readScopedStorageItem(LS_KEYS.SCHEDULE, scope),
    DEFAULT_SCHEDULE
  );

  const rawWeeklyPlans = safeJsonParse<unknown>(
    readScopedStorageItem(LS_KEYS.WEEKLY_PLANS, scope),
    null
  );
  const parsedEnvelope = parseWeeklyPlansEnvelope(
    rawWeeklyPlans,
    savedSchedule
  );

  let loadedPlans: WeeklyPlan[];
  let loadedActivePlanId: string;

  if (parsedEnvelope) {
    loadedPlans = parsedEnvelope.plans;
    loadedActivePlanId = parsedEnvelope.activePlanId;
  } else {
    const rawWorkouts = safeJsonParse<unknown>(
      readScopedStorageItem(LS_KEYS.WORKOUTS, scope),
      null
    );
    const legacyWorkouts =
      validateAndSanitizeWorkouts(rawWorkouts) ??
      cloneWorkoutsMap(DEFAULT_WORKOUTS);
    const migratedPlan: WeeklyPlan = {
      ...createDefaultWeeklyPlan(),
      schedule: { ...DEFAULT_SCHEDULE, ...savedSchedule },
      workouts: legacyWorkouts,
    };
    loadedPlans = [migratedPlan];
    loadedActivePlanId = migratedPlan.id;
  }

  const savedCustomCatalog = validateAndSanitizeCatalogItems(
    safeJsonParse<unknown>(
      readScopedStorageItem(LS_KEYS.CUSTOM_CATALOG, scope),
      []
    )
  );

  const savedWeights = safeJsonParse<Record<string, number>>(
    readScopedStorageItem(LS_KEYS.WEIGHTS, scope),
    {}
  );
  const savedReps = safeJsonParse<Record<string, number>>(
    readScopedStorageItem(LS_KEYS.REPS, scope),
    {}
  );
  const savedCompleted = safeJsonParse<Record<string, Record<string, boolean>>>(
    readScopedStorageItem(LS_KEYS.COMPLETED_EXERCISES, scope),
    {}
  );
  const savedAttendance = safeJsonParse<AttendanceLog[]>(
    readScopedStorageItem(LS_KEYS.ATTENDANCE, scope),
    []
  );
  const savedExerciseLogs = safeJsonParse<ExerciseLog[]>(
    readScopedStorageItem(LS_KEYS.EXERCISE_LOGS, scope),
    []
  );

  const sanitizedWeights: Record<string, number> = {};
  for (const plan of loadedPlans) {
    Object.assign(
      sanitizedWeights,
      getDefaultWeightsFromWorkouts(plan.workouts)
    );
  }
  for (const [k, v] of Object.entries(savedWeights)) {
    if (isDangerousObjectKey(k)) continue;
    sanitizedWeights[k] = Math.min(
      MAX_WEIGHT_KG,
      sanitizeNonNegativeNumber(v, sanitizedWeights[k] ?? 0)
    );
  }

  const sanitizedReps: Record<string, number> = {};
  for (const [k, v] of Object.entries(savedReps)) {
    if (isDangerousObjectKey(k)) continue;
    sanitizedReps[k] = Math.min(
      MAX_REPS,
      sanitizeNonNegativeNumber(v, 0, true)
    );
  }

  return {
    plans: loadedPlans,
    activePlanId: loadedActivePlanId,
    customCatalog: savedCustomCatalog,
    weights: sanitizedWeights,
    repsMap: sanitizedReps,
    completedByDate: savedCompleted,
    attendanceLogs: Array.isArray(savedAttendance) ? savedAttendance : [],
    exerciseLogs: Array.isArray(savedExerciseLogs) ? savedExerciseLogs : [],
  };
}

function toIsoDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIsoDateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDaysIso(iso: string, deltaDays: number): string {
  const d = parseIsoDateLocal(iso);
  d.setDate(d.getDate() + deltaDays);
  return toIsoDateLocal(d);
}

function formatDateBr(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function formatShortDateBr(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

function getWeekDatesFor(iso: string): {
  iso: string;
  dayKey: DayOfWeekKey;
  short: string;
  dayNumber: string;
}[] {
  const anchor = parseIsoDateLocal(iso);
  const sunday = new Date(anchor);
  sunday.setDate(anchor.getDate() - anchor.getDay());

  return DAYS_OF_WEEK.map((day, idx) => {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + idx);
    const dateIso = toIsoDateLocal(d);
    return {
      iso: dateIso,
      dayKey: day.key,
      short: day.short,
      dayNumber: String(d.getDate()).padStart(2, '0'),
    };
  });
}

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatTimerSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function FitHubMonoPage() {
  const [todayIso, setTodayIso] = useState<string>('2026-01-01');

  // Controle de acesso & Supabase
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [accessMode, setAccessMode] = useState<AppAccessMode>('pending');
  const [user, setUser] = useState<User | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // Refs de controle de debounce, concorrência e isolamento
  const planSyncTimerRef = useRef<number | null>(null);
  const pendingPlanPayloadRef = useRef<{
    userId: string;
    plans: WeeklyPlan[];
    activeId: string;
  } | null>(null);
  const planSyncSeqRef = useRef(0);
  const flushingQueueRef = useRef(false);
  const hydratedCloudUserRef = useRef<string | null>(null);

  // Estado principal do app
  const [activeTab, setActiveTab] = useState<ActiveTab>('daily');
  const [builderInitialDayKey, setBuilderInitialDayKey] =
    useState<DayOfWeekKey>('1');
  const [builderMountKey, setBuilderMountKey] = useState(0);

  const [selectedDate, setSelectedDate] = useState<string>('2026-01-01');
  const [weeklyPlans, setWeeklyPlans] = useState<WeeklyPlan[]>(() => [
    createDefaultWeeklyPlan(),
  ]);
  const [activePlanId, setActivePlanId] = useState<string>(
    DEFAULT_WEEKLY_PLAN_ID
  );
  const [customCatalog, setCustomCatalog] = useState<ExerciseCatalogItem[]>([]);
  const [cloudSystemCatalog, setCloudSystemCatalog] = useState<
    ExerciseCatalogItem[]
  >([]);

  const activePlan = useMemo(
    () =>
      weeklyPlans.find((p) => p.id === activePlanId) ??
      weeklyPlans[0] ??
      createDefaultWeeklyPlan(),
    [weeklyPlans, activePlanId]
  );

  const schedule = activePlan.schedule;
  const workouts = activePlan.workouts;

  const [weights, setWeights] = useState<Record<string, number>>(() =>
    getDefaultWeightsFromWorkouts(DEFAULT_WORKOUTS)
  );
  const [repsMap, setRepsMap] = useState<Record<string, number>>({});
  const [completedByDate, setCompletedByDate] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseLog[]>([]);
  const [sessionNotesByDate, setSessionNotesByDate] = useState<
    Record<string, string>
  >({});
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Analytics
  const [selectedChartExerciseId, setSelectedChartExerciseId] =
    useState<string>('a-voador');

  // Exportação / Importação
  const [notionWorkoutFilter, setNotionWorkoutFilter] = useState<
    WorkoutCode | 'ALL'
  >('ALL');
  const [copiedNotion, setCopiedNotion] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Cronômetro flutuante
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerInitial, setTimerInitial] = useState(90);

  // Escopo isolado de localStorage (null na tela de login para não misturar dados)
  const activeStorageScope = useMemo(() => {
    if (accessMode === 'local') return 'offline';
    if (accessMode === 'cloud' && user?.id) return `cloud:${user.id}`;
    return null;
  }, [accessMode, user]);

  // Catálogo completo (Sistema + Personalizados) e exercícios das fichas atuais
  const fullCatalog = useMemo(
    () =>
      mergeCatalogs(
        cloudSystemCatalog.length > 0
          ? cloudSystemCatalog
          : SYSTEM_EXERCISE_CATALOG,
        customCatalog
      ),
    [cloudSystemCatalog, customCatalog]
  );

  const orderedWorkoutCodes = useMemo(
    () => getOrderedWorkoutCodes(workouts, false),
    [workouts]
  );

  const allUserExercises = useMemo(
    () => getAllWorkoutExercises(workouts),
    [workouts]
  );

  const applyScopeToReactState = useCallback((scope: string) => {
    const data = loadHydratedDataForScope(scope);
    setWeeklyPlans(data.plans);
    setActivePlanId(data.activePlanId);
    setCustomCatalog(data.customCatalog);
    setWeights(data.weights);
    setRepsMap(data.repsMap);
    setCompletedByDate(data.completedByDate);
    setAttendanceLogs(data.attendanceLogs);
    setExerciseLogs(data.exerciseLogs);
    setSessionNotesByDate({});
  }, []);

  const resetInMemoryState = useCallback(() => {
    setWeeklyPlans([createDefaultWeeklyPlan()]);
    setActivePlanId(DEFAULT_WEEKLY_PLAN_ID);
    setCustomCatalog([]);
    setWeights(getDefaultWeightsFromWorkouts(DEFAULT_WORKOUTS));
    setRepsMap({});
    setCompletedByDate({});
    setAttendanceLogs([]);
    setExerciseLogs([]);
    setSessionNotesByDate({});
    setActiveTab('daily');
  }, []);

  const enqueuePendingSync = useCallback(
    (userId: string, updater: (queue: PendingSyncQueue) => void) => {
      const queue = readPendingQueue(userId);
      updater(queue);
      const count = writePendingQueue(userId, queue);
      setPendingSyncCount(count);
    },
    []
  );

  const pushPlansEnvelopeNow = useCallback(
    async (userId: string, envelope: WeeklyPlansState): Promise<boolean> => {
      if (!supabase) return false;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
      try {
        const targetPlan =
          envelope.plans.find((p) => p.id === envelope.activePlanId) ??
          envelope.plans[0];
        const [woRes, scRes] = await Promise.all([
          supabase.from('user_workouts').upsert(
            {
              user_id: userId,
              workouts_map: envelope,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          ),
          targetPlan
            ? supabase.from('user_schedules').upsert(
                {
                  user_id: userId,
                  schedule_map: targetPlan.schedule,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: 'user_id' }
              )
            : Promise.resolve({ error: null }),
        ]);

        if (woRes.error && !isSchemaMissingError(woRes.error)) {
          return false;
        }
        if (scRes.error && !isSchemaMissingError(scRes.error)) {
          return false;
        }
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const flushPendingQueue = useCallback(
    async (userId: string) => {
      const initialQueue = readPendingQueue(userId);
      const initialCount = countPendingQueueItems(initialQueue);
      setPendingSyncCount(initialCount);

      if (
        initialCount === 0 ||
        !supabase ||
        flushingQueueRef.current ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      ) {
        return;
      }

      flushingQueueRef.current = true;
      setSyncingCloud(true);
      try {
        const queue = readPendingQueue(userId);

        if (queue.plansEnvelope) {
          const ok = await pushPlansEnvelopeNow(userId, queue.plansEnvelope);
          if (ok) {
            delete queue.plansEnvelope;
          }
        }

        for (const [id, item] of Object.entries(queue.customExercises)) {
          try {
            const { error } = await supabase.from('exercise_catalog').upsert(
              {
                id: item.id,
                name: item.name,
                muscle_group: item.muscleGroup,
                equipment: item.equipment,
                default_sets: item.defaultSets,
                default_reps: item.defaultReps,
                default_warmup_pct: item.defaultWarmupPct,
                default_prep_pct: item.defaultPrepPct,
                is_system: false,
                user_id: userId,
              },
              { onConflict: 'id' }
            );
            if (!error || isSchemaMissingError(error)) {
              delete queue.customExercises[id];
            }
          } catch {
            // Mantém na fila para nova tentativa quando a rede estabilizar
          }
        }

        for (const [dateKey, att] of Object.entries(queue.attendanceUpserts)) {
          try {
            const { error } = await supabase.from('attendance_logs').upsert(
              {
                user_id: userId,
                log_date: att.log_date,
                workout_code: att.workout_code,
                status: att.status,
                notes: att.notes,
                tonnage_kg: att.tonnage_kg,
              },
              { onConflict: 'user_id,log_date' }
            );
            if (!error || isSchemaMissingError(error)) {
              delete queue.attendanceUpserts[dateKey];
            }
          } catch {
            // Mantém na fila
          }
        }

        for (const [snapKey, snap] of Object.entries(queue.exerciseSnapshots)) {
          try {
            const delRes = await supabase
              .from('exercise_logs')
              .delete()
              .eq('user_id', userId)
              .eq('log_date', snap.log_date)
              .eq('workout_code', snap.workout_code);

            if (delRes.error && !isSchemaMissingError(delRes.error)) {
              continue;
            }

            if (snap.rows.length > 0) {
              const insRes = await supabase.from('exercise_logs').insert(
                snap.rows.map((row) => ({
                  user_id: userId,
                  log_date: row.log_date,
                  workout_code: row.workout_code,
                  exercise_id: row.exercise_id,
                  exercise_name: row.exercise_name,
                  muscle_group: row.muscle_group,
                  work_weight_kg: row.work_weight_kg,
                  reps_performed: row.reps_performed,
                  sets_performed: row.sets_performed,
                }))
              );
              if (insRes.error && !isSchemaMissingError(insRes.error)) {
                continue;
              }
            }

            delete queue.exerciseSnapshots[snapKey];
          } catch {
            // Mantém na fila
          }
        }

        const remaining = writePendingQueue(userId, queue);
        setPendingSyncCount(remaining);
      } finally {
        flushingQueueRef.current = false;
        setSyncingCloud(false);
      }
    },
    [pushPlansEnvelopeNow]
  );

  // Debounce de 700ms + controle de sequência monotônica + fila offline
  const syncWeeklyPlansToCloud = useCallback(
    (nextPlans: WeeklyPlan[], nextActiveId: string) => {
      if (!user || accessMode !== 'cloud' || !supabase) return;
      const userId = user.id;
      pendingPlanPayloadRef.current = {
        userId,
        plans: nextPlans,
        activeId: nextActiveId,
      };

      if (planSyncTimerRef.current !== null) {
        window.clearTimeout(planSyncTimerRef.current);
      }

      planSyncTimerRef.current = window.setTimeout(async () => {
        planSyncTimerRef.current = null;
        const payload = pendingPlanPayloadRef.current;
        if (!payload || payload.userId !== userId) return;
        pendingPlanPayloadRef.current = null;

        const seq = ++planSyncSeqRef.current;
        const envelope: WeeklyPlansState = {
          version: 3,
          activePlanId: payload.activeId,
          plans: payload.plans,
        };

        setSyncingCloud(true);
        try {
          const ok = await pushPlansEnvelopeNow(userId, envelope);
          if (!ok) {
            enqueuePendingSync(userId, (q) => {
              q.plansEnvelope = envelope;
            });
          }
        } finally {
          if (seq === planSyncSeqRef.current) {
            setSyncingCloud(false);
          }
        }
      }, 700);
    },
    [user, accessMode, pushPlansEnvelopeNow, enqueuePendingSync]
  );

  const syncCustomExerciseToCloud = useCallback(
    async (item: ExerciseCatalogItem) => {
      if (!user || accessMode !== 'cloud' || !supabase) return;
      const userId = user.id;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueuePendingSync(userId, (q) => {
          q.customExercises[item.id] = item;
        });
        return;
      }
      try {
        const { error } = await supabase.from('exercise_catalog').upsert(
          {
            id: item.id,
            name: item.name,
            muscle_group: item.muscleGroup,
            equipment: item.equipment,
            default_sets: item.defaultSets,
            default_reps: item.defaultReps,
            default_warmup_pct: item.defaultWarmupPct,
            default_prep_pct: item.defaultPrepPct,
            is_system: false,
            user_id: userId,
          },
          { onConflict: 'id' }
        );
        if (error && !isSchemaMissingError(error)) {
          enqueuePendingSync(userId, (q) => {
            q.customExercises[item.id] = item;
          });
        }
      } catch {
        enqueuePendingSync(userId, (q) => {
          q.customExercises[item.id] = item;
        });
      }
    },
    [user, accessMode, enqueuePendingSync]
  );

  // Sincronização Cloud ao autenticar (envia fila offline pendente antes de baixar)
  const loadFromCloud = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      await flushPendingQueue(userId);
      const remainingQueue = readPendingQueue(userId);
      setPendingSyncCount(countPendingQueueItems(remainingQueue));

      setSyncingCloud(true);
      try {
        const [schedRes, workoutsRes, catalogRes, attRes, exRes] =
          await Promise.all([
            supabase
              .from('user_schedules')
              .select('schedule_map')
              .eq('user_id', userId)
              .maybeSingle(),
            supabase
              .from('user_workouts')
              .select('workouts_map')
              .eq('user_id', userId)
              .maybeSingle(),
            supabase
              .from('exercise_catalog')
              .select('*')
              .order('name', { ascending: true }),
            supabase
              .from('attendance_logs')
              .select('*')
              .eq('user_id', userId)
              .order('log_date', { ascending: false }),
            supabase
              .from('exercise_logs')
              .select('*')
              .eq('user_id', userId)
              .order('log_date', { ascending: true }),
          ]);

        if (!remainingQueue.plansEnvelope) {
          let parsedCloudPlans = false;
          const cloudScheduleFallback = schedRes.data?.schedule_map as
            | ScheduleMap
            | undefined;
          if (!workoutsRes.error && workoutsRes.data?.workouts_map) {
            const envelope = parseWeeklyPlansEnvelope(
              workoutsRes.data.workouts_map,
              cloudScheduleFallback
            );
            if (envelope) {
              parsedCloudPlans = true;
              setWeeklyPlans(envelope.plans);
              setActivePlanId(envelope.activePlanId);
              const allDefaults: Record<string, number> = {};
              for (const plan of envelope.plans) {
                Object.assign(
                  allDefaults,
                  getDefaultWeightsFromWorkouts(plan.workouts)
                );
              }
              setWeights((prev) => ({ ...allDefaults, ...prev }));
            }
          }

          if (!parsedCloudPlans && cloudScheduleFallback) {
            setWeeklyPlans((prev) =>
              prev.map((p, idx) =>
                idx === 0
                  ? {
                      ...p,
                      schedule: { ...p.schedule, ...cloudScheduleFallback },
                    }
                  : p
              )
            );
          }
        }

        if (
          !catalogRes.error &&
          Array.isArray(catalogRes.data) &&
          catalogRes.data.length > 0
        ) {
          const mappedCatalog: ExerciseCatalogItem[] = catalogRes.data.map(
            (row) => ({
              id: String(row.id),
              name: String(row.name),
              muscleGroup: String(row.muscle_group),
              equipment: String(row.equipment ?? 'Máquina'),
              defaultSets: sanitizeNonNegativeNumber(row.default_sets, 3, true),
              defaultReps: sanitizeNonNegativeNumber(
                row.default_reps,
                10,
                true
              ),
              defaultWarmupPct:
                row.default_warmup_pct !== null &&
                row.default_warmup_pct !== undefined
                  ? sanitizeNonNegativeNumber(row.default_warmup_pct, 0)
                  : null,
              defaultPrepPct:
                row.default_prep_pct !== null &&
                row.default_prep_pct !== undefined
                  ? sanitizeNonNegativeNumber(row.default_prep_pct, 0)
                  : null,
              isSystem: Boolean(row.is_system),
            })
          );
          const sysRows = mappedCatalog.filter((c) => c.isSystem);
          const userRows = mappedCatalog.filter((c) => !c.isSystem);
          if (sysRows.length > 0) setCloudSystemCatalog(sysRows);
          setCustomCatalog((prev) => mergeCatalogs(prev, userRows));
        }

        if (!attRes.error && Array.isArray(attRes.data)) {
          const mappedAtt: AttendanceLog[] = attRes.data.map((row) => ({
            id: row.id,
            log_date: String(row.log_date),
            workout_code: String(row.workout_code),
            status: row.status as AttendanceLog['status'],
            notes: row.notes ?? null,
            tonnage_kg: sanitizeNonNegativeNumber(row.tonnage_kg, 0),
            created_at: row.created_at,
          }));
          const pendingAttValues = Object.values(
            remainingQueue.attendanceUpserts
          );
          const mergedAtt =
            pendingAttValues.length > 0
              ? [
                  ...mappedAtt.filter(
                    (a) => !remainingQueue.attendanceUpserts[a.log_date]
                  ),
                  ...pendingAttValues,
                ].sort((a, b) => b.log_date.localeCompare(a.log_date))
              : mappedAtt;
          setAttendanceLogs(mergedAtt);
        }

        if (!exRes.error && Array.isArray(exRes.data)) {
          const mappedEx: ExerciseLog[] = exRes.data.map((row) => ({
            id: row.id,
            log_date: String(row.log_date),
            workout_code: String(row.workout_code),
            exercise_id: String(row.exercise_id),
            exercise_name: String(row.exercise_name),
            muscle_group: String(row.muscle_group),
            work_weight_kg: Math.min(
              MAX_WEIGHT_KG,
              sanitizeNonNegativeNumber(row.work_weight_kg, 0)
            ),
            reps_performed: Math.min(
              MAX_REPS,
              sanitizeNonNegativeNumber(row.reps_performed, 0, true)
            ),
            sets_performed: sanitizeNonNegativeNumber(
              row.sets_performed,
              0,
              true
            ),
            tonnage_kg: sanitizeNonNegativeNumber(row.tonnage_kg, 0),
            created_at: row.created_at,
          }));
          setExerciseLogs(mappedEx);

          if (mappedEx.length > 0) {
            setWeights((prev) => {
              const next = { ...prev };
              for (const entry of mappedEx) {
                if (!isDangerousObjectKey(entry.exercise_id)) {
                  next[entry.exercise_id] = entry.work_weight_kg;
                }
              }
              return next;
            });
          }
        }
      } finally {
        setSyncingCloud(false);
      }
    },
    [flushPendingQueue]
  );

  // Carrega dados locais isolados por namespace na montagem (via microtask)
  useEffect(() => {
    let active = true;

    const activateCloudUser = (sessionUser: User) => {
      if (hydratedCloudUserRef.current !== sessionUser.id) {
        hydratedCloudUserRef.current = sessionUser.id;
        applyScopeToReactState(`cloud:${sessionUser.id}`);
      }
      setUser(sessionUser);
      localStorage.setItem(LS_KEYS.ACCESS_MODE, 'cloud');
      setAccessMode('cloud');
      void loadFromCloud(sessionUser.id);
    };

    const hydrateLocal = () => {
      if (!active) return;
      const nowIso = toIsoDateLocal(new Date());
      setTodayIso(nowIso);
      setSelectedDate(nowIso);

      const savedTheme = localStorage.getItem(LS_KEYS.THEME);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setTheme(savedTheme);
      }

      const savedMode = localStorage.getItem(LS_KEYS.ACCESS_MODE);

      if (!isSupabaseConfigured) {
        if (savedMode === 'local') {
          applyScopeToReactState('offline');
          setAccessMode('local');
        } else {
          setAccessMode('pending');
        }
        setHydrated(true);
        return;
      }

      if (savedMode === 'local') {
        applyScopeToReactState('offline');
        setAccessMode('local');
      }

      supabase?.auth
        .getSession()
        .then(({ data }) => {
          if (!active) return;
          if (data.session?.user) {
            activateCloudUser(data.session.user);
          }
        })
        .finally(() => {
          if (active) setHydrated(true);
        });
    };

    const timerId = window.setTimeout(hydrateLocal, 0);

    const authSubscription =
      isSupabaseConfigured && supabase
        ? supabase.auth.onAuthStateChange((event, session) => {
            if (!active) return;
            if (event === 'PASSWORD_RECOVERY') {
              setIsPasswordRecovery(true);
              setUser(session?.user ?? null);
              setAccessMode('pending');
              return;
            }
            if (session?.user) {
              activateCloudUser(session.user);
            } else {
              hydratedCloudUserRef.current = null;
              setUser(null);
            }
          }).data.subscription
        : null;

    return () => {
      active = false;
      window.clearTimeout(timerId);
      authSubscription?.unsubscribe();
    };
  }, [applyScopeToReactState, loadFromCloud]);

  // Reenvio automático da fila offline assim que a conexão de rede retornar
  useEffect(() => {
    if (accessMode !== 'cloud' || !user?.id) return;
    const userId = user.id;
    const onOnline = () => {
      void flushPendingQueue(userId);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [accessMode, user, flushPendingQueue]);

  // Cleanup do timer de debounce ao desmontar
  useEffect(() => {
    return () => {
      if (planSyncTimerRef.current !== null) {
        window.clearTimeout(planSyncTimerRef.current);
      }
    };
  }, []);

  // Sincronização do tema claro/escuro
  useEffect(() => {
    const root = document.documentElement;
    const vars = THEME_CSS_VARS[theme];
    for (const [prop, value] of Object.entries(vars)) {
      root.style.setProperty(prop, value);
      document.body.style.setProperty(prop, value);
    }
    root.style.colorScheme = theme;
    root.setAttribute('data-theme', theme);
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    if (hydrated) {
      localStorage.setItem(LS_KEYS.THEME, theme);
    }
  }, [theme, hydrated]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Persistência local automática com isolamento por namespace (:offline vs :cloud:<userId>)
  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    const envelope: WeeklyPlansState = {
      version: 3,
      activePlanId,
      plans: weeklyPlans,
    };
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.WEEKLY_PLANS, activeStorageScope),
      JSON.stringify(envelope)
    );
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.WORKOUTS, activeStorageScope),
      JSON.stringify(workouts)
    );
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.SCHEDULE, activeStorageScope),
      JSON.stringify(schedule)
    );
  }, [weeklyPlans, activePlanId, workouts, schedule, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.CUSTOM_CATALOG, activeStorageScope),
      JSON.stringify(customCatalog)
    );
  }, [customCatalog, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.WEIGHTS, activeStorageScope),
      JSON.stringify(weights)
    );
  }, [weights, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.REPS, activeStorageScope),
      JSON.stringify(repsMap)
    );
  }, [repsMap, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.COMPLETED_EXERCISES, activeStorageScope),
      JSON.stringify(completedByDate)
    );
  }, [completedByDate, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.ATTENDANCE, activeStorageScope),
      JSON.stringify(attendanceLogs)
    );
  }, [attendanceLogs, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.EXERCISE_LOGS, activeStorageScope),
      JSON.stringify(exerciseLogs)
    );
  }, [exerciseLogs, hydrated, activeStorageScope]);

  // Cronômetro tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Cálculos da data selecionada
  const selectedDayKey = String(
    parseIsoDateLocal(selectedDate).getDay()
  ) as DayOfWeekKey;
  const activeWorkoutCode: WorkoutCode =
    schedule[selectedDayKey] ?? DEFAULT_SCHEDULE[selectedDayKey] ?? REST_CODE;
  const activeWorkout =
    (Object.prototype.hasOwnProperty.call(workouts, activeWorkoutCode)
      ? workouts[activeWorkoutCode]
      : undefined) ??
    workouts[REST_CODE] ??
    DEFAULT_WORKOUTS.REST;
  const weekDates = useMemo(() => getWeekDatesFor(selectedDate), [selectedDate]);

  const currentAttendance = useMemo(
    () => attendanceLogs.find((a) => a.log_date === selectedDate) ?? null,
    [attendanceLogs, selectedDate]
  );

  const sessionNotes =
    sessionNotesByDate[selectedDate] ?? currentAttendance?.notes ?? '';

  // Última carga registrada antes da data selecionada (para comparativo de delta)
  const previousExerciseWeights = useMemo(() => {
    const map: Record<string, number> = {};
    const sorted = [...exerciseLogs]
      .filter((e) => e.log_date < selectedDate)
      .sort((a, b) => a.log_date.localeCompare(b.log_date));
    for (const item of sorted) {
      map[item.exercise_id] = item.work_weight_kg;
    }
    return map;
  }, [exerciseLogs, selectedDate]);

  const activeWorkoutTonnage = useMemo(() => {
    return activeWorkout.exercises.reduce((acc, ex) => {
      const w = sanitizeNonNegativeNumber(weights[ex.id] ?? ex.defaultKg, 0);
      const r = sanitizeNonNegativeNumber(repsMap[ex.id] ?? ex.reps, 0, true);
      return acc + w * r * ex.sets;
    }, 0);
  }, [activeWorkout.exercises, weights, repsMap]);

  // Handlers de Auth e Isolamento de Sessão
  const handleEnterLocalMode = () => {
    hydratedCloudUserRef.current = null;
    applyScopeToReactState('offline');
    localStorage.setItem(LS_KEYS.ACCESS_MODE, 'local');
    setIsPasswordRecovery(false);
    setAccessMode('local');
  };

  const handleEnterCloudMode = () => {
    setIsPasswordRecovery(false);
    localStorage.setItem(LS_KEYS.ACCESS_MODE, 'cloud');
    setAccessMode('cloud');
  };

  const handlePasswordRecoveryDone = () => {
    setIsPasswordRecovery(false);
    localStorage.setItem(LS_KEYS.ACCESS_MODE, 'cloud');
    setAccessMode('cloud');
    if (user?.id) {
      applyScopeToReactState(`cloud:${user.id}`);
      void loadFromCloud(user.id);
    }
  };

  const handleLogout = async () => {
    if (planSyncTimerRef.current !== null) {
      window.clearTimeout(planSyncTimerRef.current);
      planSyncTimerRef.current = null;
    }

    const pendingPlan = pendingPlanPayloadRef.current;
    pendingPlanPayloadRef.current = null;
    if (pendingPlan && user && accessMode === 'cloud') {
      await pushPlansEnvelopeNow(pendingPlan.userId, {
        version: 3,
        activePlanId: pendingPlan.activeId,
        plans: pendingPlan.plans,
      });
    }

    const previousCloudUserId =
      accessMode === 'cloud' && user?.id ? user.id : null;

    if (supabase && user) {
      await supabase.auth.signOut();
    }

    if (previousCloudUserId) {
      clearCloudScopeStorage(previousCloudUserId);
    }

    hydratedCloudUserRef.current = null;
    localStorage.removeItem(LS_KEYS.ACCESS_MODE);
    resetInMemoryState();
    setPendingSyncCount(0);
    setIsPasswordRecovery(false);
    setUser(null);
    setAccessMode('pending');
  };

  // Navegação rápida para o Treino Semanal
  const openBuilderForDay = (dayKey?: DayOfWeekKey) => {
    setBuilderInitialDayKey(dayKey ?? selectedDayKey);
    setBuilderMountKey((k) => k + 1);
    setActiveTab('builder');
  };

  // Handlers de Planos Semanais & Catálogo
  const handleSelectActivePlan = (planId: string) => {
    if (!weeklyPlans.some((p) => p.id === planId)) return;
    setActivePlanId(planId);
    void syncWeeklyPlansToCloud(weeklyPlans, planId);
  };

  const handleUpdatePlan = (
    updatedPlan: WeeklyPlan,
    updatedWeights?: Record<string, number>
  ) => {
    const normalizedPlan: WeeklyPlan = {
      ...updatedPlan,
      workouts: ensureRestWorkout(updatedPlan.workouts),
    };
    const nextPlans = weeklyPlans.map((p) =>
      p.id === normalizedPlan.id ? normalizedPlan : p
    );
    setWeeklyPlans(nextPlans);
    if (updatedWeights) {
      setWeights(updatedWeights);
    }
    void syncWeeklyPlansToCloud(nextPlans, activePlanId);
  };

  const handleCreatePlan = (newPlan: WeeklyPlan, activate: boolean) => {
    const normalizedPlan: WeeklyPlan = {
      ...newPlan,
      workouts: ensureRestWorkout(newPlan.workouts),
    };
    const nextPlans = [...weeklyPlans, normalizedPlan];
    const nextActive = activate ? normalizedPlan.id : activePlanId;
    setWeeklyPlans(nextPlans);
    if (activate) {
      setActivePlanId(normalizedPlan.id);
    }
    const defaults = getDefaultWeightsFromWorkouts(normalizedPlan.workouts);
    setWeights((prev) => ({ ...defaults, ...prev }));
    void syncWeeklyPlansToCloud(nextPlans, nextActive);
  };

  const handleDeletePlan = (planId: string) => {
    if (weeklyPlans.length <= 1) return;
    const nextPlans = weeklyPlans.filter((p) => p.id !== planId);
    const nextActive =
      activePlanId === planId ? nextPlans[0].id : activePlanId;
    setWeeklyPlans(nextPlans);
    setActivePlanId(nextActive);
    void syncWeeklyPlansToCloud(nextPlans, nextActive);
  };

  const handleCreateCustomCatalogExercise = (item: ExerciseCatalogItem) => {
    setCustomCatalog((prev) => mergeCatalogs(prev, [item]));
    void syncCustomExerciseToCloud(item);
  };

  const handleApplyWorkoutImport = (
    result: WorkoutImportResult,
    mode: 'new-plan' | 'replace' | 'merge',
    newPlanName?: string
  ) => {
    const hasWorkouts = Object.keys(result.workouts).length > 0;

    if (mode === 'new-plan') {
      const nextWorkouts = hasWorkouts
        ? ensureRestWorkout(cloneWorkoutsMap(result.workouts))
        : cloneWorkoutsMap(activePlan.workouts);
      const nextSchedule: ScheduleMap = {
        '0': REST_CODE,
        '1': REST_CODE,
        '2': REST_CODE,
        '3': REST_CODE,
        '4': REST_CODE,
        '5': REST_CODE,
        '6': REST_CODE,
      };
      if (Object.keys(result.scheduleOverrides).length > 0) {
        for (const day of DAYS_OF_WEEK) {
          const overrideCode = result.scheduleOverrides[day.key];
          if (
            overrideCode &&
            (overrideCode === REST_CODE || nextWorkouts[overrideCode])
          ) {
            nextSchedule[day.key] = overrideCode;
          }
        }
      } else {
        const importedCodes = getOrderedWorkoutCodes(nextWorkouts, false);
        WEEK_DAYS_MON_FIRST.forEach((day, idx) => {
          if (importedCodes[idx]) {
            nextSchedule[day.key] = importedCodes[idx];
          }
        });
      }

      const existingIds = new Set(weeklyPlans.map((p) => p.id));
      const cleanName =
        (newPlanName ?? result.planName ?? 'Treino Importado').trim() ||
        'Treino Importado';
      const createdPlan: WeeklyPlan = {
        id: generateUniquePlanId(cleanName, existingIds),
        name: cleanName,
        description: `Importado via ${result.format.toUpperCase()} (${result.totalWorkouts} divisões)`,
        schedule: nextSchedule,
        workouts: nextWorkouts,
        createdAt: new Date().toISOString(),
      };
      const nextPlans = [...weeklyPlans, createdPlan];
      setWeeklyPlans(nextPlans);
      setActivePlanId(createdPlan.id);
      setWeights((prev) => ({
        ...prev,
        ...result.weightsOverrides,
      }));
      void syncWeeklyPlansToCloud(nextPlans, createdPlan.id);
      return;
    }

    const nextWorkouts: WorkoutsMap =
      mode === 'replace' && hasWorkouts
        ? ensureRestWorkout(cloneWorkoutsMap(result.workouts))
        : ensureRestWorkout({
            ...cloneWorkoutsMap(workouts),
            ...cloneWorkoutsMap(result.workouts),
          });

    const nextSchedule: ScheduleMap = { ...schedule };
    if (mode === 'replace') {
      for (const day of DAYS_OF_WEEK) {
        const overrideCode = result.scheduleOverrides[day.key];
        if (
          overrideCode &&
          (overrideCode === REST_CODE || nextWorkouts[overrideCode])
        ) {
          nextSchedule[day.key] = overrideCode;
        } else if (!nextWorkouts[nextSchedule[day.key]]) {
          nextSchedule[day.key] = REST_CODE;
        }
      }
    } else {
      for (const day of DAYS_OF_WEEK) {
        const overrideCode = result.scheduleOverrides[day.key];
        if (
          overrideCode &&
          (overrideCode === REST_CODE || nextWorkouts[overrideCode])
        ) {
          nextSchedule[day.key] = overrideCode;
        }
      }
    }

    const updatedPlan: WeeklyPlan = {
      ...activePlan,
      workouts: nextWorkouts,
      schedule: nextSchedule,
    };
    const nextPlans = weeklyPlans.map((p) =>
      p.id === activePlan.id ? updatedPlan : p
    );
    setWeeklyPlans(nextPlans);
    setWeights((prev) => ({
      ...prev,
      ...result.weightsOverrides,
    }));
    void syncWeeklyPlansToCloud(nextPlans, activePlan.id);
  };

  // Handlers de Treino Diário
  const handleWeightChange = (exerciseId: string, rawVal: string) => {
    if (isDangerousObjectKey(exerciseId)) return;
    const clean = Math.min(
      MAX_WEIGHT_KG,
      sanitizeNonNegativeNumber(rawVal, 0)
    );
    setWeights((prev) => ({ ...prev, [exerciseId]: clean }));
  };

  const handleRepsChange = (exerciseId: string, rawVal: string) => {
    if (isDangerousObjectKey(exerciseId)) return;
    const clean = Math.min(
      MAX_REPS,
      sanitizeNonNegativeNumber(rawVal, 0, true)
    );
    setRepsMap((prev) => ({ ...prev, [exerciseId]: clean }));
  };

  const handleToggleExerciseDone = (
    exerciseId: string,
    restSeconds?: number
  ) => {
    const currentlyDone = Boolean(completedByDate[selectedDate]?.[exerciseId]);
    const nextVal = !currentlyDone;
    if (nextVal && !timerRunning) {
      const targetRest = sanitizeRestSeconds(restSeconds, 90);
      if (targetRest > 0) {
        setTimerSeconds(targetRest);
        setTimerInitial(targetRest);
        setTimerOpen(true);
        setTimerRunning(true);
      }
    }
    setCompletedByDate((prev) => {
      const currentForDay = prev[selectedDate] ?? {};
      return {
        ...prev,
        [selectedDate]: {
          ...currentForDay,
          [exerciseId]: nextVal,
        },
      };
    });
  };

  const showTemporaryFeedback = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => {
      setStatusFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleRegisterAttendance = async (status: 'completed' | 'missed') => {
    const tonnage =
      status === 'completed'
        ? Math.round(activeWorkoutTonnage * 100) / 100
        : 0;
    const cleanNotes =
      sanitizeTextField(sessionNotes, MAX_NOTES_LENGTH, '') || null;

    const newAttendance: AttendanceLog = {
      log_date: selectedDate,
      workout_code: activeWorkoutCode,
      status,
      notes: cleanNotes,
      tonnage_kg: tonnage,
      created_at: new Date().toISOString(),
    };

    const nextAttendance = [
      ...attendanceLogs.filter((a) => a.log_date !== selectedDate),
      newAttendance,
    ].sort((a, b) => b.log_date.localeCompare(a.log_date));
    setAttendanceLogs(nextAttendance);

    let snapshotRows: ExerciseLog[] = [];
    if (status === 'completed' && activeWorkout.exercises.length > 0) {
      snapshotRows = activeWorkout.exercises.map((ex) => {
        const w = Math.min(
          MAX_WEIGHT_KG,
          sanitizeNonNegativeNumber(weights[ex.id] ?? ex.defaultKg, 0)
        );
        const r = Math.min(
          MAX_REPS,
          sanitizeNonNegativeNumber(repsMap[ex.id] ?? ex.reps, 0, true)
        );
        return {
          log_date: selectedDate,
          workout_code: activeWorkoutCode,
          exercise_id: ex.id,
          exercise_name: ex.name,
          muscle_group: ex.muscleGroup,
          work_weight_kg: w,
          reps_performed: r,
          sets_performed: ex.sets,
          tonnage_kg: Math.round(w * r * ex.sets * 100) / 100,
          created_at: new Date().toISOString(),
        };
      });

      setExerciseLogs((prev) => [
        ...prev.filter(
          (row) =>
            !(
              row.log_date === selectedDate &&
              row.workout_code === activeWorkoutCode
            )
        ),
        ...snapshotRows,
      ]);

      // Marca todos os exercícios do dia como checados visualmente
      const allDoneForDay: Record<string, boolean> = {};
      for (const ex of activeWorkout.exercises) {
        allDoneForDay[ex.id] = true;
      }
      setCompletedByDate((prev) => ({
        ...prev,
        [selectedDate]: allDoneForDay,
      }));
    }

    if (user && accessMode === 'cloud' && supabase) {
      const userId = user.id;
      const queueAttendanceAndSnapshots = () => {
        enqueuePendingSync(userId, (q) => {
          q.attendanceUpserts[selectedDate] = {
            log_date: selectedDate,
            workout_code: activeWorkoutCode,
            status,
            notes: cleanNotes,
            tonnage_kg: tonnage,
          };
          if (status === 'completed' && snapshotRows.length > 0) {
            q.exerciseSnapshots[`${selectedDate}:${activeWorkoutCode}`] = {
              log_date: selectedDate,
              workout_code: activeWorkoutCode,
              rows: snapshotRows.map((row) => ({
                log_date: row.log_date,
                workout_code: row.workout_code,
                exercise_id: row.exercise_id,
                exercise_name: row.exercise_name,
                muscle_group: row.muscle_group,
                work_weight_kg: row.work_weight_kg,
                reps_performed: row.reps_performed,
                sets_performed: row.sets_performed,
              })),
            };
          }
        });
      };

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        queueAttendanceAndSnapshots();
      } else {
        setSyncingCloud(true);
        try {
          const attUpsert = await supabase.from('attendance_logs').upsert(
            {
              user_id: userId,
              log_date: selectedDate,
              workout_code: activeWorkoutCode,
              status,
              notes: cleanNotes,
              tonnage_kg: tonnage,
            },
            { onConflict: 'user_id,log_date' }
          );

          if (attUpsert.error && !isSchemaMissingError(attUpsert.error)) {
            queueAttendanceAndSnapshots();
          } else if (status === 'completed' && snapshotRows.length > 0) {
            const delRes = await supabase
              .from('exercise_logs')
              .delete()
              .eq('user_id', userId)
              .eq('log_date', selectedDate)
              .eq('workout_code', activeWorkoutCode);

            const insRes = await supabase.from('exercise_logs').insert(
              snapshotRows.map((row) => ({
                user_id: userId,
                log_date: row.log_date,
                workout_code: row.workout_code,
                exercise_id: row.exercise_id,
                exercise_name: row.exercise_name,
                muscle_group: row.muscle_group,
                work_weight_kg: row.work_weight_kg,
                reps_performed: row.reps_performed,
                sets_performed: row.sets_performed,
              }))
            );

            if (
              (delRes.error && !isSchemaMissingError(delRes.error)) ||
              (insRes.error && !isSchemaMissingError(insRes.error))
            ) {
              enqueuePendingSync(userId, (q) => {
                q.exerciseSnapshots[`${selectedDate}:${activeWorkoutCode}`] = {
                  log_date: selectedDate,
                  workout_code: activeWorkoutCode,
                  rows: snapshotRows.map((row) => ({
                    log_date: row.log_date,
                    workout_code: row.workout_code,
                    exercise_id: row.exercise_id,
                    exercise_name: row.exercise_name,
                    muscle_group: row.muscle_group,
                    work_weight_kg: row.work_weight_kg,
                    reps_performed: row.reps_performed,
                    sets_performed: row.sets_performed,
                  })),
                };
              });
            }
          }
        } catch {
          queueAttendanceAndSnapshots();
        } finally {
          setSyncingCloud(false);
        }
      }
    }

    showTemporaryFeedback(
      status === 'completed'
        ? `Treino ${activeWorkoutCode} concluído e salvo (${tonnage.toLocaleString('pt-BR')} kg).`
        : `Falta registrada em ${formatDateBr(selectedDate)}.`
    );
  };

  // Cronômetro controles
  const startTimerPreset = (seconds: number) => {
    setTimerInitial(seconds);
    setTimerSeconds(seconds);
    setTimerRunning(true);
    setTimerOpen(true);
  };

  // Configuração Semanal na aba Config
  const handleScheduleChange = (dayKey: DayOfWeekKey, code: WorkoutCode) => {
    const updatedSchedule: ScheduleMap = { ...schedule, [dayKey]: code };
    handleUpdatePlan({
      ...activePlan,
      schedule: updatedSchedule,
    });
  };

  const chartTheme = useMemo(
    () =>
      theme === 'dark'
        ? {
            grid: '#27272a',
            axis: '#71717a',
            tick: '#a1a1aa',
            tooltipBg: '#09090b',
            tooltipBorder: '#27272a',
            tooltipText: '#ffffff',
            lineStroke: '#ffffff',
            gradientStop: '#ffffff',
            barFill: '#e4e4e7',
          }
        : {
            grid: '#e4e4e7',
            axis: '#a1a1aa',
            tick: '#52525b',
            tooltipBg: '#ffffff',
            tooltipBorder: '#e4e4e7',
            tooltipText: '#09090b',
            lineStroke: '#09090b',
            gradientStop: '#09090b',
            barFill: '#18181b',
          },
    [theme]
  );

  // Opções de exercício no gráfico (ficha atual + histórico preservado)
  const chartExerciseOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: {
      id: string;
      name: string;
      workoutCode: string;
      defaultKg: number;
      reps: number;
    }[] = [];

    for (const ex of allUserExercises) {
      if (seen.has(ex.id)) continue;
      seen.add(ex.id);
      options.push({
        id: ex.id,
        name: ex.name,
        workoutCode: ex.workoutCode,
        defaultKg: ex.defaultKg,
        reps: ex.reps,
      });
    }

    for (const log of exerciseLogs) {
      if (seen.has(log.exercise_id)) continue;
      seen.add(log.exercise_id);
      options.push({
        id: log.exercise_id,
        name: log.exercise_name,
        workoutCode: `${log.workout_code} • Histórico`,
        defaultKg: log.work_weight_kg,
        reps: log.reps_performed,
      });
    }

    return options;
  }, [allUserExercises, exerciseLogs]);

  const effectiveChartExercise = useMemo(
    () =>
      chartExerciseOptions.find((e) => e.id === selectedChartExerciseId) ??
      chartExerciseOptions[0] ??
      null,
    [chartExerciseOptions, selectedChartExerciseId]
  );

  // Analytics & KPIs
  const analytics = useMemo(() => {
    const completedCount = attendanceLogs.filter(
      (a) => a.status === 'completed'
    ).length;
    const missedCount = attendanceLogs.filter(
      (a) => a.status === 'missed'
    ).length;
    const totalTrackedSessions = completedCount + missedCount;
    const consistencyPct =
      totalTrackedSessions > 0
        ? Math.round((completedCount / totalTrackedSessions) * 100)
        : 0;

    const totalTonnageKg = attendanceLogs
      .filter((a) => a.status === 'completed')
      .reduce(
        (acc, row) => acc + sanitizeNonNegativeNumber(row.tonnage_kg, 0),
        0
      );
    const totalTonnageTons = totalTonnageKg / 1000;

    const totalSets = exerciseLogs.reduce(
      (acc, row) => acc + sanitizeNonNegativeNumber(row.sets_performed, 0, true),
      0
    );

    // Heatmap de 28 dias (27 dias atrás até hoje)
    const attendanceMap = new Map<string, AttendanceLog>();
    for (const row of attendanceLogs) {
      attendanceMap.set(row.log_date, row);
    }

    const heatmapDays: {
      iso: string;
      label: string;
      status: 'completed' | 'missed' | 'rest';
      workoutCode: WorkoutCode;
    }[] = [];

    for (let offset = -27; offset <= 0; offset += 1) {
      const iso = addDaysIso(todayIso, offset);
      const log = attendanceMap.get(iso);
      const dKey = String(parseIsoDateLocal(iso).getDay()) as DayOfWeekKey;
      const scheduledCode = schedule[dKey] ?? REST_CODE;
      const status: 'completed' | 'missed' | 'rest' =
        log?.status === 'completed'
          ? 'completed'
          : log?.status === 'missed'
            ? 'missed'
            : 'rest';

      heatmapDays.push({
        iso,
        label: formatShortDateBr(iso),
        status,
        workoutCode: log?.workout_code ?? scheduledCode,
      });
    }

    // Evolução de carga para exercício selecionado
    const filteredLogs = effectiveChartExercise
      ? exerciseLogs
          .filter((l) => l.exercise_id === effectiveChartExercise.id)
          .sort((a, b) => a.log_date.localeCompare(b.log_date))
      : [];

    const progressionData = !effectiveChartExercise
      ? []
      : filteredLogs.length > 0
        ? filteredLogs.map((l) => ({
            date: formatShortDateBr(l.log_date),
            fullDate: formatDateBr(l.log_date),
            peso: l.work_weight_kg,
            reps: l.reps_performed,
          }))
        : [
            {
              date: 'Base',
              fullDate: 'Carga Inicial Configurada',
              peso: sanitizeNonNegativeNumber(
                weights[effectiveChartExercise.id] ??
                  effectiveChartExercise.defaultKg,
                0
              ),
              reps: effectiveChartExercise.reps,
            },
          ];

    // Volume muscular semanal baseado na agenda atual (séries válidas planejadas na semana)
    const muscleMap = new Map<string, number>();
    const sevenDaysAgo = addDaysIso(todayIso, -6);
    const recentLogs = exerciseLogs.filter(
      (l) => l.log_date >= sevenDaysAgo && l.log_date <= todayIso
    );

    if (recentLogs.length > 0) {
      for (const row of recentLogs) {
        muscleMap.set(
          row.muscle_group,
          (muscleMap.get(row.muscle_group) ?? 0) +
            sanitizeNonNegativeNumber(row.sets_performed, 0, true)
        );
      }
    } else {
      for (const day of DAYS_OF_WEEK) {
        const wCode = schedule[day.key];
        for (const ex of workouts[wCode]?.exercises ?? []) {
          muscleMap.set(
            ex.muscleGroup,
            (muscleMap.get(ex.muscleGroup) ?? 0) + ex.sets
          );
        }
      }
    }

    const muscleVolumeData = Array.from(muscleMap.entries())
      .map(([muscle, series]) => ({ muscle, series }))
      .sort((a, b) => b.series - a.series);

    const chronologicalJournal = [...attendanceLogs].sort((a, b) =>
      b.log_date.localeCompare(a.log_date)
    );

    return {
      completedCount,
      missedCount,
      consistencyPct,
      totalTonnageTons,
      totalSets,
      heatmapDays,
      progressionData,
      muscleVolumeData,
      usedPlannedMuscleVolume: recentLogs.length === 0,
      chronologicalJournal,
    };
  }, [
    attendanceLogs,
    effectiveChartExercise,
    exerciseLogs,
    schedule,
    todayIso,
    weights,
    workouts,
  ]);

  const effectiveNotionFilter =
    notionWorkoutFilter === 'ALL' || workouts[notionWorkoutFilter]
      ? notionWorkoutFilter
      : 'ALL';

  // Geradores Notion Markdown & CSV
  const notionMarkdown = useMemo(
    () =>
      generateWorkoutMarkdown(
        workouts,
        schedule,
        weights,
        formatDateBr(todayIso),
        effectiveNotionFilter,
        activePlan.name
      ),
    [
      workouts,
      schedule,
      weights,
      todayIso,
      effectiveNotionFilter,
      activePlan.name,
    ]
  );

  const handleExportJson = () => {
    const payload: BackupPayload = {
      version: '3.0',
      exportedAt: new Date().toISOString(),
      schedule,
      workouts,
      weeklyPlans,
      activePlanId: activePlan.id,
      customCatalog,
      weights,
      attendanceLogs,
      exerciseLogs,
    };
    downloadTextFile(
      `fithub-mono-backup-${todayIso}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setBackupNotice({
      type: 'ok',
      text: 'Backup .JSON exportado com sucesso.',
    });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_FILE_BYTES) {
        setBackupNotice({
          type: 'err',
          text: 'O arquivo JSON excede o limite máximo de segurança de 2 MB.',
        });
        return;
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = validateAndSanitizeBackup(parsed);
      if (!result.valid || !result.data) {
        setBackupNotice({
          type: 'err',
          text: result.error ?? 'Estrutura de backup inválida.',
        });
        return;
      }

      let nextPlansSnapshot = weeklyPlans;
      let nextActiveIdSnapshot = activePlan.id;

      if (result.data.weeklyPlans && result.data.weeklyPlans.length > 0) {
        nextPlansSnapshot = result.data.weeklyPlans;
        nextActiveIdSnapshot =
          result.data.activePlanId ?? result.data.weeklyPlans[0].id;
      } else {
        const importedWorkouts = result.data.workouts
          ? ensureRestWorkout(result.data.workouts)
          : cloneWorkoutsMap(activePlan.workouts);
        const updatedPlan: WeeklyPlan = {
          ...activePlan,
          workouts: importedWorkouts,
          schedule: result.data.schedule,
        };
        nextPlansSnapshot = weeklyPlans.map((p) =>
          p.id === activePlan.id ? updatedPlan : p
        );
      }

      setWeeklyPlans(nextPlansSnapshot);
      setActivePlanId(nextActiveIdSnapshot);
      syncWeeklyPlansToCloud(nextPlansSnapshot, nextActiveIdSnapshot);

      if (result.data.customCatalog) {
        setCustomCatalog((prev) =>
          mergeCatalogs(prev, result.data?.customCatalog ?? [])
        );
        for (const item of result.data.customCatalog) {
          if (!item.isSystem) {
            void syncCustomExerciseToCloud(item);
          }
        }
      }

      setWeights(result.data.weights);
      setAttendanceLogs(result.data.attendanceLogs);
      setExerciseLogs(result.data.exerciseLogs);

      if (user && accessMode === 'cloud' && supabase) {
        const userId = user.id;
        setSyncingCloud(true);
        try {
          if (result.data.attendanceLogs.length > 0) {
            const { error } = await supabase.from('attendance_logs').upsert(
              result.data.attendanceLogs.map((a) => ({
                user_id: userId,
                log_date: a.log_date,
                workout_code: a.workout_code,
                status: a.status,
                notes: a.notes ?? null,
                tonnage_kg: a.tonnage_kg,
              })),
              { onConflict: 'user_id,log_date' }
            );
            if (error && !isSchemaMissingError(error)) {
              enqueuePendingSync(userId, (q) => {
                for (const a of result.data?.attendanceLogs ?? []) {
                  q.attendanceUpserts[a.log_date] = {
                    log_date: a.log_date,
                    workout_code: a.workout_code,
                    status: a.status,
                    notes: a.notes ?? null,
                    tonnage_kg: a.tonnage_kg,
                  };
                }
              });
            }
          }
        } catch {
          enqueuePendingSync(userId, (q) => {
            for (const a of result.data?.attendanceLogs ?? []) {
              q.attendanceUpserts[a.log_date] = {
                log_date: a.log_date,
                workout_code: a.workout_code,
                status: a.status,
                notes: a.notes ?? null,
                tonnage_kg: a.tonnage_kg,
              };
            }
          });
        } finally {
          setSyncingCloud(false);
        }
      }

      setBackupNotice({
        type: 'ok',
        text: `Backup restaurado: ${result.data.attendanceLogs.length} sessões e ${result.data.exerciseLogs.length} registros de exercício.`,
      });
    } catch {
      setBackupNotice({
        type: 'err',
        text: 'Falha ao ler o arquivo. Certifique-se de enviar um .JSON válido.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleExportCsv = () => {
    const csvContent = generateWorkoutCsv(
      workouts,
      weights,
      effectiveNotionFilter
    );
    downloadTextFile(
      `fithub-mono-notion-${todayIso}.csv`,
      csvContent,
      'text/csv;charset=utf-8;'
    );
  };

  const handleCopyMarkdown = async () => {
    await navigator.clipboard.writeText(notionMarkdown);
    setCopiedNotion(true);
    window.setTimeout(() => setCopiedNotion(false), 2000);
  };

  const rootThemeStyle = THEME_CSS_VARS[theme] as React.CSSProperties;

  if (!hydrated) {
    return (
      <main
        style={rootThemeStyle}
        data-theme={theme}
        className="min-h-screen bg-black text-white flex items-center justify-center p-6"
      >
        <div className="flex items-center gap-3 border border-zinc-800 bg-zinc-950 px-5 py-3 rounded-lg font-mono text-xs tracking-widest uppercase text-zinc-400">
          <Dumbbell className="w-4 h-4 text-white animate-pulse" />
          Inicializando FitHub Mono...
        </div>
      </main>
    );
  }

  // Tela Auth Gate Profissional (Login, Cadastro Forte, Recuperação de Senha, Google OAuth e Modo Offline)
  if (accessMode === 'pending' || isPasswordRecovery) {
    return (
      <AuthGate
        theme={theme}
        rootThemeStyle={rootThemeStyle}
        isPasswordRecovery={isPasswordRecovery}
        onToggleTheme={handleToggleTheme}
        onEnterCloudMode={handleEnterCloudMode}
        onEnterLocalMode={handleEnterLocalMode}
        onPasswordRecoveryDone={handlePasswordRecoveryDone}
      />
    );
  }

  return (
    <div
      style={rootThemeStyle}
      data-theme={theme}
      className="min-h-screen bg-black text-white pb-24"
    >
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-black/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-white text-black flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-sm font-bold tracking-wider uppercase">
                  FITHUB MONO
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-zinc-800 bg-zinc-950 font-mono text-[10px] text-zinc-400">
                  {accessMode === 'cloud' && user ? (
                    <>
                      <Cloud className="w-3 h-3 text-white" />
                      {syncingCloud ? 'SINCRONIZANDO' : 'CLOUD SYNC'}
                    </>
                  ) : (
                    <>
                      <CloudOff className="w-3 h-3 text-zinc-400" />
                      MODO OFFLINE
                    </>
                  )}
                </span>
                {accessMode === 'cloud' && user && pendingSyncCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void flushPendingQueue(user.id)}
                    title="Sincronizar alterações pendentes da fila offline agora"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-zinc-600 bg-zinc-900 font-mono text-[10px] text-white hover:border-white transition-colors"
                  >
                    <RefreshCw
                      className={`w-2.5 h-2.5 ${
                        syncingCloud ? 'animate-spin' : ''
                      }`}
                    />
                    SYNC PENDENTE ({pendingSyncCount})
                  </button>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 font-mono">
                {accessMode === 'cloud' && user
                  ? user.email
                  : 'Persistência Isolada (:offline)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Alternar para modo claro'
                  : 'Alternar para modo escuro'
              }
              title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
              className="p-2 rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
            >
              {theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setTimerOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-xs font-mono text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
            >
              <Timer className="w-3.5 h-3.5" />
              {timerRunning ? formatTimerSeconds(timerSeconds) : 'Cronômetro'}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Trocar modo de acesso / Sair"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {accessMode === 'cloud' ? 'Sair' : 'Auth'}
              </span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 pb-3">
          <nav className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl border border-zinc-800 bg-zinc-950">
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-2 ${
                activeTab === 'daily'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" />
              <span>Treino Diário</span>
            </button>

            <button
              type="button"
              onClick={() => openBuilderForDay(selectedDayKey)}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-2 ${
                activeTab === 'builder'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Treino Semanal</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-2 ${
                activeTab === 'analytics'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Performance</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('config')}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-2 ${
                activeTab === 'config'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Importar &amp; Exportar</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* ================= ABA 1: TREINO DIÁRIO, PRESENÇA E CARGAS ================= */}
        {activeTab === 'daily' && (
          <section className="space-y-5">
            {/* Barra Semanal DOM a SÁB + Plano Semanal Ativo + Navegação de Data */}
            <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Calendar className="w-4 h-4 text-zinc-400" />
                  <span className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                    Treino Semanal:
                  </span>
                  {weeklyPlans.length > 1 ? (
                    <select
                      aria-label="Selecionar treino semanal ativo"
                      value={activePlan.id}
                      onChange={(e) => handleSelectActivePlan(e.target.value)}
                      className="bg-black border border-zinc-700 rounded-lg px-2.5 py-1 font-mono text-xs font-semibold text-white focus:outline-none focus:border-white"
                    >
                      {weeklyPlans.map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {plan.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded border border-zinc-800 bg-black text-white">
                      {activePlan.name}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => openBuilderForDay(selectedDayKey)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-800 bg-black font-mono text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-white transition-colors"
                  >
                    <CalendarDays className="w-3 h-3" />
                    Gerenciar Semanal
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDate(addDaysIso(selectedDate, -7))}
                    className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white hover:border-zinc-600"
                    title="Semana anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    className="bg-black border border-zinc-800 rounded-lg px-2.5 py-1 font-mono text-xs text-white focus:outline-none focus:border-white"
                  />

                  <button
                    type="button"
                    onClick={() => setSelectedDate(addDaysIso(selectedDate, 7))}
                    className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white hover:border-zinc-600"
                    title="Próxima semana"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  {selectedDate !== todayIso && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(todayIso)}
                      className="px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 font-mono text-[11px] text-white hover:bg-white hover:text-black transition-colors"
                    >
                      Hoje
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {weekDates.map((d) => {
                  const isSelected = d.iso === selectedDate;
                  const isToday = d.iso === todayIso;
                  const plannedCode = schedule[d.dayKey] ?? REST_CODE;
                  const log = attendanceLogs.find((a) => a.log_date === d.iso);

                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setSelectedDate(d.iso)}
                      className={`flex flex-col items-center justify-between py-2.5 px-1 rounded-lg border transition-all ${
                        isSelected
                          ? 'bg-white text-black border-white'
                          : 'bg-zinc-900/60 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      <span
                        className={`font-mono text-[10px] tracking-wider ${
                          isSelected ? 'text-black font-bold' : 'text-zinc-500'
                        }`}
                      >
                        {d.short}
                      </span>
                      <span className="font-mono text-sm font-bold my-0.5">
                        {d.dayNumber}
                      </span>
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded max-w-full truncate ${
                          isSelected
                            ? 'bg-black text-white'
                            : 'bg-black/60 text-zinc-400 border border-zinc-800'
                        }`}
                      >
                        {plannedCode}
                      </span>
                      <div className="h-1.5 mt-1 flex items-center">
                        {log?.status === 'completed' && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? 'bg-black' : 'bg-white'
                            }`}
                          />
                        )}
                        {log?.status === 'missed' && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full border ${
                              isSelected ? 'border-black' : 'border-zinc-400'
                            }`}
                          />
                        )}
                        {!log && isToday && (
                          <span
                            className={`w-1 h-1 rounded-full ${
                              isSelected ? 'bg-black/50' : 'bg-zinc-600'
                            }`}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cabeçalho do Treino e Botões de Frequência */}
            <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-white text-black font-bold">
                      {activeWorkout.code}
                    </span>
                    <span className="font-mono text-xs text-zinc-400">
                      {formatDateBr(selectedDate)}
                    </span>
                    {currentAttendance && (
                      <span
                        className={`font-mono text-[11px] px-2 py-0.5 rounded border ${
                          currentAttendance.status === 'completed'
                            ? 'bg-white text-black border-white font-semibold'
                            : 'bg-zinc-900 text-zinc-300 border-dashed border-zinc-500'
                        }`}
                      >
                        {currentAttendance.status === 'completed'
                          ? 'PRESENÇA CONFIRMADA (FUI)'
                          : 'FALTA REGISTRADA'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openBuilderForDay(selectedDayKey)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-zinc-800 bg-black font-mono text-[11px] text-zinc-400 hover:border-zinc-600 hover:text-white transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      Editar no Semanal
                    </button>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                    {activeWorkout.title}
                  </h2>
                  <p className="text-sm text-zinc-400">
                    {activeWorkout.subtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleRegisterAttendance('completed')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-black font-medium text-xs sm:text-sm hover:bg-zinc-200 transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Concluir Treino (Fui)
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRegisterAttendance('missed')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-200 font-medium text-xs sm:text-sm hover:border-white hover:text-white transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    Registrar Falta (Faltei)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-zinc-800">
                <div className="md:col-span-2">
                  <input
                    type="text"
                    maxLength={MAX_NOTES_LENGTH}
                    value={sessionNotes}
                    onChange={(e) =>
                      setSessionNotesByDate((prev) => ({
                        ...prev,
                        [selectedDate]: e.target.value,
                      }))
                    }
                    placeholder="Observações da sessão (ex: sono, RPE, progressão, dor articular)..."
                    className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                  />
                </div>
                <div className="flex items-center justify-between md:justify-end gap-4 px-3 py-2 rounded-lg border border-zinc-800 bg-black">
                  <span className="text-xs text-zinc-400">
                    Tonelagem Estimada
                  </span>
                  <span className="font-mono text-sm font-bold text-white">
                    {activeWorkoutTonnage.toLocaleString('pt-BR')} kg
                  </span>
                </div>
              </div>

              {statusFeedback && (
                <div className="border border-zinc-700 bg-zinc-900 text-white font-mono text-xs px-3 py-2 rounded-lg flex items-center justify-between">
                  <span>{statusFeedback}</span>
                  <button
                    type="button"
                    onClick={() => setStatusFeedback(null)}
                    className="text-zinc-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Tabela de Exercícios, Treino Vazio ou Estado REST */}
            {activeWorkout.code === REST_CODE ? (
              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-10 text-center space-y-3">
                <div className="w-10 h-10 rounded-full border border-zinc-800 bg-zinc-900 mx-auto flex items-center justify-center">
                  <Clock className="w-5 h-5 text-zinc-400" />
                </div>
                <h3 className="text-base font-semibold text-white">
                  Dia de Descanso Programado (REST)
                </h3>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Recuperação neural e muscular dentro de &ldquo;
                  {activePlan.name}&rdquo;. Você pode editar a semana em
                  &ldquo;Treino Semanal&rdquo; ou importar outra ficha em
                  &ldquo;Importar &amp; Exportar&rdquo;.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => openBuilderForDay(selectedDayKey)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-white hover:border-white transition-colors"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    Editar no Treino Semanal
                  </button>
                </div>
              </div>
            ) : activeWorkout.exercises.length === 0 ? (
              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-10 text-center space-y-3">
                <div className="w-10 h-10 rounded-full border border-zinc-800 bg-zinc-900 mx-auto flex items-center justify-center">
                  <Dumbbell className="w-5 h-5 text-zinc-400" />
                </div>
                <h3 className="text-base font-semibold text-white">
                  O treino {activeWorkout.code} ainda não tem exercícios
                </h3>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Escolha exercícios prontos da base dentro do &ldquo;Treino
                  Semanal&rdquo; ou importe uma ficha via Markdown/CSV.
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => openBuilderForDay(selectedDayKey)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar Exercícios ao {activeWorkout.code}
                  </button>
                </div>
              </div>
            ) : (
              <div className="border border-zinc-800 bg-zinc-950 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[820px]">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-zinc-900/70 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                        <th className="py-3 px-4 w-12 text-center">Feito</th>
                        <th className="py-3 px-4">Exercício</th>
                        <th className="py-3 px-4">Aquecimento</th>
                        <th className="py-3 px-4">Preparatória</th>
                        <th className="py-3 px-4">Séries Válidas</th>
                        <th className="py-3 px-4 w-44">Carga 100% (kg)</th>
                        <th className="py-3 px-4 w-28">Reps Feitas</th>
                        <th className="py-3 px-4 text-right">Volume</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/80 text-sm">
                      {activeWorkout.exercises.map((ex) => {
                        const workKg = sanitizeNonNegativeNumber(
                          weights[ex.id] ?? ex.defaultKg,
                          0
                        );
                        const repsDone = sanitizeNonNegativeNumber(
                          repsMap[ex.id] ?? ex.reps,
                          0,
                          true
                        );
                        const warmupKg = calcPercentageKg(workKg, ex.warmupPct);
                        const prepKg = calcPercentageKg(workKg, ex.prepPct);
                        const isChecked = Boolean(
                          completedByDate[selectedDate]?.[ex.id]
                        );
                        const baselineKg =
                          previousExerciseWeights[ex.id] ?? ex.defaultKg;
                        const deltaKg =
                          Math.round((workKg - baselineKg) * 100) / 100;
                        const exTonnage =
                          Math.round(workKg * repsDone * ex.sets * 100) / 100;

                        return (
                          <tr
                            key={ex.id}
                            className={`transition-colors ${
                              isChecked
                                ? 'bg-zinc-900/60'
                                : 'hover:bg-zinc-900/30'
                            }`}
                          >
                            <td className="py-3.5 px-4 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleExerciseDone(
                                    ex.id,
                                    ex.restSeconds
                                  )
                                }
                                aria-label={`Marcar ${ex.name} como concluído`}
                                className={`w-6 h-6 rounded-md border inline-flex items-center justify-center transition-colors ${
                                  isChecked
                                    ? 'bg-white text-black border-white'
                                    : 'bg-black text-transparent border-zinc-700 hover:border-zinc-400'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </td>

                            <td className="py-3.5 px-4">
                              <div
                                className={`font-medium ${
                                  isChecked
                                    ? 'text-zinc-400 line-through'
                                    : 'text-white'
                                }`}
                              >
                                {ex.name}
                              </div>
                              <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500 mt-0.5">
                                <span>{ex.muscleGroup}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    startTimerPreset(
                                      sanitizeRestSeconds(ex.restSeconds, 90)
                                    )
                                  }
                                  title="Iniciar cronômetro de descanso deste exercício"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded border border-zinc-800 bg-black text-[10px] text-zinc-400 hover:border-zinc-600 hover:text-white transition-colors"
                                >
                                  <Timer className="w-2.5 h-2.5" />
                                  {sanitizeRestSeconds(ex.restSeconds, 90)}s
                                </button>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              {warmupKg !== null ? (
                                <div className="space-y-0.5">
                                  <div className="font-mono text-xs font-semibold text-white">
                                    {formatKg(warmupKg)}
                                  </div>
                                  <div className="font-mono text-[11px] text-zinc-500">
                                    {ex.warmupLabel}
                                  </div>
                                </div>
                              ) : (
                                <span className="font-mono text-xs text-zinc-600">
                                  —
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              {prepKg !== null ? (
                                <div className="space-y-0.5">
                                  <div className="font-mono text-xs font-semibold text-white">
                                    {formatKg(prepKg)}
                                  </div>
                                  <div className="font-mono text-[11px] text-zinc-500">
                                    {ex.prepLabel}
                                  </div>
                                </div>
                              ) : (
                                <span className="font-mono text-xs text-zinc-600">
                                  —
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <span className="font-mono text-xs text-zinc-300">
                                {ex.validLabel}
                              </span>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min={0}
                                  max={MAX_WEIGHT_KG}
                                  step={0.5}
                                  value={workKg}
                                  onChange={(e) =>
                                    handleWeightChange(ex.id, e.target.value)
                                  }
                                  className="w-20 bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-sm font-semibold text-white focus:outline-none focus:border-white"
                                />
                                <span
                                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded border ${
                                    deltaKg > 0
                                      ? 'border-white bg-white text-black font-bold'
                                      : deltaKg < 0
                                        ? 'border-zinc-700 text-zinc-400'
                                        : 'border-zinc-800 text-zinc-600'
                                  }`}
                                >
                                  {deltaKg > 0
                                    ? `+${deltaKg}`
                                    : deltaKg < 0
                                      ? `${deltaKg}`
                                      : '0'}
                                </span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <input
                                type="number"
                                min={0}
                                max={MAX_REPS}
                                step={1}
                                value={repsDone}
                                onChange={(e) =>
                                  handleRepsChange(ex.id, e.target.value)
                                }
                                className="w-16 bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-sm text-white focus:outline-none focus:border-white"
                              />
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono text-xs text-zinc-300">
                              {exTonnage.toLocaleString('pt-BR')} kg
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ================= ABA 2: TREINO SEMANAL (PLANOS, DIAS, DESCANSO, CARGAS & BANCO DE EXERCÍCIOS) ================= */}
        {activeTab === 'builder' && (
          <section>
            <WorkoutBuilder
              key={builderMountKey}
              plans={weeklyPlans}
              activePlanId={activePlan.id}
              weights={weights}
              catalog={fullCatalog}
              initialSelectedDayKey={builderInitialDayKey}
              onSelectActivePlan={handleSelectActivePlan}
              onUpdatePlan={handleUpdatePlan}
              onCreatePlan={handleCreatePlan}
              onDeletePlan={handleDeletePlan}
              onCreateCustomCatalogExercise={handleCreateCustomCatalogExercise}
              onGoToImporter={() => setActiveTab('config')}
            />
          </section>
        )}

        {/* ================= ABA 3: PERFORMANCE & DESEMPENHO ================= */}
        {activeTab === 'analytics' && (
          <section className="space-y-6">
            {/* 4 Cards de KPI */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-medium">Taxa de Constância</span>
                  <Flame className="w-4 h-4 text-white" />
                </div>
                <div className="font-mono text-3xl font-bold text-white">
                  {analytics.consistencyPct}%
                </div>
                <p className="font-mono text-[11px] text-zinc-500">
                  Idas vs. Faltas registradas
                </p>
              </div>

              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-medium">
                    Presenças vs. Faltas
                  </span>
                  <Activity className="w-4 h-4 text-white" />
                </div>
                <div className="font-mono text-3xl font-bold text-white">
                  {analytics.completedCount}
                  <span className="text-zinc-600 mx-1.5">/</span>
                  <span className="text-zinc-400">{analytics.missedCount}</span>
                </div>
                <p className="font-mono text-[11px] text-zinc-500">
                  Treinos concluídos / Faltas
                </p>
              </div>

              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-medium">
                    Tonelagem Total Levantada
                  </span>
                  <TrendingUp className="w-4 h-4 text-white" />
                </div>
                <div className="font-mono text-3xl font-bold text-white">
                  {analytics.totalTonnageTons.toFixed(2)} t
                </div>
                <p className="font-mono text-[11px] text-zinc-500">
                  Volume acumulado em sessões FUI
                </p>
              </div>

              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-medium">
                    Total de Séries Registradas
                  </span>
                  <Dumbbell className="w-4 h-4 text-white" />
                </div>
                <div className="font-mono text-3xl font-bold text-white">
                  {analytics.totalSets}
                </div>
                <p className="font-mono text-[11px] text-zinc-500">
                  Séries válidas contabilizadas
                </p>
              </div>
            </div>

            {/* Heatmap de Constância (28 dias) */}
            <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Heatmap de Constância (28 dias)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Histórico diário das últimas 4 semanas.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-white inline-block" />
                    Fui / Treinei
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded border border-dashed border-zinc-500 inline-block" />
                    Faltei
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-zinc-900/50 border border-zinc-800 inline-block" />
                    Descanso
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {analytics.heatmapDays.map((cell) => (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell.iso);
                      setActiveTab('daily');
                    }}
                    title={`${formatDateBr(cell.iso)} • ${cell.workoutCode} • ${cell.status}`}
                    className={`p-2 sm:p-3 rounded-lg border text-left transition-opacity hover:opacity-90 ${
                      cell.status === 'completed'
                        ? 'bg-white text-black border-white'
                        : cell.status === 'missed'
                          ? 'bg-black text-zinc-300 border-dashed border-zinc-500'
                          : 'bg-zinc-900/50 text-zinc-500 border-zinc-800'
                    }`}
                  >
                    <div className="font-mono text-[10px] font-bold">
                      {cell.label}
                    </div>
                    <div className="font-mono text-[10px] opacity-80 truncate">
                      {cell.workoutCode}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Gráficos Recharts Monocromáticos */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Evolução de Carga AreaChart */}
              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Evolução de Carga (kg)
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Progressão histórica do exercício selecionado.
                    </p>
                  </div>

                  {chartExerciseOptions.length > 0 && (
                    <select
                      value={effectiveChartExercise?.id ?? ''}
                      onChange={(e) => setSelectedChartExerciseId(e.target.value)}
                      className="bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-white max-w-[230px]"
                    >
                      {chartExerciseOptions.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          [{ex.workoutCode}] {ex.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="h-64 w-full">
                  {analytics.progressionData.length === 0 ? (
                    <div className="h-full flex items-center justify-center border border-dashed border-zinc-800 rounded-lg text-xs text-zinc-500 font-mono">
                      Adicione exercícios em &ldquo;Meus Treinos&rdquo; para acompanhar a progressão.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={analytics.progressionData}
                        margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient
                            id="monoWeightGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor={chartTheme.gradientStop}
                              stopOpacity={0.32}
                            />
                            <stop
                              offset="95%"
                              stopColor={chartTheme.gradientStop}
                              stopOpacity={0.02}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          stroke={chartTheme.grid}
                          strokeDasharray="3 3"
                        />
                        <XAxis
                          dataKey="date"
                          stroke={chartTheme.axis}
                          tick={{ fill: chartTheme.tick, fontSize: 11 }}
                        />
                        <YAxis
                          stroke={chartTheme.axis}
                          tick={{ fill: chartTheme.tick, fontSize: 11 }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartTheme.tooltipBg,
                            borderColor: chartTheme.tooltipBorder,
                            borderRadius: '8px',
                            color: chartTheme.tooltipText,
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="peso"
                          name="Carga (kg)"
                          stroke={chartTheme.lineStroke}
                          strokeWidth={2}
                          fill="url(#monoWeightGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Volume Muscular BarChart */}
              <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Volume Muscular Semanal
                  </h2>
                  <p className="text-xs text-zinc-400">
                    {analytics.usedPlannedMuscleVolume
                      ? 'Séries válidas semanais conforme agenda configurada (registre treinos para medir o realizado).'
                      : 'Total de séries válidas realizadas nos últimos 7 dias por grupo muscular.'}
                  </p>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.muscleVolumeData}
                      margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke={chartTheme.grid}
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="muscle"
                        stroke={chartTheme.axis}
                        tick={{ fill: chartTheme.tick, fontSize: 10 }}
                      />
                      <YAxis
                        stroke={chartTheme.axis}
                        tick={{ fill: chartTheme.tick, fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartTheme.tooltipBg,
                          borderColor: chartTheme.tooltipBorder,
                          borderRadius: '8px',
                          color: chartTheme.tooltipText,
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="series"
                        name="Séries Válidas"
                        fill={chartTheme.barFill}
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Diário Histórico */}
            <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-white" />
                <h2 className="text-base font-semibold text-white">
                  Diário Histórico de Sessões
                </h2>
              </div>

              {analytics.chronologicalJournal.length === 0 ? (
                <p className="text-xs text-zinc-500 font-mono py-6 text-center border border-dashed border-zinc-800 rounded-lg">
                  Nenhuma sessão registrada ainda. Conclua um treino ou registre
                  uma falta na aba &ldquo;Treino Diário&rdquo;.
                </p>
              ) : (
                <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-lg overflow-hidden">
                  {analytics.chronologicalJournal.map((entry) => (
                    <div
                      key={entry.log_date}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-black/40"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono text-[11px] px-2 py-0.5 rounded font-bold ${
                            entry.status === 'completed'
                              ? 'bg-white text-black'
                              : 'border border-dashed border-zinc-500 text-zinc-300'
                          }`}
                        >
                          {entry.status === 'completed' ? 'FUI' : 'FALTEI'}
                        </span>
                        <span className="font-mono text-xs text-white">
                          {formatDateBr(entry.log_date)}
                        </span>
                        <span className="font-mono text-xs px-2 py-0.5 rounded border border-zinc-800 bg-zinc-900 text-zinc-300">
                          {entry.workout_code}
                        </span>
                        {entry.notes && (
                          <span className="text-xs text-zinc-400">
                            — {entry.notes}
                          </span>
                        )}
                      </div>

                      <div className="font-mono text-xs text-zinc-300">
                        {entry.status === 'completed'
                          ? `${sanitizeNonNegativeNumber(entry.tonnage_kg, 0).toLocaleString('pt-BR')} kg`
                          : '0 kg'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ================= ABA 4: IMPORTAR, CONFIGURAÇÃO SEMANAL, BACKUP JSON & EXPORTADOR NOTION ================= */}
        {activeTab === 'config' && (
          <section className="space-y-6">
            {/* Importador de Treinos (Markdown & CSV) */}
            <WorkoutImporter
              catalog={fullCatalog}
              onApplyImport={handleApplyWorkoutImport}
            />

            {/* Seletor de Configuração Semanal */}
            <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Configuração Rápida de &ldquo;{activePlan.name}&rdquo;
                </h2>
                <p className="text-xs text-zinc-400">
                  Defina qual treino ou descanso (REST) corresponde a cada dia
                  da semana dentro do Treino Semanal ativo.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
                {DAYS_OF_WEEK.map((day) => {
                  const val = schedule[day.key];
                  return (
                    <div
                      key={day.key}
                      className="border border-zinc-800 bg-black rounded-lg p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-white">
                          {day.short}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          {day.full}
                        </span>
                      </div>
                      <select
                        value={
                          Object.prototype.hasOwnProperty.call(workouts, val)
                            ? val
                            : REST_CODE
                        }
                        onChange={(e) =>
                          handleScheduleChange(day.key, e.target.value)
                        }
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-2 py-1.5 font-mono text-xs text-white focus:outline-none focus:border-white"
                      >
                        {orderedWorkoutCodes.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                        <option value={REST_CODE}>{REST_CODE}</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Backup JSON */}
            <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Backup Completo (.JSON)
                </h2>
                <p className="text-xs text-zinc-400">
                  Exporte ou importe seus treinos personalizados, exercícios,
                  agenda, cargas e todo o histórico.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-black font-medium text-xs sm:text-sm hover:bg-zinc-200 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Exportar Backup .JSON
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-700 bg-zinc-900 text-white font-medium text-xs sm:text-sm hover:border-white transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Importar Backup .JSON
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </div>

              {backupNotice && (
                <p className="font-mono text-xs px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-white">
                  {backupNotice.text}
                </p>
              )}
            </div>

            {/* Exportador Notion (Markdown + CSV) */}
            <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Exportador Notion (Markdown &amp; CSV)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Tabelas geradas automaticamente com suas cargas de trabalho
                    100%, aquecimento e preparatória em kg (prontas para
                    reimportar ou colar no Notion).
                  </p>
                </div>

                <select
                  value={effectiveNotionFilter}
                  onChange={(e) => setNotionWorkoutFilter(e.target.value)}
                  className="bg-black border border-zinc-800 rounded-lg px-3 py-1.5 font-mono text-xs text-white focus:outline-none focus:border-white"
                >
                  <option value="ALL">
                    Todos os Treinos ({orderedWorkoutCodes.join(', ') || 'Nenhum'})
                  </option>
                  {orderedWorkoutCodes.map((code) => (
                    <option key={code} value={code}>
                      Somente {code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white text-black font-medium text-xs hover:bg-zinc-200 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedNotion ? 'Copiado para Notion!' : 'Copiar Markdown'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `fithub-mono-notion-${todayIso}.md`,
                      notionMarkdown,
                      'text/markdown;charset=utf-8;'
                    )
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-white font-medium text-xs hover:border-white transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Baixar .MD
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-white font-medium text-xs hover:border-white transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Baixar .CSV
                </button>
              </div>

              <pre className="w-full max-h-80 overflow-auto rounded-lg border border-zinc-800 bg-black p-4 font-mono text-xs text-zinc-300 leading-relaxed">
                {notionMarkdown}
              </pre>
            </div>
          </section>
        )}
      </main>

      {/* Cronômetro de Descanso Flutuante */}
      {timerOpen && (
        <aside className="fixed bottom-4 right-4 z-50 w-72 border border-zinc-700 bg-zinc-950 rounded-xl p-4 shadow-2xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-white" />
              <span className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                Descanso
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerOpen(false);
              }}
              aria-label="Fechar cronômetro"
              className="text-zinc-500 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="font-mono text-4xl font-bold tracking-tight text-center text-white py-1">
            {formatTimerSeconds(timerSeconds)}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => startTimerPreset(90)}
              className="py-1.5 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-xs text-white hover:border-white"
            >
              90s
            </button>
            <button
              type="button"
              onClick={() => startTimerPreset(120)}
              className="py-1.5 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-xs text-white hover:border-white"
            >
              120s
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerSeconds((prev) => prev + 30);
                setTimerRunning(true);
              }}
              className="py-1.5 rounded-md border border-zinc-800 bg-zinc-900 font-mono text-xs text-white hover:border-white inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3 h-3" />
              30s
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setTimerRunning((prev) => !prev)}
              className="py-2 rounded-md bg-white text-black font-medium text-xs hover:bg-zinc-200 inline-flex items-center justify-center gap-1.5"
            >
              {timerRunning ? (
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
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(timerInitial);
              }}
              className="py-2 rounded-md border border-zinc-800 bg-zinc-900 text-zinc-300 font-medium text-xs hover:text-white inline-flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Zerar
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
