export interface ExerciseCatalogItem {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  defaultSets: number;
  defaultReps: number;
  defaultWarmupPct: number | null;
  defaultPrepPct: number | null;
  isSystem: boolean;
}

export const MUSCLE_GROUPS = [
  'Peito',
  'Costas',
  'Ombros',
  'Bíceps',
  'Tríceps',
  'Antebraço',
  'Quadríceps',
  'Isquiotibiais',
  'Glúteos',
  'Adutores',
  'Panturrilha',
  'Abdômen',
] as const;

export const EQUIPMENT_TYPES = [
  'Máquina',
  'Halteres',
  'Barra',
  'Polia / Cabo',
  'Smith',
  'Peso Corporal',
  'Livre / Acessório',
] as const;

type CatalogSeed = [
  id: string,
  name: string,
  muscleGroup: (typeof MUSCLE_GROUPS)[number],
  equipment: (typeof EQUIPMENT_TYPES)[number],
  defaultSets: number,
  defaultReps: number,
  defaultWarmupPct?: number | null,
  defaultPrepPct?: number | null,
];

const CATALOG_SEEDS: CatalogSeed[] = [
  // ================= PEITO (13) =================
  ['voador', 'Voador', 'Peito', 'Máquina', 2, 8, 0.35, 0.8],
  ['supino-reto-maquina', 'Supino Reto na Máquina', 'Peito', 'Máquina', 2, 8, null, 0.75],
  ['supino-inclinado-halteres', 'Supino Inclinado com Halteres', 'Peito', 'Halteres', 3, 8, null, null],
  ['cross-over', 'Cross Over', 'Peito', 'Polia / Cabo', 2, 10, 0.35, 0.8],
  ['supino-reto-barra', 'Supino Reto com Barra', 'Peito', 'Barra', 3, 8, 0.35, 0.8],
  ['supino-reto-halteres', 'Supino Reto com Halteres', 'Peito', 'Halteres', 3, 8, null, 0.75],
  ['supino-inclinado-barra', 'Supino Inclinado com Barra', 'Peito', 'Barra', 3, 8, 0.35, 0.8],
  ['supino-inclinado-maquina', 'Supino Inclinado na Máquina', 'Peito', 'Máquina', 3, 10, null, 0.75],
  ['supino-inclinado-smith', 'Supino Inclinado no Smith', 'Peito', 'Smith', 3, 8, null, 0.75],
  ['supino-declinado-barra', 'Supino Declinado com Barra', 'Peito', 'Barra', 3, 10, null, null],
  ['crucifixo-reto-halteres', 'Crucifixo Reto com Halteres', 'Peito', 'Halteres', 3, 12, null, null],
  ['cross-over-baixo', 'Cross Over Polia Baixa', 'Peito', 'Polia / Cabo', 3, 12, null, null],
  ['flexao-de-bracos', 'Flexão de Braços', 'Peito', 'Peso Corporal', 3, 15, null, null],
  ['mergulho-paralelas-peito', 'Mergulho nas Paralelas (Peito)', 'Peito', 'Peso Corporal', 3, 10, null, null],

  // ================= COSTAS (16) =================
  ['puxada-neutra-aberta', 'Puxada Neutra Aberta', 'Costas', 'Polia / Cabo', 2, 8, 0.3, 0.8],
  ['puxada-pronada', 'Puxada Pronada', 'Costas', 'Polia / Cabo', 2, 10, 0.35, 0.8],
  ['puxada-supinada', 'Puxada Supinada', 'Costas', 'Polia / Cabo', 3, 10, null, null],
  ['puxada-triangulo', 'Puxada com Triângulo', 'Costas', 'Polia / Cabo', 3, 10, null, 0.75],
  ['remada-cavalinho-aberta', 'Remada Cavalinho Aberta', 'Costas', 'Máquina', 2, 8, null, 0.75],
  ['remada-baixa-neutra', 'Remada Baixa Neutra', 'Costas', 'Polia / Cabo', 3, 8, null, null],
  ['remada-baixa', 'Remada Baixa', 'Costas', 'Polia / Cabo', 2, 10, 0.35, 0.8],
  ['pulldown-polia-corda', 'Pulldown Polia com Corda', 'Costas', 'Polia / Cabo', 3, 10, null, null],
  ['remada-curvada-barra', 'Remada Curvada com Barra', 'Costas', 'Barra', 3, 8, 0.35, 0.8],
  ['remada-unilateral-serrote', 'Remada Unilateral (Serrote)', 'Costas', 'Halteres', 3, 10, null, null],
  ['remada-articulada-maquina', 'Remada Articulada na Máquina', 'Costas', 'Máquina', 3, 10, null, 0.75],
  ['remada-cavalinho-livre', 'Remada Cavalinho na Barra T', 'Costas', 'Barra', 3, 8, null, 0.75],
  ['barra-fixa-pronada', 'Barra Fixa Pronada', 'Costas', 'Peso Corporal', 3, 8, null, null],
  ['barra-fixa-supinada', 'Barra Fixa Supinada (Chin-Up)', 'Costas', 'Peso Corporal', 3, 8, null, null],
  ['levantamento-terra-convencional', 'Levantamento Terra Convencional', 'Costas', 'Barra', 3, 5, 0.4, 0.8],
  ['extensao-lombar-banco', 'Extensão Lombar no Banco', 'Costas', 'Peso Corporal', 3, 15, null, null],

  // ================= OMBROS (14) =================
  ['desenvolvimento-maquina', 'Desenvolvimento Máquina', 'Ombros', 'Máquina', 3, 8, null, null],
  ['elevacao-lateral', 'Elevação Lateral', 'Ombros', 'Halteres', 3, 10, null, null],
  ['crucifixo-inverso', 'Crucifixo Inverso', 'Ombros', 'Máquina', 3, 10, null, null],
  ['desenvolvimento-halteres', 'Desenvolvimento com Halteres', 'Ombros', 'Halteres', 3, 8, 0.35, 0.75],
  ['desenvolvimento-militar-barra', 'Desenvolvimento Militar com Barra', 'Ombros', 'Barra', 3, 8, 0.35, 0.8],
  ['desenvolvimento-arnold', 'Desenvolvimento Arnold', 'Ombros', 'Halteres', 3, 10, null, null],
  ['desenvolvimento-smith', 'Desenvolvimento no Smith', 'Ombros', 'Smith', 3, 8, null, 0.75],
  ['elevacao-lateral-polia', 'Elevação Lateral na Polia', 'Ombros', 'Polia / Cabo', 3, 12, null, null],
  ['elevacao-lateral-maquina', 'Elevação Lateral na Máquina', 'Ombros', 'Máquina', 3, 12, null, null],
  ['elevacao-frontal-halteres', 'Elevação Frontal com Halteres', 'Ombros', 'Halteres', 3, 12, null, null],
  ['elevacao-frontal-polia', 'Elevação Frontal na Polia', 'Ombros', 'Polia / Cabo', 3, 12, null, null],
  ['crucifixo-inverso-polia', 'Crucifixo Inverso na Polia', 'Ombros', 'Polia / Cabo', 3, 12, null, null],
  ['face-pull-corda', 'Face Pull com Corda', 'Ombros', 'Polia / Cabo', 3, 15, null, null],
  ['encolhimento-ombros-halteres', 'Encolhimento de Ombros com Halteres', 'Ombros', 'Halteres', 3, 12, null, null],
  ['remada-alta-polia', 'Remada Alta na Polia', 'Ombros', 'Polia / Cabo', 3, 12, null, null],

  // ================= BÍCEPS (11) =================
  ['biceps-banco-scott', 'Bíceps Banco Scott', 'Bíceps', 'Barra', 3, 10, null, null],
  ['biceps-bayesian', 'Bíceps Bayesian', 'Bíceps', 'Polia / Cabo', 3, 10, 0.35, 0.8],
  ['rosca-direta-barra-w', 'Rosca Direta Barra W', 'Bíceps', 'Barra', 3, 10, null, 0.75],
  ['rosca-direta-barra-reta', 'Rosca Direta Barra Reta', 'Bíceps', 'Barra', 3, 10, null, 0.75],
  ['rosca-alternada-halteres', 'Rosca Alternada com Halteres', 'Bíceps', 'Halteres', 3, 10, null, null],
  ['rosca-martelo-halteres', 'Rosca Martelo com Halteres', 'Bíceps', 'Halteres', 3, 10, null, null],
  ['rosca-martelo-corda', 'Rosca Martelo na Polia com Corda', 'Bíceps', 'Polia / Cabo', 3, 12, null, null],
  ['rosca-inclinada-halteres', 'Rosca Inclinada com Halteres', 'Bíceps', 'Halteres', 3, 10, null, null],
  ['rosca-concentrada', 'Rosca Concentrada', 'Bíceps', 'Halteres', 3, 12, null, null],
  ['rosca-scott-maquina', 'Rosca Scott na Máquina', 'Bíceps', 'Máquina', 3, 10, null, null],
  ['rosca-aranha-barra', 'Rosca Aranha (Spider Curl)', 'Bíceps', 'Barra', 3, 12, null, null],

  // ================= TRÍCEPS (11) =================
  ['triceps-pulley', 'Tríceps Pulley', 'Tríceps', 'Polia / Cabo', 3, 10, null, null],
  ['triceps-frances', 'Tríceps Francês', 'Tríceps', 'Halteres', 3, 10, null, null],
  ['triceps-frances-polia', 'Tríceps Francês na Polia', 'Tríceps', 'Polia / Cabo', 2, 10, null, 0.75],
  ['triceps-corda-polia', 'Tríceps Corda na Polia', 'Tríceps', 'Polia / Cabo', 3, 12, null, null],
  ['triceps-testa-barra-w', 'Tríceps Testa com Barra W', 'Tríceps', 'Barra', 3, 10, null, 0.75],
  ['triceps-testa-halteres', 'Tríceps Testa com Halteres', 'Tríceps', 'Halteres', 3, 10, null, null],
  ['triceps-coice-polia', 'Tríceps Coice na Polia', 'Tríceps', 'Polia / Cabo', 3, 12, null, null],
  ['triceps-maquina-mergulho', 'Tríceps Mergulho na Máquina', 'Tríceps', 'Máquina', 3, 10, null, null],
  ['mergulho-paralelas-triceps', 'Mergulho nas Paralelas (Tríceps)', 'Tríceps', 'Peso Corporal', 3, 10, null, null],
  ['supino-fechado-barra', 'Supino Fechado com Barra', 'Tríceps', 'Barra', 3, 8, null, 0.75],
  ['triceps-unilateral-polia', 'Tríceps Unilateral na Polia', 'Tríceps', 'Polia / Cabo', 3, 12, null, null],

  // ================= ANTEBRAÇO (5) =================
  ['rosca-inversa-barra', 'Rosca Inversa com Barra', 'Antebraço', 'Barra', 3, 12, null, null],
  ['rosca-punho-barra', 'Rosca Punho com Barra', 'Antebraço', 'Barra', 3, 15, null, null],
  ['rosca-punho-inversa', 'Rosca Punho Inversa', 'Antebraço', 'Barra', 3, 15, null, null],
  ['caminhada-fazendeiro', 'Caminhada do Fazendeiro (Farmer Walk)', 'Antebraço', 'Halteres', 3, 30, null, null],
  ['rolo-de-punho', 'Rolo de Punho (Wrist Roller)', 'Antebraço', 'Livre / Acessório', 3, 12, null, null],

  // ================= QUADRÍCEPS (14) =================
  ['cadeira-extensora', 'Cadeira Extensora', 'Quadríceps', 'Máquina', 2, 10, 0.35, 0.8],
  ['leg-45', 'Leg 45', 'Quadríceps', 'Máquina', 2, 10, null, 0.75],
  ['agachamento-hack', 'Agachamento Hack', 'Quadríceps', 'Máquina', 2, 10, null, 0.75],
  ['agachamento-livre-barra', 'Agachamento Livre com Barra', 'Quadríceps', 'Barra', 3, 8, 0.35, 0.8],
  ['agachamento-smith', 'Agachamento no Smith', 'Quadríceps', 'Smith', 3, 10, null, 0.75],
  ['agachamento-bulgaro', 'Agachamento Búlgaro', 'Quadríceps', 'Halteres', 3, 10, null, null],
  ['afundo-halteres', 'Afundo com Halteres', 'Quadríceps', 'Halteres', 3, 10, null, null],
  ['passada-caminhando', 'Passada Caminhando', 'Quadríceps', 'Halteres', 3, 12, null, null],
  ['agachamento-frontal-barra', 'Agachamento Frontal com Barra', 'Quadríceps', 'Barra', 3, 8, 0.35, 0.8],
  ['agachamento-goblet', 'Agachamento Goblet com Halter', 'Quadríceps', 'Halteres', 3, 12, null, null],
  ['leg-press-horizontal', 'Leg Press Horizontal', 'Quadríceps', 'Máquina', 3, 12, null, null],
  ['agachamento-pendulo', 'Agachamento Pêndulo', 'Quadríceps', 'Máquina', 3, 10, null, 0.75],
  ['sissy-squat', 'Sissy Squat', 'Quadríceps', 'Peso Corporal', 3, 12, null, null],
  ['cadeira-extensora-unilateral', 'Cadeira Extensora Unilateral', 'Quadríceps', 'Máquina', 3, 12, null, null],

  // ================= ISQUIOTIBIAIS (10) =================
  ['mesa-flexora', 'Mesa Flexora', 'Isquiotibiais', 'Máquina', 2, 10, 0.35, 0.8],
  ['cadeira-flexora', 'Cadeira Flexora', 'Isquiotibiais', 'Máquina', 2, 8, null, 0.75],
  ['stiff-barra', 'Stiff com Barra', 'Isquiotibiais', 'Barra', 3, 8, 0.35, 0.8],
  ['stiff-halteres', 'Stiff com Halteres', 'Isquiotibiais', 'Halteres', 3, 10, null, 0.75],
  ['levantamento-terra-romeno', 'Levantamento Terra Romeno (RDL)', 'Isquiotibiais', 'Barra', 3, 8, 0.35, 0.8],
  ['flexora-em-pe', 'Flexora em Pé Unilateral', 'Isquiotibiais', 'Máquina', 3, 12, null, null],
  ['nordic-curl', 'Flexão Nórdica (Nordic Curl)', 'Isquiotibiais', 'Peso Corporal', 3, 8, null, null],
  ['good-morning-barra', 'Good Morning com Barra', 'Isquiotibiais', 'Barra', 3, 10, null, null],
  ['stiff-smith', 'Stiff no Smith', 'Isquiotibiais', 'Smith', 3, 10, null, null],
  ['flexao-de-pernas-polia', 'Flexão de Pernas na Polia', 'Isquiotibiais', 'Polia / Cabo', 3, 12, null, null],

  // ================= GLÚTEOS (10) =================
  ['elevacao-pelvica-barra', 'Elevação Pélvica com Barra', 'Glúteos', 'Barra', 3, 10, 0.35, 0.8],
  ['elevacao-pelvica-maquina', 'Elevação Pélvica na Máquina', 'Glúteos', 'Máquina', 3, 10, null, 0.75],
  ['elevacao-pelvica-smith', 'Elevação Pélvica no Smith', 'Glúteos', 'Smith', 3, 10, null, 0.75],
  ['cadeira-abdutora', 'Cadeira Abdutora', 'Glúteos', 'Máquina', 3, 15, null, null],
  ['gluteo-coice-polia', 'Glúteo Coice na Polia', 'Glúteos', 'Polia / Cabo', 3, 12, null, null],
  ['abducao-quadril-polia', 'Abdução de Quadril na Polia', 'Glúteos', 'Polia / Cabo', 3, 15, null, null],
  ['subida-no-banco', 'Subida no Banco (Step-Up)', 'Glúteos', 'Halteres', 3, 10, null, null],
  ['agachamento-sumo-halter', 'Agachamento Sumô com Halter', 'Glúteos', 'Halteres', 3, 12, null, null],
  ['terra-sumo-barra', 'Levantamento Terra Sumô', 'Glúteos', 'Barra', 3, 6, 0.35, 0.8],
  ['ponte-de-gluteo-unilateral', 'Ponte de Glúteo Unilateral', 'Glúteos', 'Peso Corporal', 3, 12, null, null],

  // ================= ADUTORES (4) =================
  ['cadeira-adutora', 'Cadeira Adutora', 'Adutores', 'Máquina', 3, 15, null, null],
  ['aducao-quadril-polia', 'Adução de Quadril na Polia', 'Adutores', 'Polia / Cabo', 3, 15, null, null],
  ['agachamento-sumo-barra', 'Agachamento Sumô com Barra', 'Adutores', 'Barra', 3, 10, null, 0.75],
  ['prancha-copenhagen', 'Prancha Copenhagen', 'Adutores', 'Peso Corporal', 3, 12, null, null],

  // ================= PANTURRILHA (7) =================
  ['panturrilha-pe-leg45', 'Panturrilha em Pé ou no Leg 45', 'Panturrilha', 'Máquina', 4, 15, null, null],
  ['panturrilha', 'Panturrilha', 'Panturrilha', 'Máquina', 4, 15, null, null],
  ['panturrilha-em-pe-maquina', 'Panturrilha em Pé na Máquina', 'Panturrilha', 'Máquina', 4, 15, null, null],
  ['panturrilha-sentado', 'Panturrilha Sentado (Gêmeos/Sóleo)', 'Panturrilha', 'Máquina', 4, 15, null, null],
  ['panturrilha-no-leg-45', 'Panturrilha no Leg 45', 'Panturrilha', 'Máquina', 4, 15, null, null],
  ['panturrilha-smith', 'Panturrilha no Smith', 'Panturrilha', 'Smith', 4, 15, null, null],
  ['panturrilha-unilateral-halter', 'Panturrilha Unilateral com Halter', 'Panturrilha', 'Halteres', 3, 15, null, null],

  // ================= ABDÔMEN (11) =================
  ['abs', 'ABS', 'Abdômen', 'Livre / Acessório', 3, 15, null, null],
  ['abdominal-infra-barra-fixa', 'Abdominal Infra na Barra Fixa', 'Abdômen', 'Peso Corporal', 3, 12, null, null],
  ['abdominal-supra-polia', 'Abdominal Supra na Polia (Crunch)', 'Abdômen', 'Polia / Cabo', 3, 15, null, null],
  ['abdominal-maquina', 'Abdominal na Máquina', 'Abdômen', 'Máquina', 3, 15, null, null],
  ['prancha-isometrica', 'Prancha Isométrica', 'Abdômen', 'Peso Corporal', 3, 45, null, null],
  ['prancha-lateral', 'Prancha Lateral', 'Abdômen', 'Peso Corporal', 3, 30, null, null],
  ['roda-abdominal', 'Roda Abdominal (Ab Wheel)', 'Abdômen', 'Livre / Acessório', 3, 12, null, null],
  ['abdominal-bicicleta', 'Abdominal Bicicleta', 'Abdômen', 'Peso Corporal', 3, 20, null, null],
  ['russian-twist', 'Rotação Russa (Russian Twist)', 'Abdômen', 'Livre / Acessório', 3, 20, null, null],
  ['elevacao-pernas-paralelas', 'Elevação de Pernas nas Paralelas', 'Abdômen', 'Peso Corporal', 3, 12, null, null],
  ['abdominal-remador', 'Abdominal Remador', 'Abdômen', 'Peso Corporal', 3, 15, null, null],
];

export const SYSTEM_EXERCISE_CATALOG: ExerciseCatalogItem[] = CATALOG_SEEDS.map(
  ([
    id,
    name,
    muscleGroup,
    equipment,
    defaultSets,
    defaultReps,
    defaultWarmupPct = null,
    defaultPrepPct = null,
  ]) => ({
    id,
    name,
    muscleGroup,
    equipment,
    defaultSets,
    defaultReps,
    defaultWarmupPct,
    defaultPrepPct,
    isSystem: true,
  })
);

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function slugifyText(value: string): string {
  const normalized = normalizeSearchText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'exercicio';
}

export function findCatalogExerciseByName(
  name: string,
  catalog: ExerciseCatalogItem[] = SYSTEM_EXERCISE_CATALOG
): ExerciseCatalogItem | undefined {
  const target = normalizeSearchText(name);
  if (!target) return undefined;

  const exact = catalog.find(
    (item) => normalizeSearchText(item.name) === target
  );
  if (exact) return exact;

  if (target.length < 4) return undefined;

  const partial = catalog.find((item) => {
    const candidate = normalizeSearchText(item.name);
    return candidate.includes(target) || target.includes(candidate);
  });

  return partial;
}

export function mergeCatalogs(
  systemCatalog: ExerciseCatalogItem[],
  extraItems: ExerciseCatalogItem[]
): ExerciseCatalogItem[] {
  const map = new Map<string, ExerciseCatalogItem>();
  for (const item of systemCatalog) {
    map.set(item.id, item);
  }
  for (const item of extraItems) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}
