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
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Disc,
  Download,
  Dumbbell,
  FileSpreadsheet,
  FileText,
  Flame,
  History,
  LogOut,
  Minus,
  Moon,
  Pencil,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCw,
  Scale,
  Settings,
  ShieldAlert,
  Smartphone,
  Sun,
  Timer,
  Trash2,
  TrendingUp,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import AuthGate from '@/components/AuthGate';
import ExerciseSwapModal from '@/components/ExerciseSwapModal';
import ExerciseVideoModal, {
  type ExerciseVideoModalContext,
} from '@/components/ExerciseVideoModal';
import PlateCalculatorModal from '@/components/PlateCalculatorModal';
import RestTimer from '@/components/RestTimer';
import SharePlanModal from '@/components/SharePlanModal';
import WorkoutBuilder from '@/components/WorkoutBuilder';
import WorkoutImporter from '@/components/WorkoutImporter';
import {
  type ExerciseCatalogItem,
  SYSTEM_EXERCISE_CATALOG,
  mergeCatalogs,
} from '@/lib/exercise-catalog';
import {
  MAX_BODY_WEIGHT_KG,
  MAX_IMPORT_FILE_BYTES,
  MAX_NOTES_LENGTH,
  MAX_REPS,
  MAX_SETS,
  MAX_WEIGHT_KG,
  MIN_BODY_WEIGHT_KG,
  getScopedStorageKey,
  isDangerousObjectKey,
  sanitizeTextField,
} from '@/lib/security';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  type AttendanceLog,
  type BackupPayload,
  type BodyWeightLog,
  DAYS_OF_WEEK,
  DEFAULT_SCHEDULE,
  DEFAULT_WEEKLY_PLAN_ID,
  DEFAULT_WORKOUTS,
  type DayOfWeekKey,
  type ExerciseDefinition,
  type ExerciseLog,
  REST_CODE,
  type RirValue,
  type ScheduleMap,
  type SetEntry,
  WEEK_DAYS_MON_FIRST,
  type WeeklyPlan,
  type WeeklyPlansState,
  type WorkoutCode,
  type WorkoutsMap,
  applyDeloadWeight,
  buildPrepLabel,
  buildValidLabel,
  buildWarmupLabel,
  calcPercentageKg,
  cloneWorkoutsMap,
  createDefaultWeeklyPlan,
  ensureRestWorkout,
  estimateOneRepMax,
  formatKg,
  generateUniquePlanId,
  getAllWorkoutExercises,
  getDefaultWeightsFromWorkouts,
  getOrderedWorkoutCodes,
  parseWeeklyPlansEnvelope,
  sanitizeNonNegativeNumber,
  sanitizeRestSeconds,
  validateAndSanitizeBackup,
  validateAndSanitizeBodyWeightLogs,
  validateAndSanitizeCatalogItems,
  validateAndSanitizeSetLogsByDate,
  validateAndSanitizeVideoUrlsMap,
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
  BODY_WEIGHT_LOGS: 'fithub_mono_body_weight_logs_v1',
  SET_LOGS: 'fithub_mono_set_logs_v1',
  SWAPS_BY_DATE: 'fithub_mono_swaps_by_date_v1',
  DELOAD_MODE: 'fithub_mono_deload_mode_v1',
  VIDEO_URLS: 'fithub_mono_video_urls_v1',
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
  LS_KEYS.BODY_WEIGHT_LOGS,
  LS_KEYS.SET_LOGS,
  LS_KEYS.SWAPS_BY_DATE,
  LS_KEYS.DELOAD_MODE,
  LS_KEYS.VIDEO_URLS,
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
  bodyWeightUpserts: Record<string, BodyWeightLog>;
  bodyWeightDeletes: Record<string, boolean>;
}

function createEmptyPendingQueue(): PendingSyncQueue {
  return {
    attendanceUpserts: {},
    exerciseSnapshots: {},
    customExercises: {},
    bodyWeightUpserts: {},
    bodyWeightDeletes: {},
  };
}

function countPendingQueueItems(queue: PendingSyncQueue): number {
  return (
    (queue.plansEnvelope ? 1 : 0) +
    Object.keys(queue.attendanceUpserts).length +
    Object.keys(queue.exerciseSnapshots).length +
    Object.keys(queue.customExercises).length +
    Object.keys(queue.bodyWeightUpserts).length +
    Object.keys(queue.bodyWeightDeletes).length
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
    bodyWeightUpserts:
      parsed.bodyWeightUpserts && typeof parsed.bodyWeightUpserts === 'object'
        ? parsed.bodyWeightUpserts
        : {},
    bodyWeightDeletes:
      parsed.bodyWeightDeletes && typeof parsed.bodyWeightDeletes === 'object'
        ? parsed.bodyWeightDeletes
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
  bodyWeightLogs: BodyWeightLog[];
  setLogsByDate: Record<string, Record<string, SetEntry[]>>;
  swapsByDate: Record<string, Record<string, ExerciseDefinition>>;
  deloadMode: boolean;
  customVideoUrls: Record<string, string>;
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

  const savedBodyWeights = validateAndSanitizeBodyWeightLogs(
    safeJsonParse<unknown>(
      readScopedStorageItem(LS_KEYS.BODY_WEIGHT_LOGS, scope),
      []
    )
  );
  const savedSetLogs = validateAndSanitizeSetLogsByDate(
    safeJsonParse<unknown>(readScopedStorageItem(LS_KEYS.SET_LOGS, scope), {})
  );
  const savedSwaps = safeJsonParse<
    Record<string, Record<string, ExerciseDefinition>>
  >(readScopedStorageItem(LS_KEYS.SWAPS_BY_DATE, scope), {});
  const savedDeload =
    readScopedStorageItem(LS_KEYS.DELOAD_MODE, scope) === 'true';
  const savedVideoUrls = validateAndSanitizeVideoUrlsMap(
    safeJsonParse<unknown>(readScopedStorageItem(LS_KEYS.VIDEO_URLS, scope), {})
  );

  return {
    plans: loadedPlans,
    activePlanId: loadedActivePlanId,
    customCatalog: savedCustomCatalog,
    weights: sanitizedWeights,
    repsMap: sanitizedReps,
    completedByDate: savedCompleted,
    attendanceLogs: Array.isArray(savedAttendance) ? savedAttendance : [],
    exerciseLogs: Array.isArray(savedExerciseLogs) ? savedExerciseLogs : [],
    bodyWeightLogs: savedBodyWeights,
    setLogsByDate: savedSetLogs,
    swapsByDate:
      savedSwaps && typeof savedSwaps === 'object' && !Array.isArray(savedSwaps)
        ? savedSwaps
        : {},
    deloadMode: savedDeload,
    customVideoUrls: savedVideoUrls,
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
  const [bodyWeightLogs, setBodyWeightLogs] = useState<BodyWeightLog[]>([]);
  const [setLogsByDate, setSetLogsByDate] = useState<
    Record<string, Record<string, SetEntry[]>>
  >({});
  const [swapsByDate, setSwapsByDate] = useState<
    Record<string, Record<string, ExerciseDefinition>>
  >({});
  const [deloadMode, setDeloadMode] = useState(false);
  const [customVideoUrls, setCustomVideoUrls] = useState<
    Record<string, string>
  >({});
  const [expandedSetRows, setExpandedSetRows] = useState<
    Record<string, boolean>
  >({});
  const [sessionNotesByDate, setSessionNotesByDate] = useState<
    Record<string, string>
  >({});
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Analytics & Evolução Corporal
  const [selectedChartExerciseId, setSelectedChartExerciseId] =
    useState<string>('a-voador');
  const [bwDateInput, setBwDateInput] = useState<string>('2026-01-01');
  const [bwWeightInput, setBwWeightInput] = useState<string>('');
  const [bwNotesInput, setBwNotesInput] = useState<string>('');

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

  // Modais: Calculadora de Anilhas, Máquina Ocupada (Swap) e Compartilhamento QR
  const [plateCalcModal, setPlateCalcModal] = useState<{
    exerciseId?: string;
    exerciseName: string;
    stageLabel: string;
    targetKg: number;
    allowApply: boolean;
  } | null>(null);
  const [swapModalOriginalEx, setSwapModalOriginalEx] =
    useState<ExerciseDefinition | null>(null);
  const [videoModalExercise, setVideoModalExercise] =
    useState<ExerciseVideoModalContext | null>(null);
  const [shareModalState, setShareModalState] = useState<{
    open: boolean;
    planId?: string;
    incomingToken?: string | null;
  }>({ open: false });

  // Cronômetro flutuante de precisão (Date.now()) + Screen Wake Lock
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerInitial, setTimerInitial] = useState(90);
  const [timerEndTimeMs, setTimerEndTimeMs] = useState<number | null>(null);

  const [wakeLockSupported, setWakeLockSupported] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockSentinelRef = useRef<WakeLockSentinel | null>(null);
  const wakeLockWantedRef = useRef(false);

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
    setBodyWeightLogs(data.bodyWeightLogs);
    setSetLogsByDate(data.setLogsByDate);
    setSwapsByDate(data.swapsByDate);
    setDeloadMode(data.deloadMode);
    setCustomVideoUrls(data.customVideoUrls);
    setExpandedSetRows({});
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
    setBodyWeightLogs([]);
    setSetLogsByDate({});
    setSwapsByDate({});
    setDeloadMode(false);
    setCustomVideoUrls({});
    setExpandedSetRows({});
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

        for (const [dateKey] of Object.entries(queue.bodyWeightDeletes)) {
          try {
            const { error } = await supabase
              .from('body_weight_logs')
              .delete()
              .eq('user_id', userId)
              .eq('log_date', dateKey);
            if (!error || isSchemaMissingError(error)) {
              delete queue.bodyWeightDeletes[dateKey];
            }
          } catch {
            // Mantém na fila
          }
        }

        for (const [dateKey, bw] of Object.entries(queue.bodyWeightUpserts)) {
          try {
            const { error } = await supabase.from('body_weight_logs').upsert(
              {
                user_id: userId,
                log_date: bw.log_date,
                weight_kg: bw.weight_kg,
                notes: bw.notes ?? null,
              },
              { onConflict: 'user_id,log_date' }
            );
            if (!error || isSchemaMissingError(error)) {
              delete queue.bodyWeightUpserts[dateKey];
            }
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
        const [schedRes, workoutsRes, catalogRes, attRes, exRes, bwRes] =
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
            supabase
              .from('body_weight_logs')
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

        if (!bwRes.error && Array.isArray(bwRes.data)) {
          const mappedBw = validateAndSanitizeBodyWeightLogs(
            bwRes.data.map((row) => ({
              id: row.id,
              log_date: String(row.log_date),
              weight_kg: row.weight_kg,
              notes: row.notes ?? null,
              created_at: row.created_at,
            }))
          );
          const pendingBwValues = Object.values(
            remainingQueue.bodyWeightUpserts
          );
          const mergedBw = [
            ...mappedBw.filter(
              (b) =>
                !remainingQueue.bodyWeightUpserts[b.log_date] &&
                !remainingQueue.bodyWeightDeletes[b.log_date]
            ),
            ...pendingBwValues,
          ].sort((a, b) => a.log_date.localeCompare(b.log_date));
          setBodyWeightLogs(mergedBw);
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
      setBwDateInput(nowIso);

      if (typeof navigator !== 'undefined') {
        setWakeLockSupported('wakeLock' in navigator);
        if ('serviceWorker' in navigator) {
          void navigator.serviceWorker.register('/sw.js').catch(() => {});
        }
      }

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const rawHash = window.location.hash.startsWith('#')
          ? window.location.hash.slice(1)
          : window.location.hash;
        const hashParams = new URLSearchParams(rawHash);

        // Caso o Supabase redirecione callbacks, tokens ou erros para a raiz (/),
        // encaminhamos para a tela personalizada /auth/confirm
        if (
          params.has('token_hash') ||
          params.has('error_code') ||
          params.has('error_description') ||
          hashParams.has('access_token') ||
          hashParams.has('error_code') ||
          hashParams.has('error_description')
        ) {
          window.location.replace(
            `/auth/confirm${window.location.search}${window.location.hash}`
          );
          return;
        }

        const shareParam = params.get('share');
        if (shareParam) {
          setShareModalState({
            open: true,
            incomingToken: shareParam,
          });
          window.history.replaceState({}, '', window.location.pathname);
        }
      }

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

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.BODY_WEIGHT_LOGS, activeStorageScope),
      JSON.stringify(bodyWeightLogs)
    );
  }, [bodyWeightLogs, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.SET_LOGS, activeStorageScope),
      JSON.stringify(setLogsByDate)
    );
  }, [setLogsByDate, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.SWAPS_BY_DATE, activeStorageScope),
      JSON.stringify(swapsByDate)
    );
  }, [swapsByDate, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.DELOAD_MODE, activeStorageScope),
      deloadMode ? 'true' : 'false'
    );
  }, [deloadMode, hydrated, activeStorageScope]);

  useEffect(() => {
    if (!hydrated || !activeStorageScope) return;
    localStorage.setItem(
      getScopedStorageKey(LS_KEYS.VIDEO_URLS, activeStorageScope),
      JSON.stringify(customVideoUrls)
    );
  }, [customVideoUrls, hydrated, activeStorageScope]);

  const handleSaveCustomVideoUrl = useCallback(
    (lookupKey: string, url: string | null) => {
      if (!lookupKey || isDangerousObjectKey(lookupKey)) return;
      setCustomVideoUrls((prev) => {
        const next = { ...prev };
        if (!url) {
          delete next[lookupKey];
        } else {
          next[lookupKey] = url;
        }
        return next;
      });
    },
    []
  );

  // Screen Wake Lock (manter tela do celular acesa durante o treino)
  const requestScreenWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinelRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener('release', () => {
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const handleToggleWakeLock = useCallback(async () => {
    if (wakeLockActive && wakeLockSentinelRef.current) {
      wakeLockWantedRef.current = false;
      try {
        await wakeLockSentinelRef.current.release();
      } catch {
        // Ignora
      }
      wakeLockSentinelRef.current = null;
      setWakeLockActive(false);
      return;
    }
    wakeLockWantedRef.current = true;
    await requestScreenWakeLock();
  }, [wakeLockActive, requestScreenWakeLock]);

  useEffect(() => {
    const onVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        wakeLockWantedRef.current &&
        (!wakeLockSentinelRef.current || wakeLockSentinelRef.current.released)
      ) {
        void requestScreenWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void wakeLockSentinelRef.current?.release().catch(() => {});
    };
  }, [requestScreenWakeLock]);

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

  // Slots efetivos do dia (considerando substituições temporárias de "Máquina Ocupada")
  const effectiveDailySlots = useMemo(() => {
    const swapsToday = swapsByDate[selectedDate] ?? {};
    return activeWorkout.exercises.map((origEx) => {
      const swapped = Object.prototype.hasOwnProperty.call(
        swapsToday,
        origEx.id
      )
        ? swapsToday[origEx.id]
        : undefined;
      return {
        origEx,
        ex: swapped ?? origEx,
        isSwapped: Boolean(swapped),
      };
    });
  }, [activeWorkout.exercises, swapsByDate, selectedDate]);

  // Histórico por exercício antes da data selecionada (delta de carga, PRs e sugestão de subir carga)
  const exerciseBestHistory = useMemo(() => {
    const map: Record<
      string,
      {
        lastKg: number;
        maxKg: number;
        max1RM: number;
        lastLog: ExerciseLog;
      }
    > = {};
    const sorted = [...exerciseLogs]
      .filter((e) => e.log_date < selectedDate)
      .sort((a, b) => a.log_date.localeCompare(b.log_date));

    for (const item of sorted) {
      const est1rm = estimateOneRepMax(
        item.work_weight_kg,
        item.reps_performed
      );
      const prev = map[item.exercise_id];
      if (!prev) {
        map[item.exercise_id] = {
          lastKg: item.work_weight_kg,
          maxKg: item.work_weight_kg,
          max1RM: est1rm,
          lastLog: item,
        };
      } else {
        prev.lastKg = item.work_weight_kg;
        prev.maxKg = Math.max(prev.maxKg, item.work_weight_kg);
        prev.max1RM = Math.max(prev.max1RM, est1rm);
        prev.lastLog = item;
      }
    }
    return map;
  }, [exerciseLogs, selectedDate]);

  const activeWorkoutTonnage = useMemo(() => {
    const daySetsMap = setLogsByDate[selectedDate] ?? {};
    return effectiveDailySlots.reduce((acc, { ex }) => {
      const customSets = daySetsMap[ex.id];
      if (customSets && customSets.length > 0) {
        const setsVol = customSets.reduce(
          (sum, s) => sum + s.kg * s.reps,
          0
        );
        return acc + setsVol;
      }
      const baseW = sanitizeNonNegativeNumber(
        weights[ex.id] ?? ex.defaultKg,
        0
      );
      const effectiveW = deloadMode ? applyDeloadWeight(baseW) : baseW;
      const r = sanitizeNonNegativeNumber(repsMap[ex.id] ?? ex.reps, 0, true);
      const effectiveSets = deloadMode ? Math.max(1, ex.sets - 1) : ex.sets;
      return acc + effectiveW * r * effectiveSets;
    }, 0);
  }, [
    effectiveDailySlots,
    setLogsByDate,
    selectedDate,
    weights,
    deloadMode,
    repsMap,
  ]);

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

  // Controles exatos do Cronômetro de Academia (baseados em Date.now())
  const startTimerPreset = useCallback((seconds: number) => {
    const safe = Math.max(0, Math.round(seconds));
    setTimerInitial(safe);
    setTimerSeconds(safe);
    if (safe > 0) {
      setTimerEndTimeMs(Date.now() + safe * 1000);
      setTimerRunning(true);
    } else {
      setTimerEndTimeMs(null);
      setTimerRunning(false);
    }
    setTimerOpen(true);
  }, []);

  const handleTimerTogglePause = useCallback(() => {
    if (timerRunning) {
      setTimerRunning(false);
      setTimerEndTimeMs(null);
      return;
    }
    const base = timerSeconds > 0 ? timerSeconds : timerInitial;
    setTimerSeconds(base);
    setTimerEndTimeMs(Date.now() + base * 1000);
    setTimerRunning(true);
  }, [timerRunning, timerSeconds, timerInitial]);

  const handleTimerAddSeconds = useCallback(
    (delta: number) => {
      const nextSec = Math.max(1, timerSeconds + delta);
      setTimerSeconds(nextSec);
      setTimerInitial((prev) => Math.max(prev, nextSec));
      setTimerEndTimeMs(Date.now() + nextSec * 1000);
      setTimerRunning(true);
    },
    [timerSeconds]
  );

  const handleTimerReset = useCallback(() => {
    setTimerRunning(false);
    setTimerEndTimeMs(null);
    setTimerSeconds(timerInitial);
  }, [timerInitial]);

  const handleTimerSyncRemaining = useCallback(
    (remainingSeconds: number, finished: boolean) => {
      setTimerSeconds((prev) =>
        prev === remainingSeconds ? prev : remainingSeconds
      );
      if (finished) {
        setTimerRunning(false);
        setTimerEndTimeMs(null);
      }
    },
    []
  );

  const showTemporaryFeedback = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => {
      setStatusFeedback((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // Handlers de Treino Diário, Série a Série + RIR, Swap e Deload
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
        startTimerPreset(targetRest);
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

  const buildInitialSetEntries = (
    ex: ExerciseDefinition,
    workKg: number,
    reps: number
  ): SetEntry[] => {
    const targetCount = deloadMode ? Math.max(1, ex.sets - 1) : ex.sets;
    return Array.from({ length: targetCount }, (_, idx) => ({
      setNumber: idx + 1,
      kg: workKg,
      reps,
      rir: 1,
      done: false,
    }));
  };

  const handleToggleExpandSets = (
    ex: ExerciseDefinition,
    currentWorkKg: number,
    currentReps: number
  ) => {
    const isOpening = !expandedSetRows[ex.id];
    setExpandedSetRows((prev) => ({ ...prev, [ex.id]: isOpening }));
    if (isOpening && !setLogsByDate[selectedDate]?.[ex.id]) {
      const initial = buildInitialSetEntries(ex, currentWorkKg, currentReps);
      setSetLogsByDate((prev) => ({
        ...prev,
        [selectedDate]: {
          ...(prev[selectedDate] ?? {}),
          [ex.id]: initial,
        },
      }));
    }
  };

  const handleUpdateSetEntry = (
    ex: ExerciseDefinition,
    setIdx: number,
    patch: Partial<SetEntry>,
    fallbackKg: number,
    fallbackReps: number
  ) => {
    setSetLogsByDate((prev) => {
      const currentDay = prev[selectedDate] ?? {};
      const existing =
        currentDay[ex.id] ??
        buildInitialSetEntries(ex, fallbackKg, fallbackReps);
      const updated = existing.map((entry, idx) =>
        idx === setIdx ? { ...entry, ...patch } : entry
      );
      return {
        ...prev,
        [selectedDate]: {
          ...currentDay,
          [ex.id]: updated,
        },
      };
    });
  };

  const handleToggleSetDone = (
    ex: ExerciseDefinition,
    setIdx: number,
    fallbackKg: number,
    fallbackReps: number
  ) => {
    const currentDay = setLogsByDate[selectedDate] ?? {};
    const existing =
      currentDay[ex.id] ??
      buildInitialSetEntries(ex, fallbackKg, fallbackReps);
    const targetSet = existing[setIdx];
    if (!targetSet) return;
    const nextDone = !targetSet.done;

    const updated = existing.map((entry, idx) =>
      idx === setIdx ? { ...entry, done: nextDone } : entry
    );

    setSetLogsByDate((prev) => ({
      ...prev,
      [selectedDate]: {
        ...(prev[selectedDate] ?? {}),
        [ex.id]: updated,
      },
    }));

    if (nextDone) {
      const targetRest = sanitizeRestSeconds(ex.restSeconds, 90);
      if (targetRest > 0) {
        startTimerPreset(targetRest);
      }
    }

    const allSetsDone = updated.length > 0 && updated.every((s) => s.done);
    setCompletedByDate((prev) => ({
      ...prev,
      [selectedDate]: {
        ...(prev[selectedDate] ?? {}),
        [ex.id]: allSetsDone,
      },
    }));
  };

  const handleAddExtraSet = (
    ex: ExerciseDefinition,
    fallbackKg: number,
    fallbackReps: number
  ) => {
    setSetLogsByDate((prev) => {
      const currentDay = prev[selectedDate] ?? {};
      const existing =
        currentDay[ex.id] ??
        buildInitialSetEntries(ex, fallbackKg, fallbackReps);
      if (existing.length >= MAX_SETS) return prev;
      const last = existing[existing.length - 1];
      const nextSet: SetEntry = {
        setNumber: existing.length + 1,
        kg: last ? last.kg : fallbackKg,
        reps: last ? last.reps : fallbackReps,
        rir: last ? last.rir : 1,
        done: false,
      };
      return {
        ...prev,
        [selectedDate]: {
          ...currentDay,
          [ex.id]: [...existing, nextSet],
        },
      };
    });
  };

  const handleRemoveLastSet = (ex: ExerciseDefinition) => {
    setSetLogsByDate((prev) => {
      const currentDay = prev[selectedDate] ?? {};
      const existing = currentDay[ex.id];
      if (!existing || existing.length <= 1) return prev;
      return {
        ...prev,
        [selectedDate]: {
          ...currentDay,
          [ex.id]: existing.slice(0, -1),
        },
      };
    });
  };

  // Substituição temporária na sessão ("Máquina Ocupada")
  const handleSelectDailySubstitute = (
    origEx: ExerciseDefinition,
    item: ExerciseCatalogItem
  ) => {
    const swapId = `swap-${origEx.id}-${item.id}`;
    const warmupPct = item.defaultWarmupPct ?? null;
    const prepPct = item.defaultPrepPct ?? null;
    const swappedDef: ExerciseDefinition = {
      id: swapId,
      catalogId: item.id,
      name: item.name,
      muscleGroup: item.muscleGroup,
      equipment: item.equipment,
      warmupPct,
      warmupLabel: buildWarmupLabel(warmupPct),
      prepPct,
      prepLabel: buildPrepLabel(prepPct),
      validLabel: buildValidLabel(origEx.sets, origEx.reps),
      sets: origEx.sets,
      reps: origEx.reps,
      defaultKg: sanitizeNonNegativeNumber(
        weights[swapId] ?? origEx.defaultKg,
        20
      ),
      restSeconds: origEx.restSeconds ?? 90,
    };

    setSwapsByDate((prev) => ({
      ...prev,
      [selectedDate]: {
        ...(prev[selectedDate] ?? {}),
        [origEx.id]: swappedDef,
      },
    }));
    setWeights((prev) =>
      prev[swapId] !== undefined
        ? prev
        : { ...prev, [swapId]: swappedDef.defaultKg }
    );
    showTemporaryFeedback(
      `"${origEx.name}" substituído hoje por "${item.name}" (seu Treino Semanal permanece intacto).`
    );
  };

  const handleRestoreOriginalExercise = (origExId: string) => {
    setSwapsByDate((prev) => {
      const currentDay = { ...(prev[selectedDate] ?? {}) };
      delete currentDay[origExId];
      return {
        ...prev,
        [selectedDate]: currentDay,
      };
    });
    showTemporaryFeedback('Exercício original restaurado para a sessão de hoje.');
  };

  // Importação instantânea via Link / QR Code Compartilhado
  const handleImportSharedPlan = (
    sharedPlan: WeeklyPlan,
    weightsOverrides: Record<string, number>
  ) => {
    const existingIds = new Set(weeklyPlans.map((p) => p.id));
    const newId = generateUniquePlanId(sharedPlan.name, existingIds);

    // Remapeia IDs de exercício com o prefixo do novo plano para isolar cargas
    const remappedWeights: Record<string, number> = {};
    const remappedWorkouts: WorkoutsMap = {};
    for (const [code, def] of Object.entries(sharedPlan.workouts)) {
      if (code === REST_CODE) {
        remappedWorkouts[code] = def;
        continue;
      }
      remappedWorkouts[code] = {
        ...def,
        exercises: def.exercises.map((ex, idx) => {
          const nextExId = `${newId}-${ex.id}-${idx + 1}`;
          const kg = sanitizeNonNegativeNumber(
            weightsOverrides[ex.id] ?? ex.defaultKg,
            20
          );
          remappedWeights[nextExId] = kg;
          return {
            ...ex,
            id: nextExId,
            defaultKg: kg,
          };
        }),
      };
    }

    const createdPlan: WeeklyPlan = {
      ...sharedPlan,
      id: newId,
      workouts: ensureRestWorkout(remappedWorkouts),
      createdAt: new Date().toISOString(),
    };

    const nextPlans = [...weeklyPlans, createdPlan];
    setWeeklyPlans(nextPlans);
    setActivePlanId(createdPlan.id);
    setWeights((prev) => ({ ...prev, ...remappedWeights }));
    syncWeeklyPlansToCloud(nextPlans, createdPlan.id);
    setActiveTab('daily');
    showTemporaryFeedback(
      `Treino semanal "${createdPlan.name}" adicionado e ativado com sucesso!`
    );
  };

  // Evolução de Peso Corporal (kg)
  const handleAddBodyWeightLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = sanitizeNonNegativeNumber(bwWeightInput, 0);
    if (
      parsedWeight < MIN_BODY_WEIGHT_KG ||
      parsedWeight > MAX_BODY_WEIGHT_KG
    ) {
      return;
    }
    const cleanDate = bwDateInput || todayIso;
    const cleanNotes = sanitizeTextField(bwNotesInput, 500, '') || null;
    const entry: BodyWeightLog = {
      log_date: cleanDate,
      weight_kg: Math.round(parsedWeight * 10) / 10,
      notes: cleanNotes,
      created_at: new Date().toISOString(),
    };

    setBodyWeightLogs((prev) =>
      [...prev.filter((b) => b.log_date !== cleanDate), entry].sort((a, b) =>
        a.log_date.localeCompare(b.log_date)
      )
    );
    setBwWeightInput('');
    setBwNotesInput('');

    if (user && accessMode === 'cloud' && supabase) {
      const userId = user.id;
      const queueBw = () => {
        enqueuePendingSync(userId, (q) => {
          delete q.bodyWeightDeletes[cleanDate];
          q.bodyWeightUpserts[cleanDate] = entry;
        });
      };
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        queueBw();
        return;
      }
      try {
        const { error } = await supabase.from('body_weight_logs').upsert(
          {
            user_id: userId,
            log_date: entry.log_date,
            weight_kg: entry.weight_kg,
            notes: entry.notes ?? null,
          },
          { onConflict: 'user_id,log_date' }
        );
        if (error && !isSchemaMissingError(error)) {
          queueBw();
        }
      } catch {
        queueBw();
      }
    }
  };

  const handleDeleteBodyWeightLog = async (logDate: string) => {
    setBodyWeightLogs((prev) => prev.filter((b) => b.log_date !== logDate));
    if (user && accessMode === 'cloud' && supabase) {
      const userId = user.id;
      const queueDel = () => {
        enqueuePendingSync(userId, (q) => {
          delete q.bodyWeightUpserts[logDate];
          q.bodyWeightDeletes[logDate] = true;
        });
      };
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        queueDel();
        return;
      }
      try {
        const { error } = await supabase
          .from('body_weight_logs')
          .delete()
          .eq('user_id', userId)
          .eq('log_date', logDate);
        if (error && !isSchemaMissingError(error)) {
          queueDel();
        }
      } catch {
        queueDel();
      }
    }
  };

  const handleRegisterAttendance = async (status: 'completed' | 'missed') => {
    const tonnage =
      status === 'completed'
        ? Math.round(activeWorkoutTonnage * 100) / 100
        : 0;
    const rawNotesWithDeload =
      deloadMode && status === 'completed' && !sessionNotes.includes('[DELOAD]')
        ? `[DELOAD -20%] ${sessionNotes}`.trim()
        : sessionNotes;
    const cleanNotes =
      sanitizeTextField(rawNotesWithDeload, MAX_NOTES_LENGTH, '') || null;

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
    let prCount = 0;

    if (status === 'completed' && effectiveDailySlots.length > 0) {
      const daySetsMap = setLogsByDate[selectedDate] ?? {};

      snapshotRows = effectiveDailySlots.map(({ ex }) => {
        const loggedSets = daySetsMap[ex.id];
        let w: number;
        let r: number;
        let setsCount: number;
        let rowTonnage: number;

        if (loggedSets && loggedSets.length > 0) {
          const activeSets = loggedSets.some((s) => s.done)
            ? loggedSets.filter((s) => s.done)
            : loggedSets;
          setsCount = Math.min(MAX_SETS, activeSets.length);
          w = Math.min(
            MAX_WEIGHT_KG,
            Math.max(...activeSets.map((s) => s.kg), 0)
          );
          const totalReps = activeSets.reduce((acc, s) => acc + s.reps, 0);
          r = Math.min(
            MAX_REPS,
            Math.max(1, Math.round(totalReps / activeSets.length))
          );
          rowTonnage =
            Math.round(
              activeSets.reduce((acc, s) => acc + s.kg * s.reps, 0) * 100
            ) / 100;
        } else {
          const baseW = Math.min(
            MAX_WEIGHT_KG,
            sanitizeNonNegativeNumber(weights[ex.id] ?? ex.defaultKg, 0)
          );
          w = deloadMode ? applyDeloadWeight(baseW) : baseW;
          r = Math.min(
            MAX_REPS,
            sanitizeNonNegativeNumber(repsMap[ex.id] ?? ex.reps, 0, true)
          );
          setsCount = deloadMode ? Math.max(1, ex.sets - 1) : ex.sets;
          rowTonnage = Math.round(w * r * setsCount * 100) / 100;
        }

        const hist = exerciseBestHistory[ex.id];
        const est1rm = estimateOneRepMax(w, r);
        if (hist && (w > hist.maxKg || est1rm > hist.max1RM)) {
          prCount += 1;
        }

        return {
          log_date: selectedDate,
          workout_code: activeWorkoutCode,
          exercise_id: ex.id,
          exercise_name: ex.name,
          muscle_group: ex.muscleGroup,
          work_weight_kg: w,
          reps_performed: r,
          sets_performed: setsCount,
          tonnage_kg: rowTonnage,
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
      for (const { ex } of effectiveDailySlots) {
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
        ? `Treino ${activeWorkoutCode} concluído (${tonnage.toLocaleString('pt-BR')} kg)${
            prCount > 0 ? ` • ★ ${prCount} NOVO(S) PR(S) BATIDO(S)!` : '.'
          }`
        : `Falta registrada em ${formatDateBr(selectedDate)}.`
    );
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
            est1RM: estimateOneRepMax(l.work_weight_kg, l.reps_performed),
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
              est1RM: estimateOneRepMax(
                sanitizeNonNegativeNumber(
                  weights[effectiveChartExercise.id] ??
                    effectiveChartExercise.defaultKg,
                  0
                ),
                effectiveChartExercise.reps
              ),
            },
          ];

    const max1RMSelected = progressionData.reduce(
      (max, d) => Math.max(max, d.est1RM ?? 0),
      0
    );

    // Evolução de Peso Corporal × Força (1RM)
    const sortedBw = [...bodyWeightLogs].sort((a, b) =>
      a.log_date.localeCompare(b.log_date)
    );
    const currentBodyWeight =
      sortedBw.length > 0 ? sortedBw[sortedBw.length - 1].weight_kg : null;
    const initialBodyWeight =
      sortedBw.length > 0 ? sortedBw[0].weight_kg : null;
    const bodyWeightDelta =
      currentBodyWeight !== null && initialBodyWeight !== null
        ? Math.round((currentBodyWeight - initialBodyWeight) * 10) / 10
        : 0;

    // Cruza datas de peso corporal com o último 1RM conhecido do exercício selecionado
    const fallbackBase1RM =
      progressionData.length > 0 ? (progressionData[0].est1RM ?? 0) : 0;
    const bodyWeightChartData = sortedBw.map((bw) => {
      let matched1RM = fallbackBase1RM;
      for (const fl of filteredLogs) {
        if (fl.log_date <= bw.log_date) {
          matched1RM = estimateOneRepMax(fl.work_weight_kg, fl.reps_performed);
        }
      }
      return {
        date: formatShortDateBr(bw.log_date),
        fullDate: formatDateBr(bw.log_date),
        pesoCorporal: bw.weight_kg,
        forca1RM: matched1RM,
      };
    });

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
      max1RMSelected,
      currentBodyWeight,
      bodyWeightDelta,
      bodyWeightChartData,
      sortedBodyWeightDesc: [...sortedBw].reverse(),
      muscleVolumeData,
      usedPlannedMuscleVolume: recentLogs.length === 0,
      chronologicalJournal,
    };
  }, [
    attendanceLogs,
    bodyWeightLogs,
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
      version: '3.1',
      exportedAt: new Date().toISOString(),
      schedule,
      workouts,
      weeklyPlans,
      activePlanId: activePlan.id,
      customCatalog,
      weights,
      attendanceLogs,
      exerciseLogs,
      bodyWeightLogs,
      setLogsByDate,
      customVideoUrls,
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
      if (result.data.bodyWeightLogs) {
        setBodyWeightLogs(result.data.bodyWeightLogs);
      }
      if (result.data.setLogsByDate) {
        setSetLogsByDate(result.data.setLogsByDate);
      }
      if (result.data.customVideoUrls) {
        setCustomVideoUrls((prev) => ({
          ...prev,
          ...result.data?.customVideoUrls,
        }));
      }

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

          <div className="flex flex-wrap items-center gap-2">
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
              onClick={() =>
                setShareModalState({ open: true, planId: activePlan.id })
              }
              title="Compartilhar ou receber Treino Semanal via Link / QR Code"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-xs font-mono text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">QR / Link</span>
            </button>

            {wakeLockSupported && (
              <button
                type="button"
                onClick={() => void handleToggleWakeLock()}
                title={
                  wakeLockActive
                    ? 'Tela acesa ativa durante o treino'
                    : 'Manter tela do celular acesa durante o treino'
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
                  wakeLockActive
                    ? 'bg-white text-black border-white font-bold'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden md:inline">
                  {wakeLockActive ? 'Tela Acesa' : 'Tela'}
                </span>
              </button>
            )}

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
                    <button
                      type="button"
                      onClick={() => setDeloadMode((prev) => !prev)}
                      title="Ativar ou desativar Semana de Deload (-20% nas cargas e -1 série de volume)"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono text-[11px] transition-colors ${
                        deloadMode
                          ? 'bg-white text-black border-white font-bold'
                          : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-600 hover:text-white'
                      }`}
                    >
                      <ShieldAlert className="w-3 h-3" />
                      {deloadMode ? 'DELOAD ATIVO (-20%)' : 'Modo Deload'}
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

              {deloadMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-600 bg-black px-3.5 py-2.5 font-mono text-xs text-zinc-200">
                  <span>
                    <strong>MODO DELOAD (-20%) ATIVO:</strong> Cargas reduzidas
                    em 20% e volume ajustado (-1 série) para regeneração
                    articular e do SNC, preservando suas cargas reais de 100%.
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeloadMode(false)}
                    className="px-2.5 py-1 rounded bg-white text-black text-[11px] font-bold hover:bg-zinc-200"
                  >
                    Sair do Deload
                  </button>
                </div>
              )}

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
                      {effectiveDailySlots.map(({ origEx, ex, isSwapped }) => {
                        const baseWorkKg = sanitizeNonNegativeNumber(
                          weights[ex.id] ?? ex.defaultKg,
                          0
                        );
                        const workKg = deloadMode
                          ? applyDeloadWeight(baseWorkKg)
                          : baseWorkKg;
                        const repsDone = sanitizeNonNegativeNumber(
                          repsMap[ex.id] ?? ex.reps,
                          0,
                          true
                        );
                        const effectiveSetsCount = deloadMode
                          ? Math.max(1, ex.sets - 1)
                          : ex.sets;

                        const warmupKg = calcPercentageKg(workKg, ex.warmupPct);
                        const prepKg = calcPercentageKg(workKg, ex.prepPct);
                        const isChecked = Boolean(
                          completedByDate[selectedDate]?.[ex.id]
                        );

                        const hist = exerciseBestHistory[ex.id];
                        const baselineKg = hist?.lastKg ?? ex.defaultKg;
                        const deltaKg =
                          Math.round((workKg - baselineKg) * 100) / 100;

                        const daySetEntries = setLogsByDate[selectedDate]?.[ex.id];
                        const isExpanded = Boolean(expandedSetRows[ex.id]);
                        const doneSetsCount = daySetEntries
                          ? daySetEntries.filter((s) => s.done).length
                          : isChecked
                            ? effectiveSetsCount
                            : 0;
                        const totalSetsCount = daySetEntries
                          ? daySetEntries.length
                          : effectiveSetsCount;

                        const exTonnage =
                          daySetEntries && daySetEntries.length > 0
                            ? Math.round(
                                daySetEntries.reduce(
                                  (sum, s) => sum + s.kg * s.reps,
                                  0
                                ) * 100
                              ) / 100
                            : Math.round(
                                workKg * repsDone * effectiveSetsCount * 100
                              ) / 100;

                        const topSessionKg =
                          daySetEntries && daySetEntries.length > 0
                            ? Math.max(...daySetEntries.map((s) => s.kg), 0)
                            : workKg;
                        const topSession1RM =
                          daySetEntries && daySetEntries.length > 0
                            ? Math.max(
                                ...daySetEntries.map((s) =>
                                  estimateOneRepMax(s.kg, s.reps)
                                ),
                                0
                              )
                            : estimateOneRepMax(workKg, repsDone);

                        const isNewPr =
                          !deloadMode &&
                          Boolean(hist) &&
                          (topSessionKg > (hist?.maxKg ?? 0) ||
                            topSession1RM > (hist?.max1RM ?? 0));

                        const suggestLoadIncrease =
                          !deloadMode &&
                          !isNewPr &&
                          Boolean(hist?.lastLog) &&
                          (hist?.lastLog.reps_performed ?? 0) >= ex.reps &&
                          (hist?.lastLog.sets_performed ?? 0) >= ex.sets &&
                          baseWorkKg <= (hist?.lastLog.work_weight_kg ?? 0);

                        return (
                          <React.Fragment key={origEx.id}>
                            <tr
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
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVideoModalExercise({
                                        catalogId: ex.catalogId,
                                        name: ex.name,
                                        muscleGroup: ex.muscleGroup,
                                        equipment: ex.equipment,
                                        validLabel: deloadMode
                                          ? `${effectiveSetsCount}x ${ex.reps} reps (Deload)`
                                          : ex.validLabel,
                                        workKg,
                                        warmupKg,
                                        prepKg,
                                        restSeconds: sanitizeRestSeconds(
                                          ex.restSeconds,
                                          90
                                        ),
                                      })
                                    }
                                    title={`Ver vídeo e execução de ${ex.name}`}
                                    className={`font-medium text-left inline-flex items-center gap-1.5 group hover:underline transition-colors ${
                                      isChecked
                                        ? 'text-zinc-400 line-through'
                                        : 'text-white'
                                    }`}
                                  >
                                    <span>{ex.name}</span>
                                    <PlayCircle className="w-3.5 h-3.5 shrink-0 text-zinc-400 group-hover:text-white transition-colors" />
                                  </button>

                                  {isSwapped && (
                                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-zinc-600 bg-zinc-900 text-zinc-200">
                                      HOJE (no lugar de {origEx.name})
                                    </span>
                                  )}

                                  {isNewPr && (
                                    <span className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-white text-black font-bold">
                                      <Award className="w-2.5 h-2.5" />
                                      PR
                                    </span>
                                  )}

                                  {suggestLoadIncrease && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleWeightChange(
                                          ex.id,
                                          String(baseWorkKg + 2.5)
                                        )
                                      }
                                      title="Você bateu a meta na última sessão! Clique para subir +2.5 kg"
                                      className="inline-flex items-center gap-0.5 font-mono text-[10px] px-1.5 py-0.5 rounded border border-white text-white bg-black hover:bg-white hover:text-black transition-colors font-semibold"
                                    >
                                      <ArrowUpRight className="w-2.5 h-2.5" />
                                      Subir +2.5kg
                                    </button>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-zinc-500 mt-1">
                                  <span>{ex.muscleGroup}</span>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVideoModalExercise({
                                        catalogId: ex.catalogId,
                                        name: ex.name,
                                        muscleGroup: ex.muscleGroup,
                                        equipment: ex.equipment,
                                        validLabel: deloadMode
                                          ? `${effectiveSetsCount}x ${ex.reps} reps (Deload)`
                                          : ex.validLabel,
                                        workKg,
                                        warmupKg,
                                        prepKg,
                                        restSeconds: sanitizeRestSeconds(
                                          ex.restSeconds,
                                          90
                                        ),
                                      })
                                    }
                                    title={`Assistir vídeo e guia biomecânico de ${ex.name}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-zinc-700 bg-zinc-900 text-[10px] text-zinc-200 hover:border-white hover:text-white transition-colors"
                                  >
                                    <PlayCircle className="w-2.5 h-2.5" />
                                    Vídeo
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      startTimerPreset(
                                        sanitizeRestSeconds(ex.restSeconds, 90)
                                      )
                                    }
                                    title="Iniciar cronômetro de descanso deste exercício"
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-zinc-800 bg-black text-[10px] text-zinc-400 hover:border-zinc-600 hover:text-white transition-colors"
                                  >
                                    <Timer className="w-2.5 h-2.5" />
                                    {sanitizeRestSeconds(ex.restSeconds, 90)}s
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSwapModalOriginalEx(origEx)
                                    }
                                    title="Máquina ocupada? Substituir este exercício apenas hoje"
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-zinc-800 bg-black text-[10px] text-zinc-400 hover:border-zinc-600 hover:text-white transition-colors"
                                  >
                                    <ArrowLeftRight className="w-2.5 h-2.5" />
                                    {isSwapped ? 'Trocar / Original' : 'Substituir hoje'}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleExpandSets(
                                        ex,
                                        workKg,
                                        repsDone
                                      )
                                    }
                                    title="Abrir registro série a série com RIR / RPE"
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] transition-colors ${
                                      isExpanded
                                        ? 'border-white bg-white text-black font-bold'
                                        : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-600 hover:text-white'
                                    }`}
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="w-2.5 h-2.5" />
                                    ) : (
                                      <ChevronDown className="w-2.5 h-2.5" />
                                    )}
                                    Séries ({doneSetsCount}/{totalSetsCount})
                                  </button>
                                </div>
                              </td>

                              <td className="py-3.5 px-4">
                                {warmupKg !== null ? (
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-xs font-semibold text-white">
                                        {formatKg(warmupKg)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPlateCalcModal({
                                            exerciseName: ex.name,
                                            stageLabel: `Aquecimento (${formatKg(warmupKg)})`,
                                            targetKg: warmupKg,
                                            allowApply: false,
                                          })
                                        }
                                        title="Calcular anilhas do aquecimento"
                                        className="p-0.5 rounded text-zinc-500 hover:text-white"
                                      >
                                        <Disc className="w-3 h-3" />
                                      </button>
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
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-xs font-semibold text-white">
                                        {formatKg(prepKg)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPlateCalcModal({
                                            exerciseName: ex.name,
                                            stageLabel: `Preparatória (${formatKg(prepKg)})`,
                                            targetKg: prepKg,
                                            allowApply: false,
                                          })
                                        }
                                        title="Calcular anilhas da preparatória"
                                        className="p-0.5 rounded text-zinc-500 hover:text-white"
                                      >
                                        <Disc className="w-3 h-3" />
                                      </button>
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
                                <span className="font-mono text-xs text-zinc-300 block">
                                  {deloadMode
                                    ? `${effectiveSetsCount}x ${ex.reps} reps (Deload)`
                                    : ex.validLabel}
                                </span>
                                <span className="font-mono text-[10px] text-zinc-500">
                                  1RM est.: {topSession1RM} kg
                                </span>
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    max={MAX_WEIGHT_KG}
                                    step={0.5}
                                    disabled={deloadMode}
                                    value={workKg}
                                    onChange={(e) =>
                                      handleWeightChange(ex.id, e.target.value)
                                    }
                                    className="w-20 bg-black border border-zinc-800 rounded-lg px-2 py-1.5 font-mono text-sm font-semibold text-white focus:outline-none focus:border-white disabled:opacity-75"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPlateCalcModal({
                                        exerciseId: ex.id,
                                        exerciseName: ex.name,
                                        stageLabel: deloadMode
                                          ? 'Carga Deload (-20%)'
                                          : 'Carga 100% de Trabalho',
                                        targetKg: workKg,
                                        allowApply: !deloadMode,
                                      })
                                    }
                                    title="Abrir Calculadora de Anilhas"
                                    className="p-1.5 rounded-md border border-zinc-800 bg-black text-zinc-400 hover:border-white hover:text-white transition-colors"
                                  >
                                    <Disc className="w-3.5 h-3.5" />
                                  </button>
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
                                {deloadMode && (
                                  <div className="font-mono text-[10px] text-zinc-500 mt-0.5">
                                    Base 100%: {baseWorkKg} kg
                                  </div>
                                )}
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

                            {/* Painel expansível: Registro Série a Série + RIR / RPE */}
                            {isExpanded && (
                              <tr className="bg-black/70">
                                <td colSpan={8} className="px-4 py-3.5">
                                  <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-3.5 space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
                                      <span className="font-mono text-[11px] uppercase tracking-wider text-white font-semibold">
                                        Registro Série a Série + RIR (Repetições
                                        na Reserva) — {ex.name}
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleAddExtraSet(
                                              ex,
                                              workKg,
                                              repsDone
                                            )
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-700 bg-black font-mono text-[11px] text-white hover:border-white"
                                        >
                                          <Plus className="w-3 h-3" />
                                          Série Extra
                                        </button>
                                        {(daySetEntries?.length ?? 0) > 1 && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleRemoveLastSet(ex)
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-800 bg-black font-mono text-[11px] text-zinc-400 hover:text-white"
                                          >
                                            <Minus className="w-3 h-3" />
                                            Remover
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    <div className="space-y-1.5">
                                      {(
                                        daySetEntries ??
                                        buildInitialSetEntries(
                                          ex,
                                          workKg,
                                          repsDone
                                        )
                                      ).map((setRow, sIdx) => (
                                        <div
                                          key={sIdx}
                                          className={`grid grid-cols-12 items-center gap-2 rounded-lg border px-3 py-2 font-mono text-xs ${
                                            setRow.done
                                              ? 'border-zinc-600 bg-zinc-900/70'
                                              : 'border-zinc-800 bg-black'
                                          }`}
                                        >
                                          <div className="col-span-3 sm:col-span-2 flex items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleSetDone(
                                                  ex,
                                                  sIdx,
                                                  workKg,
                                                  repsDone
                                                )
                                              }
                                              aria-label={`Marcar ${sIdx + 1}ª série de ${ex.name}`}
                                              className={`w-5 h-5 rounded border inline-flex items-center justify-center ${
                                                setRow.done
                                                  ? 'bg-white text-black border-white'
                                                  : 'bg-zinc-950 text-transparent border-zinc-700 hover:border-white'
                                              }`}
                                            >
                                              <Check className="w-3 h-3" />
                                            </button>
                                            <span className="text-zinc-300 font-semibold">
                                              {sIdx + 1}ª Série
                                            </span>
                                          </div>

                                          <div className="col-span-3 sm:col-span-3 flex items-center gap-1.5">
                                            <input
                                              type="number"
                                              min={0}
                                              max={MAX_WEIGHT_KG}
                                              step={0.5}
                                              value={setRow.kg}
                                              onChange={(e) =>
                                                handleUpdateSetEntry(
                                                  ex,
                                                  sIdx,
                                                  {
                                                    kg: Math.min(
                                                      MAX_WEIGHT_KG,
                                                      sanitizeNonNegativeNumber(
                                                        e.target.value,
                                                        0
                                                      )
                                                    ),
                                                  },
                                                  workKg,
                                                  repsDone
                                                )
                                              }
                                              className="w-18 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white focus:outline-none focus:border-white"
                                            />
                                            <span className="text-zinc-500 text-[11px]">
                                              kg
                                            </span>
                                          </div>

                                          <div className="col-span-3 sm:col-span-2 flex items-center gap-1.5">
                                            <input
                                              type="number"
                                              min={0}
                                              max={MAX_REPS}
                                              step={1}
                                              value={setRow.reps}
                                              onChange={(e) =>
                                                handleUpdateSetEntry(
                                                  ex,
                                                  sIdx,
                                                  {
                                                    reps: Math.min(
                                                      MAX_REPS,
                                                      sanitizeNonNegativeNumber(
                                                        e.target.value,
                                                        0,
                                                        true
                                                      )
                                                    ),
                                                  },
                                                  workKg,
                                                  repsDone
                                                )
                                              }
                                              className="w-14 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white focus:outline-none focus:border-white"
                                            />
                                            <span className="text-zinc-500 text-[11px]">
                                              reps
                                            </span>
                                          </div>

                                          <div className="col-span-3 sm:col-span-3">
                                            <select
                                              aria-label={`RIR da ${sIdx + 1}ª série`}
                                              value={
                                                setRow.rir === null
                                                  ? ''
                                                  : String(setRow.rir)
                                              }
                                              onChange={(e) => {
                                                const v = e.target.value;
                                                const nextRir: RirValue | null =
                                                  v === '0'
                                                    ? 0
                                                    : v === '1'
                                                      ? 1
                                                      : v === '2'
                                                        ? 2
                                                        : v === '3'
                                                          ? 3
                                                          : null;
                                                handleUpdateSetEntry(
                                                  ex,
                                                  sIdx,
                                                  { rir: nextRir },
                                                  workKg,
                                                  repsDone
                                                );
                                              }}
                                              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-200 focus:outline-none focus:border-white"
                                            >
                                              <option value="">RIR —</option>
                                              <option value="0">
                                                Falha • RIR 0 (RPE 10)
                                              </option>
                                              <option value="1">
                                                RIR 1 (RPE 9)
                                              </option>
                                              <option value="2">
                                                RIR 2 (RPE 8)
                                              </option>
                                              <option value="3">
                                                RIR 3+ (RPE ≤7)
                                              </option>
                                            </select>
                                          </div>

                                          <div className="hidden sm:block sm:col-span-2 text-right text-[11px] text-zinc-400">
                                            1RM:{' '}
                                            {estimateOneRepMax(
                                              setRow.kg,
                                              setRow.reps
                                            )}{' '}
                                            kg
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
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
              onOpenSharePlan={(planId) =>
                setShareModalState({ open: true, planId })
              }
              onPreviewExerciseVideo={(item) => setVideoModalExercise(item)}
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
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white">
                        Evolução de Carga (kg)
                      </h2>
                      {analytics.max1RMSelected > 0 && (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white text-black font-bold">
                          1RM MÁX: {analytics.max1RMSelected} kg
                        </span>
                      )}
                    </div>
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

            {/* Evolução Corporal & Relação Peso × Força (1RM) */}
            <div className="border border-zinc-800 bg-zinc-950 rounded-xl p-5 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-white" />
                    <h2 className="text-base font-semibold text-white">
                      Evolução Corporal &amp; Relação Peso × Força (1RM)
                    </h2>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Registre seu peso corporal (kg) e acompanhe a evolução junto
                    com sua força máxima estimada.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-black text-zinc-300">
                    Peso Atual:{' '}
                    <strong className="text-white">
                      {analytics.currentBodyWeight !== null
                        ? `${analytics.currentBodyWeight} kg`
                        : '—'}
                    </strong>
                  </span>
                  {analytics.currentBodyWeight !== null && (
                    <span className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-black text-zinc-300">
                      Variação:{' '}
                      <strong className="text-white">
                        {analytics.bodyWeightDelta > 0
                          ? `+${analytics.bodyWeightDelta} kg`
                          : `${analytics.bodyWeightDelta} kg`}
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              <form
                onSubmit={(e) => void handleAddBodyWeightLog(e)}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end border border-zinc-800 bg-black rounded-xl p-3.5"
              >
                <div className="sm:col-span-3">
                  <label
                    htmlFor="bw-date-input"
                    className="block font-mono text-[10px] uppercase text-zinc-400 mb-1"
                  >
                    Data
                  </label>
                  <input
                    id="bw-date-input"
                    type="date"
                    required
                    value={bwDateInput}
                    onChange={(e) => setBwDateInput(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-white"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="bw-weight-input"
                    className="block font-mono text-[10px] uppercase text-zinc-400 mb-1"
                  >
                    Peso Corporal (kg) *
                  </label>
                  <input
                    id="bw-weight-input"
                    type="number"
                    required
                    min={MIN_BODY_WEIGHT_KG}
                    max={MAX_BODY_WEIGHT_KG}
                    step={0.1}
                    value={bwWeightInput}
                    onChange={(e) => setBwWeightInput(e.target.value)}
                    placeholder="Ex: 78.5"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="bw-notes-input"
                    className="block font-mono text-[10px] uppercase text-zinc-400 mb-1"
                  >
                    Observação (opcional)
                  </label>
                  <input
                    id="bw-notes-input"
                    type="text"
                    maxLength={200}
                    value={bwNotesInput}
                    onChange={(e) => setBwNotesInput(e.target.value)}
                    placeholder="Ex: Em jejum pela manhã"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full py-2 px-3 rounded-lg bg-white text-black font-medium text-xs hover:bg-zinc-200 transition-colors"
                  >
                    Salvar Peso
                  </button>
                </div>
              </form>

              {analytics.bodyWeightChartData.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-8 h-56 border border-zinc-800 bg-black rounded-xl p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={analytics.bodyWeightChartData}
                        margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                      >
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
                          dataKey="pesoCorporal"
                          name="Peso Corporal (kg)"
                          stroke={chartTheme.lineStroke}
                          strokeWidth={2}
                          fill="url(#monoWeightGradient)"
                        />
                        <Area
                          type="monotone"
                          dataKey="forca1RM"
                          name={`1RM (${effectiveChartExercise?.name ?? 'Exercício'})`}
                          stroke={chartTheme.tick}
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          fillOpacity={0}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="lg:col-span-4 border border-zinc-800 bg-black rounded-xl p-3 max-h-56 overflow-y-auto divide-y divide-zinc-800/80">
                    {analytics.sortedBodyWeightDesc.map((bw) => (
                      <div
                        key={bw.log_date}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-white font-semibold">
                            {bw.weight_kg} kg{' '}
                            <span className="text-zinc-500 font-normal">
                              • {formatDateBr(bw.log_date)}
                            </span>
                          </div>
                          {bw.notes && (
                            <div className="text-[11px] text-zinc-400 truncate">
                              {bw.notes}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteBodyWeightLog(bw.log_date)
                          }
                          aria-label={`Excluir pesagem de ${formatDateBr(bw.log_date)}`}
                          className="p-1 text-zinc-500 hover:text-white shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="font-mono text-xs text-zinc-500 text-center py-4 border border-dashed border-zinc-800 rounded-lg">
                  Nenhuma pesagem registrada ainda. Insira seu peso corporal
                  acima para gerar o gráfico comparativo Peso × Força.
                </p>
              )}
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

      {/* Cronômetro Real de Academia (Timestamp Exato + Som/Vibração + Tela Acesa) */}
      <RestTimer
        open={timerOpen}
        running={timerRunning}
        seconds={timerSeconds}
        initialSeconds={timerInitial}
        endTimeMs={timerEndTimeMs}
        wakeLockActive={wakeLockActive}
        wakeLockSupported={wakeLockSupported}
        onClose={() => {
          setTimerRunning(false);
          setTimerEndTimeMs(null);
          setTimerOpen(false);
        }}
        onStartPreset={startTimerPreset}
        onAddSeconds={handleTimerAddSeconds}
        onTogglePause={handleTimerTogglePause}
        onReset={handleTimerReset}
        onSyncRemaining={handleTimerSyncRemaining}
        onToggleWakeLock={() => void handleToggleWakeLock()}
      />

      {/* Modal: Calculadora de Anilhas Integrada */}
      {plateCalcModal && (
        <PlateCalculatorModal
          exerciseName={plateCalcModal.exerciseName}
          stageLabel={plateCalcModal.stageLabel}
          initialTargetKg={plateCalcModal.targetKg}
          onApplyWeight={
            plateCalcModal.allowApply && plateCalcModal.exerciseId
              ? (newKg) =>
                  handleWeightChange(
                    plateCalcModal.exerciseId as string,
                    String(newKg)
                  )
              : undefined
          }
          onClose={() => setPlateCalcModal(null)}
        />
      )}

      {/* Modal: Máquina Ocupada (Substituição Equivalente Hoje) */}
      {swapModalOriginalEx && (
        <ExerciseSwapModal
          originalExercise={swapModalOriginalEx}
          currentActiveExercise={
            swapsByDate[selectedDate]?.[swapModalOriginalEx.id] ??
            swapModalOriginalEx
          }
          isCurrentlySwapped={Boolean(
            swapsByDate[selectedDate]?.[swapModalOriginalEx.id]
          )}
          catalog={fullCatalog}
          onSelectSubstitute={(item) =>
            handleSelectDailySubstitute(swapModalOriginalEx, item)
          }
          onRestoreOriginal={() =>
            handleRestoreOriginalExercise(swapModalOriginalEx.id)
          }
          onPreviewExerciseVideo={(item) => setVideoModalExercise(item)}
          onClose={() => setSwapModalOriginalEx(null)}
        />
      )}

      {/* Modal: Vídeo de Execução & Guia Biomecânico do Exercício do Momento */}
      {videoModalExercise && (
        <ExerciseVideoModal
          key={`${videoModalExercise.catalogId ?? ''}:${videoModalExercise.name}`}
          exercise={videoModalExercise}
          customVideoUrls={customVideoUrls}
          onSaveCustomVideoUrl={handleSaveCustomVideoUrl}
          onStartRestTimer={(sec) => startTimerPreset(sec)}
          onClose={() => setVideoModalExercise(null)}
        />
      )}

      {/* Modal: Compartilhamento de Treino Semanal via Link & QR Code */}
      {shareModalState.open && (
        <SharePlanModal
          plans={weeklyPlans}
          defaultPlanId={shareModalState.planId ?? activePlan.id}
          weights={weights}
          initialIncomingToken={shareModalState.incomingToken}
          onImportSharedPlan={handleImportSharedPlan}
          onClose={() => setShareModalState({ open: false })}
        />
      )}
    </div>
  );
}
