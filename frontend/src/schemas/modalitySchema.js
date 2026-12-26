// Schema-driven registry for all 20 EFRA Sports modalities and legacy aliases

export const MODALITY_CATEGORIES = [
  {
    id: 'RUN_WALK',
    label: 'Corrida & Caminhada',
    shortLabel: 'CORRIDA',
    icon: 'directions_run',
    color: 'CORAL',
    accentBg: 'bg-rose-50 dark:bg-rose-950/50',
    accentBorder: 'border-rose-200 dark:border-rose-800/70',
    accentText: 'text-rose-700 dark:text-rose-300',
    badgeBg: 'bg-rose-100/70 dark:bg-rose-900/40',
    borderTop: 'border-t-4 border-t-[#F43F5E]',
    monthlyColor: 'coral'
  },
  {
    id: 'CYCLING',
    label: 'Ciclismo',
    shortLabel: 'CICLISMO',
    icon: 'directions_bike',
    color: 'LIME',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentBorder: 'border-emerald-300 dark:border-emerald-800/70',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    badgeBg: 'bg-emerald-100/70 dark:bg-emerald-900/40',
    borderTop: 'border-t-4 border-t-[#10B981]',
    monthlyColor: 'cyan'
  },
  {
    id: 'GYM_STRENGTH',
    label: 'Academia & Força',
    shortLabel: 'FORÇA',
    icon: 'fitness_center',
    color: 'AMBER',
    accentBg: 'bg-amber-50 dark:bg-amber-950/50',
    accentBorder: 'border-amber-200 dark:border-amber-800/70',
    accentText: 'text-amber-800 dark:text-amber-300',
    badgeBg: 'bg-amber-100/70 dark:bg-amber-900/40',
    borderTop: 'border-t-4 border-t-[#F59E0B]',
    monthlyColor: 'amber'
  },
  {
    id: 'AQUATICS_MULTISPORT',
    label: 'Natação & Triathlon',
    shortLabel: 'AQUÁTICOS & MULTI',
    icon: 'pool',
    color: 'CYAN',
    accentBg: 'bg-cyan-50 dark:bg-cyan-950/50',
    accentBorder: 'border-cyan-200 dark:border-cyan-800/70',
    accentText: 'text-[#0284C7] dark:text-cyan-300',
    badgeBg: 'bg-cyan-100/70 dark:bg-cyan-900/40',
    borderTop: 'border-t-4 border-t-[#06B6D4]',
    monthlyColor: 'lime'
  }
];

export const MODALITY_CATALOG = [
  // 1. Corrida/Caminhada
  { code: 'Run', label: 'Corrida de Rua', subtitle: 'Asfalto ou pista', category: 'RUN_WALK', schemaGroup: 'RUN_WALK', icon: 'directions_run', showElevationByDefault: false },
  { code: 'TreadmillRun', label: 'Corrida na Esteira', subtitle: 'Indoor / Academia', category: 'RUN_WALK', schemaGroup: 'RUN_WALK', icon: 'sprint', showElevationByDefault: false, hideMap: true },
  { code: 'TrailRun', label: 'Trail Run', subtitle: 'Trilha & montanha', category: 'RUN_WALK', schemaGroup: 'RUN_WALK', icon: 'landscape', showElevationByDefault: true },
  { code: 'Walk', label: 'Caminhada', subtitle: 'Baixo impacto', category: 'RUN_WALK', schemaGroup: 'RUN_WALK', icon: 'directions_walk', showElevationByDefault: false },
  { code: 'Hike', label: 'Trilha / Hike', subtitle: 'Subida & trekking', category: 'RUN_WALK', schemaGroup: 'RUN_WALK', icon: 'hiking', showElevationByDefault: true },

  // 2. Ciclismo
  { code: 'Ride', label: 'Ciclismo Estrada', subtitle: 'Asfalto & rodagem', category: 'CYCLING', schemaGroup: 'CYCLING', icon: 'directions_bike', showElevationByDefault: true },
  { code: 'VirtualRide', label: 'Rolo / Virtual', subtitle: 'Indoor / Potência', category: 'CYCLING', schemaGroup: 'CYCLING', icon: 'computer', showElevationByDefault: false, hideMap: true },
  { code: 'MountainBikeRide', label: 'Mountain Bike', subtitle: 'Terra & trilhas', category: 'CYCLING', schemaGroup: 'CYCLING', icon: 'pedal_bike', showElevationByDefault: true },
  { code: 'GravelRide', label: 'Gravel', subtitle: 'Estradão misto', category: 'CYCLING', schemaGroup: 'CYCLING', icon: 'two_wheeler', showElevationByDefault: true },
  { code: 'EBikeRide', label: 'E-Bike', subtitle: 'Pedal assistido', category: 'CYCLING', schemaGroup: 'CYCLING', icon: 'electric_bike', showElevationByDefault: true },

  // 3. Academia/Condicionamento
  { code: 'WeightTraining', label: 'Musculação', subtitle: 'Força & prevenção', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'fitness_center' },
  { code: 'Cardio', label: 'Cardio', subtitle: 'Aeróbio contínuo', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'cardio_load' },
  { code: 'HIIT', label: 'HIIT', subtitle: 'Alta intensidade', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'bolt' },
  { code: 'Yoga', label: 'Yoga', subtitle: 'Mobilidade & foco', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'self_improvement' },
  { code: 'Pilates', label: 'Pilates', subtitle: 'Core & postura', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'accessibility_new' },
  { code: 'Crossfit', label: 'Crossfit', subtitle: 'Funcional / WOD', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'local_fire_department' },

  // 4. Aquáticos/Multiesporte
  { code: 'PoolSwim', label: 'Natação Piscina', subtitle: 'Séries em raia', category: 'AQUATICS_MULTISPORT', schemaGroup: 'SWIMMING', icon: 'pool', showPoolLength: true },
  { code: 'OpenWaterSwim', label: 'Águas Abertas', subtitle: 'Mar, lago ou represa', category: 'AQUATICS_MULTISPORT', schemaGroup: 'SWIMMING', icon: 'waves', showPoolLength: false },
  { code: 'Triathlon', label: 'Triathlon', subtitle: 'Nado + Bike + Run', category: 'AQUATICS_MULTISPORT', schemaGroup: 'MULTISPORT', icon: 'emoji_events' },
  { code: 'Multisport', label: 'Multiesporte', subtitle: 'Duathlon / Brick', category: 'AQUATICS_MULTISPORT', schemaGroup: 'MULTISPORT', icon: 'sync_alt' }
];

// Backward-compatible aliases for seeded / existing database rows
const LEGACY_ALIASES = {
  CORRIDA: { code: 'CORRIDA', label: 'Corrida', category: 'RUN_WALK', schemaGroup: 'RUN_WALK', icon: 'directions_run', showElevationByDefault: false },
  CICLISMO: { code: 'CICLISMO', label: 'Ciclismo', category: 'CYCLING', schemaGroup: 'CYCLING', icon: 'directions_bike', showElevationByDefault: true },
  NATACAO: { code: 'NATACAO', label: 'Natação', category: 'AQUATICS_MULTISPORT', schemaGroup: 'SWIMMING', icon: 'pool', showPoolLength: true },
  MUSCULACAO: { code: 'MUSCULACAO', label: 'Força & Core', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'fitness_center' },
  FORCA: { code: 'FORCA', label: 'Força', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'fitness_center' },
  MOBILIDADE: { code: 'MOBILIDADE', label: 'Mobilidade', category: 'GYM_STRENGTH', schemaGroup: 'GYM_STRENGTH', icon: 'self_improvement' },
  TRANSICAO: { code: 'TRANSICAO', label: 'Transição (Brick)', category: 'AQUATICS_MULTISPORT', schemaGroup: 'MULTISPORT', icon: 'bolt' }
};

const MODALITY_I18N = {
  run: { en: ['Road Running', 'Asphalt or track'], es: ['Carrera en Ruta', 'Asfalto o pista'] },
  treadmillrun: { en: ['Treadmill Run', 'Indoor / Gym'], es: ['Carrera en Cinta', 'Indoor / Gimnasio'] },
  trailrun: { en: ['Trail Run', 'Trails & mountains'], es: ['Trail Run', 'Senderos y montaña'] },
  walk: { en: ['Walking', 'Low impact'], es: ['Caminata', 'Bajo impacto'] },
  hike: { en: ['Hike / Trekking', 'Climbing & trails'], es: ['Senderismo / Hike', 'Subida y trekking'] },
  ride: { en: ['Road Cycling', 'Asphalt & endurance'], es: ['Ciclismo de Ruta', 'Asfalto y fondo'] },
  virtualride: { en: ['Indoor / Virtual Bike', 'Trainer & power'], es: ['Rodillo / Virtual', 'Indoor y potencia'] },
  mountainbikeride: { en: ['Mountain Bike', 'Dirt & trails'], es: ['Mountain Bike', 'Tierra y senderos'] },
  gravelride: { en: ['Gravel', 'Mixed dirt roads'], es: ['Gravel', 'Pistas mixtas'] },
  ebikeride: { en: ['E-Bike', 'Assisted ride'], es: ['E-Bike', 'Pedaleo asistido'] },
  weighttraining: { en: ['Strength Training', 'Strength & prevention'], es: ['Musculación', 'Fuerza y prevención'] },
  cardio: { en: ['Cardio', 'Steady aerobic'], es: ['Cardio', 'Aeróbico continuo'] },
  hiit: { en: ['HIIT', 'High intensity'], es: ['HIIT', 'Alta intensidad'] },
  yoga: { en: ['Yoga', 'Mobility & focus'], es: ['Yoga', 'Movilidad y foco'] },
  pilates: { en: ['Pilates', 'Core & posture'], es: ['Pilates', 'Core y postura'] },
  crossfit: { en: ['CrossFit', 'Functional / WOD'], es: ['CrossFit', 'Funcional / WOD'] },
  poolswim: { en: ['Pool Swimming', 'Lap sets'], es: ['Natación en Piscina', 'Series en carril'] },
  openwaterswim: { en: ['Open Water', 'Ocean, lake or reservoir'], es: ['Aguas Abiertas', 'Mar, lago o embalse'] },
  triathlon: { en: ['Triathlon', 'Swim + Bike + Run'], es: ['Triatlón', 'Natación + Bici + Carrera'] },
  multisport: { en: ['Multisport', 'Duathlon / Brick'], es: ['Multideporte', 'Duatlón / Brick'] },
  corrida: { en: ['Running', ''], es: ['Carrera', ''] },
  ciclismo: { en: ['Cycling', ''], es: ['Ciclismo', ''] },
  natacao: { en: ['Swimming', ''], es: ['Natación', ''] },
  musculacao: { en: ['Strength & Core', ''], es: ['Fuerza y Core', ''] },
  forca: { en: ['Strength', ''], es: ['Fuerza', ''] },
  mobilidade: { en: ['Mobility', ''], es: ['Movilidad', ''] },
  transicao: { en: ['Transition (Brick)', ''], es: ['Transición (Brick)', ''] }
};

const CATEGORY_I18N = {
  RUN_WALK: { en: ['Running & Walking', 'RUNNING'], es: ['Carrera y Caminata', 'CARRERA'] },
  CYCLING: { en: ['Cycling', 'CYCLING'], es: ['Ciclismo', 'CICLISMO'] },
  GYM_STRENGTH: { en: ['Gym & Strength', 'STRENGTH'], es: ['Gimnasio y Fuerza', 'FUERZA'] },
  AQUATICS_MULTISPORT: { en: ['Swimming & Triathlon', 'AQUATICS & MULTI'], es: ['Natación y Triatlón', 'ACUÁTICOS Y MULTI'] }
};

const GROUP_LABEL_I18N = {
  RUN_WALK: { en: 'Running / Walking', es: 'Carrera / Caminata' },
  CYCLING: { en: 'Cycling', es: 'Ciclismo' },
  GYM_STRENGTH: { en: 'Gym / Strength / HIIT', es: 'Gimnasio / Fuerza / HIIT' },
  SWIMMING: { en: 'Swimming', es: 'Natación' },
  MULTISPORT: { en: 'Triathlon & Multisport', es: 'Triatlón y Multideporte' }
};

export const getModalityLabel = (codeOrEntry, lang = 'pt') => {
  const entry = typeof codeOrEntry === 'string' ? getModalityEntry(codeOrEntry) : codeOrEntry;
  if (!entry) return '';
  if (lang === 'en' || lang === 'es') {
    const tr = MODALITY_I18N[String(entry.code || '').toLowerCase()]?.[lang];
    if (tr?.[0]) return tr[0];
  }
  return entry.label || entry.code || '';
};

export const getModalitySubtitle = (codeOrEntry, lang = 'pt') => {
  const entry = typeof codeOrEntry === 'string' ? getModalityEntry(codeOrEntry) : codeOrEntry;
  if (!entry) return '';
  if (lang === 'en' || lang === 'es') {
    const tr = MODALITY_I18N[String(entry.code || '').toLowerCase()]?.[lang];
    if (tr && tr[1] !== undefined) return tr[1];
  }
  return entry.subtitle || '';
};

export const getCategoryLabel = (catOrId, lang = 'pt') => {
  const id = typeof catOrId === 'string' ? catOrId : catOrId?.id;
  if ((lang === 'en' || lang === 'es') && id && CATEGORY_I18N[id]?.[lang]?.[0]) {
    return CATEGORY_I18N[id][lang][0];
  }
  const found = typeof catOrId === 'object' ? catOrId : MODALITY_CATEGORIES.find((c) => c.id === id);
  return found?.label || id || '';
};

export const getCategoryShortLabel = (catOrId, lang = 'pt') => {
  const id = typeof catOrId === 'string' ? catOrId : catOrId?.id;
  if ((lang === 'en' || lang === 'es') && id && CATEGORY_I18N[id]?.[lang]?.[1]) {
    return CATEGORY_I18N[id][lang][1];
  }
  const found = typeof catOrId === 'object' ? catOrId : MODALITY_CATEGORIES.find((c) => c.id === id);
  return found?.shortLabel || id || '';
};

export const getSchemaGroupLabel = (groupId, lang = 'pt') => {
  if ((lang === 'en' || lang === 'es') && GROUP_LABEL_I18N[groupId]?.[lang]) {
    return GROUP_LABEL_I18N[groupId][lang];
  }
  return SCHEMA_GROUPS[groupId]?.label || groupId || '';
};

export const SCHEMA_GROUPS = {
  RUN_WALK: {
    id: 'RUN_WALK',
    label: 'Corrida / Caminhada',
    showMap: true,
    showPace: true,
    distanceUnit: 'km',
    cadenceUnit: 'spm',
    pacePlaceholder: '04:30 /km',
    fields: ['distanceKm', 'duration', 'pace', 'hrZone', 'elevation', 'cadence', 'tss']
  },
  CYCLING: {
    id: 'CYCLING',
    label: 'Ciclismo',
    showMap: true,
    showPace: false,
    distanceUnit: 'km',
    cadenceUnit: 'rpm',
    fields: ['distanceKm', 'duration', 'avgSpeed', 'powerWatts', 'ftpPercent', 'cadence', 'elevation', 'tss']
  },
  GYM_STRENGTH: {
    id: 'GYM_STRENGTH',
    label: 'Academia / Força / HIIT',
    showMap: false,
    showPace: false,
    showStrengthBlocks: true,
    fields: ['duration', 'rpe', 'tss']
  },
  SWIMMING: {
    id: 'SWIMMING',
    label: 'Natação',
    showMap: false,
    showPace: true,
    distanceUnit: 'm',
    pacePlaceholder: '01:45 /100m',
    fields: ['distanceMeters', 'poolLength', 'duration', 'pace', 'swimStroke', 'hrZone', 'tss']
  },
  MULTISPORT: {
    id: 'MULTISPORT',
    label: 'Triathlon & Multiesporte',
    showMap: true,
    showPace: false,
    showMultisportBuilder: true,
    fields: ['duration', 'distanceKm', 'hrZone', 'tss']
  }
};

export const getModalityEntry = (modalityCode) => {
  if (!modalityCode) return MODALITY_CATALOG[0];
  const exact = MODALITY_CATALOG.find(m => m.code.toLowerCase() === modalityCode.toLowerCase());
  if (exact) return exact;
  const legacy = LEGACY_ALIASES[modalityCode.toUpperCase()];
  if (legacy) return legacy;
  return {
    code: modalityCode,
    label: modalityCode,
    category: 'RUN_WALK',
    schemaGroup: 'RUN_WALK',
    icon: 'local_fire_department'
  };
};

export const getModalitySchema = (modalityCode) => {
  const entry = getModalityEntry(modalityCode);
  const groupSchema = SCHEMA_GROUPS[entry.schemaGroup] || SCHEMA_GROUPS.RUN_WALK;
  const categoryMeta = MODALITY_CATEGORIES.find(c => c.id === entry.category) || MODALITY_CATEGORIES[0];

  return {
    ...groupSchema,
    modality: entry,
    categoryMeta,
    showMap: entry.hideMap ? false : groupSchema.showMap,
    showPoolLength: entry.schemaGroup === 'SWIMMING' ? (entry.showPoolLength !== false) : false,
    highlightElevation: Boolean(entry.showElevationByDefault)
  };
};

export const getBorderIndicatorColor = (modalityCode) => {
  const entry = getModalityEntry(modalityCode);
  if (entry.schemaGroup === 'SWIMMING') return 'CYAN';
  if (entry.schemaGroup === 'MULTISPORT') return 'LIME';
  const cat = MODALITY_CATEGORIES.find(c => c.id === entry.category);
  return cat ? cat.color : 'LIME';
};

const FILTER_GROUP_MAP = {
  RUN_WALK: 'RUN_WALK',
  CORRIDA: 'RUN_WALK',
  CYCLING: 'CYCLING',
  CICLISMO: 'CYCLING',
  BIKE: 'CYCLING',
  SWIMMING: 'SWIMMING',
  'NATAÇÃO': 'SWIMMING',
  NATACAO: 'SWIMMING',
  GYM_STRENGTH: 'GYM_STRENGTH',
  'FORÇA': 'GYM_STRENGTH',
  FORCA: 'GYM_STRENGTH',
  MULTISPORT: 'MULTISPORT',
  TRIATHLON: 'MULTISPORT'
};

export const matchesModalityFilter = (modalityCode, filterKey) => {
  if (!filterKey || filterKey === 'TODOS' || filterKey === 'TODAS' || filterKey === 'ALL') return true;
  const targetGroup = FILTER_GROUP_MAP[String(filterKey).toUpperCase()];
  if (!targetGroup) return false;
  return getModalityEntry(modalityCode).schemaGroup === targetGroup;
};

export const createDefaultStrengthBlock = (index = 1) => ({
  id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  blockName: `Bloco ${index}`,
  exerciseName: '',
  sets: '4',
  reps: '10',
  loadKg: '40',
  restSeconds: '60',
  notes: ''
});

export const createDefaultTriathlonSegments = () => [
  {
    id: `seg-1-${Date.now()}`,
    segmentType: 'SPORT',
    label: 'Etapa 1: Natação',
    modality: 'OpenWaterSwim',
    plannedDistance: '1900',
    actualDistance: '',
    plannedDurationMinutes: '32',
    actualDurationMinutes: '',
    plannedPace: '01:41 /100m',
    actualPace: '',
    poolLengthMeters: '50',
    swimStroke: 'Crawl / Livre',
    plannedHeartRateZone: 'ZONA 3',
    notes: ''
  },
  {
    id: `seg-t1-${Date.now()}`,
    segmentType: 'TRANSITION',
    label: 'Transição T1 (Swim → Bike)',
    modality: 'Transition',
    plannedDurationMinutes: '3',
    actualDurationMinutes: '',
    notes: 'Retirada de wetsuit, capacete e sapatilha'
  },
  {
    id: `seg-2-${Date.now()}`,
    segmentType: 'SPORT',
    label: 'Etapa 2: Ciclismo',
    modality: 'Ride',
    plannedDistance: '90',
    actualDistance: '',
    plannedDurationMinutes: '155',
    actualDurationMinutes: '',
    plannedAvgSpeedKmh: '34.8',
    actualAvgSpeedKmh: '',
    plannedPowerWatts: '225',
    actualPowerWatts: '',
    plannedFtpPercent: '85',
    plannedCadence: '90',
    actualCadence: '',
    plannedElevationGainM: '620',
    notes: ''
  },
  {
    id: `seg-t2-${Date.now()}`,
    segmentType: 'TRANSITION',
    label: 'Transição T2 (Bike → Run)',
    modality: 'Transition',
    plannedDurationMinutes: '2',
    actualDurationMinutes: '',
    notes: 'Troca para tênis de corrida e gel'
  },
  {
    id: `seg-3-${Date.now()}`,
    segmentType: 'SPORT',
    label: 'Etapa 3: Corrida',
    modality: 'Run',
    plannedDistance: '21.1',
    actualDistance: '',
    plannedDurationMinutes: '92',
    actualDurationMinutes: '',
    plannedPace: '04:22 /km',
    actualPace: '',
    plannedHeartRateZone: 'ZONA 4',
    plannedCadence: '182',
    actualCadence: '',
    plannedElevationGainM: '110',
    notes: ''
  }
];

export const parseJsonSafe = (raw, fallback) => {
  if (!raw) return fallback;
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
};

export const computeMultisportSummary = (segments = []) => {
  let totalPlannedMins = 0;
  let totalActualMins = 0;
  let totalPlannedKm = 0;
  let totalActualKm = 0;

  for (const seg of segments) {
    totalPlannedMins += Number(seg.plannedDurationMinutes || 0);
    totalActualMins += Number(seg.actualDurationMinutes || 0);

    if (seg.segmentType !== 'TRANSITION') {
      const schema = getModalitySchema(seg.modality);
      const factor = schema.distanceUnit === 'm' ? 0.001 : 1;
      totalPlannedKm += Number(seg.plannedDistance || 0) * factor;
      totalActualKm += Number(seg.actualDistance || 0) * factor;
    }
  }

  return {
    totalPlannedMins,
    totalActualMins,
    totalPlannedKm: Math.round(totalPlannedKm * 100) / 100,
    totalActualKm: Math.round(totalActualKm * 100) / 100,
    sportCount: segments.filter(s => s.segmentType !== 'TRANSITION').length
  };
};
