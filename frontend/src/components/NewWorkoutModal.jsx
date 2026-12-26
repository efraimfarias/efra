import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Check,
  Activity,
  Sparkles,
  AlertCircle,
  FileText,
  Sliders,
  Calendar,
  Clock,
  Flame,
  Repeat,
  Layers,
  ArrowLeft
} from './GoogleIcon';
import ModalitySelector from './workout/ModalitySelector';
import GoogleIcon from './GoogleIcon';
import { SchemaTelemetryFields, StrengthBlocksEditor } from './workout/SchemaTelemetryFields';
import MultisportBuilder from './workout/MultisportBuilder';
import {
  getModalitySchema,
  getModalityLabel,
  getSchemaGroupLabel,
  getBorderIndicatorColor,
  createDefaultStrengthBlock,
  createDefaultTriathlonSegments,
  computeMultisportSummary
} from '../schemas/modalitySchema';
import { useI18n } from '../i18n/I18nContext';

const toLocalIsoDate = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const shiftIsoDate = (daysOffset) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return toLocalIsoDate(d);
};

const formatDateShort = (iso, monthsShort) => {
  if (!iso || !iso.includes('-')) return '--';
  const [, m, d] = iso.split('-');
  const months = monthsShort || ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${d} ${months[Math.max(0, parseInt(m, 10) - 1)] || m}`;
};

const parsePaceToMin = (paceStr) => {
  if (!paceStr) return null;
  const match = String(paceStr).match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const mins = parseInt(match[1], 10);
  const secs = parseInt(match[2], 10);
  if (Number.isNaN(mins) || Number.isNaN(secs) || secs >= 60) return null;
  return mins + secs / 60;
};

const formatMinToPace = (minPerUnit, suffix) => {
  if (!minPerUnit || !Number.isFinite(minPerUnit) || minPerUnit <= 0) return '';
  let totalSec = Math.round(minPerUnit * 60);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} ${suffix}`;
};

const getSessionTypes = (L) => [
  { id: 'INTERVALADO_Z5', label: L('Intervalado Z5', 'Z5 Intervals', 'Series Z5') },
  { id: 'FARTLEK', label: L('Fartlek Aeróbio', 'Aerobic Fartlek', 'Fartlek Aeróbico') },
  { id: 'LONGO', label: L('Longo / Base', 'Long / Base', 'Largo / Base') },
  { id: 'TEMPO_RUN', label: L('Limiar Z4', 'Z4 Threshold', 'Umbral Z4') },
  { id: 'REGENERATIVO', label: L('Regenerativo Z1', 'Z1 Recovery', 'Regenerativo Z1') },
  { id: 'CORE', label: L('Força & Core', 'Strength & Core', 'Fuerza y Core') }
];

const getWorkoutPresetsByGroup = (L) => ({
  RUN_WALK: [
    {
      id: 'run_regen',
      label: L('Regenerativo 5km', 'Recovery 5km', 'Regenerativo 5km'),
      tag: 'Z1 • 30m',
      title: L('Corrida Regenerativa 5km', '5km Recovery Run', 'Carrera Regenerativa 5km'),
      sessionType: 'REGENERATIVO',
      metrics: { distanceKm: '5.0', durationMinutes: '30', pace: '06:00 /km', heartRateZone: 'ZONA 1', heartRateBpm: '132', cadence: '176', tss: '32', borgScale: '3' },
      stages: [
        [L('Etapa 1: Soltura Inicial', 'Stage 1: Easy Warmup', 'Etapa 1: Calentamiento'), L('5 min de trote muito leve + mobilidade de tornozelo e quadril.', '5 min very easy jog + ankle and hip mobility.', '5 min trote muy suave + movilidad de tobillo y cadera.')],
        [L('Etapa 2: Rodagem Leve Z1', 'Stage 2: Z1 Easy Run', 'Etapa 2: Rodaje Suave Z1'), L('4 km contínuos confortáveis mantendo conversa fácil e cadência solta.', '4 km steady comfortable pace at conversational effort.', '4 km continuos cómodos manteniendo conversación fácil.')],
        [L('Etapa 3: Desaquecimento', 'Stage 3: Cooldown', 'Etapa 3: Vuelta a la Calma'), L('Caminhada leve 3 min + alongamento leve de panturrilha.', '3 min light walk + gentle calf stretching.', 'Caminata suave 3 min + estiramiento suave de gemelos.')]
      ]
    },
    {
      id: 'run_tiros',
      label: L('Tiros 10x400m Z5', 'Intervals 10x400m Z5', 'Series 10x400m Z5'),
      tag: 'Z5 • 8km',
      title: L('Intervalado 10x400m Z5', '10x400m Z5 Intervals', 'Series 10x400m Z5'),
      sessionType: 'INTERVALADO_Z5',
      metrics: { distanceKm: '8.0', durationMinutes: '42', pace: '03:55 /km', heartRateZone: 'ZONA 5', heartRateBpm: '174', cadence: '188', tss: '78', borgScale: '8' },
      stages: [
        [L('Etapa 1: Aquecimento + Educativos', 'Stage 1: Warmup + Drills', 'Etapa 1: Calentamiento + Técnica'), L('12 min Z1–Z2 leve + 4x80m acelerações progressivas.', '12 min easy Z1–Z2 + 4x80m progressive strides.', '12 min suave Z1–Z2 + 4x80m progresivos.')],
        [L('Etapa 2: 10x400m em Z5', 'Stage 2: 10x400m @ Z5', 'Etapa 2: 10x400m en Z5'), L('10 estímulos de 400m fortes (RPE 8–9) com 200m trote leve de recuperação.', '10 hard 400m reps (RPE 8–9) with 200m easy jog recovery.', '10 repeticiones de 400m fuertes (RPE 8–9) con 200m de trote suave.')],
        [L('Etapa 3: Volta à Calma', 'Stage 3: Cooldown', 'Etapa 3: Vuelta a la Calma'), L('10 min trote regenerativo em Z1 até baixar a FC abaixo de 130 bpm.', '10 min Z1 recovery jog until HR drops below 130 bpm.', '10 min trote regenerativo en Z1 hasta bajar FC debajo de 130 bpm.')]
      ]
    },
    {
      id: 'run_tempo',
      label: L('Tempo Run 8km Z4', 'Tempo Run 8km Z4', 'Tempo Run 8km Z4'),
      tag: 'Z4 • 38m',
      title: L('Tempo Run Limiar 8km', '8km Threshold Tempo Run', 'Tempo Run Umbral 8km'),
      sessionType: 'TEMPO_RUN',
      metrics: { distanceKm: '8.0', durationMinutes: '38', pace: '04:25 /km', heartRateZone: 'ZONA 4', heartRateBpm: '164', cadence: '184', tss: '72', borgScale: '7' },
      stages: [
        [L('Etapa 1: Aquecimento Progressivo', 'Stage 1: Progressive Warmup', 'Etapa 1: Calentamiento Progresivo'), L('2 km começando em Z1 e subindo até Z2 alto.', '2 km starting in Z1 and building to high Z2.', '2 km empezando en Z1 y subiendo hasta Z2 alto.')],
        [L('Etapa 2: Bloco de Limiar (5km Z4)', 'Stage 2: Threshold Block (5km Z4)', 'Etapa 2: Bloque de Umbral (5km Z4)'), L('5 km sustentados no ritmo alvo de limiar com respiração ritmada.', '5 km held steady at threshold pace with rhythmic breathing.', '5 km sostenidos a ritmo objetivo de umbral con respiración rítmica.')],
        [L('Etapa 3: Desaquecimento', 'Stage 3: Cooldown', 'Etapa 3: Vuelta a la Calma'), L('1 km trote solto para limpeza de lactato.', '1 km easy jog to clear lactate.', '1 km trote suave para recuperación.')]
      ]
    },
    {
      id: 'run_longao',
      label: L('Longão Base 16km', 'Long Base Run 16km', 'Tirada Larga 16km'),
      tag: 'Z2 • 88m',
      title: L('Longão Aeróbio 16km', '16km Aerobic Long Run', 'Tirada Larga Aeróbica 16km'),
      sessionType: 'LONGO',
      metrics: { distanceKm: '16.0', durationMinutes: '88', pace: '05:30 /km', heartRateZone: 'ZONA 2', heartRateBpm: '144', cadence: '178', tss: '96', borgScale: '5' },
      stages: [
        [L('Etapa 1: Saída Controlada', 'Stage 1: Controlled Start', 'Etapa 1: Salida Controlada'), L('Primeiros 3 km em Z1–Z2 mantendo economia de corrida.', 'First 3 km in Z1–Z2 maintaining running economy.', 'Primeros 3 km en Z1–Z2 cuidando la economía de carrera.')],
        [L('Etapa 2: Cruzeiro Aeróbio', 'Stage 2: Aerobic Cruise', 'Etapa 2: Crucero Aeróbico'), L('11 km constantes em Z2; hidratação a cada 25 min e gel no km 8.', '11 km steady in Z2; hydrate every 25 min and take a gel at km 8.', '11 km constantes en Z2; hidratación cada 25 min y gel en el km 8.')],
        [L('Etapa 3: Fechamento Forte Leve', 'Stage 3: Steady Finish', 'Etapa 3: Cierre Controlado'), L('Últimos 2 km em Z2 alto / Z3 leve mantendo postura alta.', 'Last 2 km in high Z2 / low Z3 keeping tall posture.', 'Últimos 2 km en Z2 alto / Z3 suave manteniendo buena postura.')]
      ]
    }
  ],
  CYCLING: [
    {
      id: 'bike_z2',
      label: L('Rolo Aeróbio 60m', 'Aerobic Trainer 60m', 'Rodillo Aeróbico 60m'),
      tag: 'Z2 • 30km',
      title: L('Pedal Aeróbio Z2 (Base)', 'Z2 Aerobic Base Ride', 'Ciclismo Aeróbico Z2 (Base)'),
      sessionType: 'LONGO',
      metrics: { distanceKm: '30.0', durationMinutes: '60', avgSpeedKmh: '30.0', powerWatts: '195', ftpPercent: '72', heartRateZone: 'ZONA 2', heartRateBpm: '140', cadence: '90', tss: '55', borgScale: '4' },
      stages: [
        [L('Etapa 1: Aquecimento Girando Leve', 'Stage 1: Easy Spin Warmup', 'Etapa 1: Calentamiento Suave'), L('10 min com cadência 90–95 rpm em Z1.', '10 min spinning 90–95 rpm in Z1.', '10 min a 90–95 rpm en Z1.')],
        [L('Etapa 2: Base Contínua 70–75% FTP', 'Stage 2: Steady Base 70–75% FTP', 'Etapa 2: Base Continua 70–75% FTP'), L('40 min estáveis mantendo torque leve e cadência fluida.', '40 min steady keeping light torque and smooth cadence.', '40 min estables manteniendo torque suave y cadencia fluida.')],
        [L('Etapa 3: Soltura Final', 'Stage 3: Cooldown Spin', 'Etapa 3: Soltura Final'), L('10 min reduzindo carga progressivamente.', '10 min gradually reducing resistance.', '10 min reduciendo la resistencia gradualmente.')]
      ]
    },
    {
      id: 'bike_ftp',
      label: L('Limiar FTP 2x20m', 'FTP Threshold 2x20m', 'Umbral FTP 2x20m'),
      tag: 'Z4 • 65m',
      title: L('Sweet Spot / Limiar 2x20min', 'Sweet Spot / Threshold 2x20min', 'Sweet Spot / Umbral 2x20min'),
      sessionType: 'TEMPO_RUN',
      metrics: { distanceKm: '36.0', durationMinutes: '65', avgSpeedKmh: '33.5', powerWatts: '260', ftpPercent: '92', heartRateZone: 'ZONA 4', heartRateBpm: '164', cadence: '92', tss: '84', borgScale: '7' },
      stages: [
        [L('Etapa 1: Ativação', 'Stage 1: Activation', 'Etapa 1: Activación'), L('15 min progressivos com 3x1 min em 100 rpm.', '15 min progressive with 3x1 min at 100 rpm.', '15 min progresivos con 3x1 min a 100 rpm.')],
        [L('Etapa 2: 2x20min @ 90–95% FTP', 'Stage 2: 2x20min @ 90–95% FTP', 'Etapa 2: 2x20min @ 90–95% FTP'), L('Dois blocos de 20 min no limiar com 5 min de giro leve entre eles.', 'Two 20 min threshold blocks with 5 min easy spin between them.', 'Dos bloques de 20 min en umbral con 5 min de giro suave entre ellos.')],
        [L('Etapa 3: Desaquecimento', 'Stage 3: Cooldown', 'Etapa 3: Vuelta a la Calma'), L('10 min Z1 solto + hidratação.', '10 min easy Z1 + hydration.', '10 min Z1 suave + hidratación.')]
      ]
    },
    {
      id: 'bike_long',
      label: L('Endurance Estrada 60km', 'Road Endurance 60km', 'Fondo Ruta 60km'),
      tag: 'Z2 • 120m',
      title: L('Fundo Estrada 60km', '60km Road Endurance Ride', 'Fondo en Ruta 60km'),
      sessionType: 'LONGO',
      metrics: { distanceKm: '60.0', durationMinutes: '120', avgSpeedKmh: '30.0', powerWatts: '205', ftpPercent: '75', heartRateZone: 'ZONA 2', heartRateBpm: '145', cadence: '88', tss: '112', borgScale: '6' },
      stages: [
        [L('Etapa 1: Giro Inicial', 'Stage 1: Easy Rollout', 'Etapa 1: Giro Inicial'), L('20 min em grupo/plano controlando potência em Z2.', '20 min flat spin controlling power in Z2.', '20 min en llano controlando potencia en Z2.')],
        [L('Etapa 2: Ritmo Sustentado + Subidas Z3', 'Stage 2: Steady Pace + Z3 Climbs', 'Etapa 2: Ritmo Sostenido + Subidas Z3'), L('80 min contínuos sem picos em Z5; 60g carboidrato/hora.', '80 min steady without Z5 spikes; 60g carbs/hour.', '80 min continuos sin picos en Z5; 60g carbohidratos/hora.')],
        [L('Etapa 3: Retorno Solto', 'Stage 3: Easy Return', 'Etapa 3: Regreso Suave'), L('20 min finais girando leve em Z1–Z2.', 'Final 20 min easy spinning in Z1–Z2.', '20 min finales rodando suave en Z1–Z2.')]
      ]
    }
  ],
  SWIMMING: [
    {
      id: 'swim_tec',
      label: L('Técnica + Crawl 1800m', 'Drills + Free 1800m', 'Técnica + Crol 1800m'),
      tag: 'Z2 • 1.8km',
      title: L('Natação Técnica & Base 1800m', '1800m Swim Technique & Base', 'Natación Técnica y Base 1800m'),
      sessionType: 'FARTLEK',
      metrics: { distanceKm: '1.8', durationMinutes: '45', pace: '02:00 /100m', heartRateZone: 'ZONA 2', heartRateBpm: '138', tss: '48', borgScale: '5', poolLengthMeters: '25', swimStroke: 'Crawl / Livre' },
      stages: [
        [L('Etapa 1: Aquecimento + Educativos', 'Stage 1: Warmup + Drills', 'Etapa 1: Calentamiento + Técnica'), L('300m solto + 4x50m educativos de braçada e respiração bilateral.', '300m easy + 4x50m stroke drills and bilateral breathing.', '300m suave + 4x50m ejercicios de brazada y respiración bilateral.')],
        [L('Etapa 2: Série Aeróbia', 'Stage 2: Aerobic Set', 'Etapa 2: Serie Aeróbica'), L('3x400m crawl contínuo em Z2 com 20s descanso.', '3x400m steady freestyle in Z2 with 20s rest.', '3x400m crol continuo en Z2 con 20s de descanso.')],
        [L('Etapa 3: Soltura', 'Stage 3: Cooldown', 'Etapa 3: Vuelta a la Calma'), L('100m costas/crawl muito leve.', '100m very easy back/freestyle.', '100m espalda/crol muy suave.')]
      ]
    },
    {
      id: 'swim_css',
      label: L('Tiros 12x100m CSS', '12x100m CSS Intervals', 'Series 12x100m CSS'),
      tag: 'Z4 • 2.2km',
      title: L('Intervalado 12x100m Ritmo CSS', '12x100m CSS Pace Intervals', 'Series 12x100m Ritmo CSS'),
      sessionType: 'INTERVALADO_Z5',
      metrics: { distanceKm: '2.2', durationMinutes: '50', pace: '01:42 /100m', heartRateZone: 'ZONA 4', heartRateBpm: '160', tss: '68', borgScale: '8', poolLengthMeters: '25', swimStroke: 'Crawl / Livre' },
      stages: [
        [L('Etapa 1: Aquecimento', 'Stage 1: Warmup', 'Etapa 1: Calentamiento'), L('400m variando 100m crawl / 50m perna + 4x50m progressivo.', '400m mix 100m free / 50m kick + 4x50m build.', '400m alternando 100m crol / 50m patada + 4x50m progresivo.')],
        [L('Etapa 2: 12x100m @ CSS', 'Stage 2: 12x100m @ CSS', 'Etapa 2: 12x100m @ CSS'), L('12 tiros de 100m fortes com 15s de pausa fixa na borda.', '12 strong 100m repeats with 15s wall rest.', '12 series de 100m fuertes con 15s de descanso en pared.')],
        [L('Etapa 3: Desaquecimento', 'Stage 3: Cooldown', 'Etapa 3: Vuelta a la Calma'), L('200m solto para recuperação.', '200m easy recovery swim.', '200m suaves de recuperación.')]
      ]
    }
  ],
  GYM_STRENGTH: [
    {
      id: 'gym_force',
      label: L('Força + Core 50m', 'Strength + Core 50m', 'Fuerza + Core 50m'),
      tag: 'RPE 7 • 50m',
      title: L('Força Funcional & Core', 'Functional Strength & Core', 'Fuerza Funcional y Core'),
      sessionType: 'CORE',
      metrics: { durationMinutes: '50', heartRateZone: 'ZONA 2', heartRateBpm: '126', tss: '45', borgScale: '7' }
    },
    {
      id: 'gym_prev',
      label: L('Mobilidade & Prevenção', 'Mobility & Injury Prevention', 'Movilidad y Prevención'),
      tag: 'RPE 5 • 35m',
      title: L('Prevenção & Mobilidade Articular', 'Joint Mobility & Injury Prevention', 'Prevención y Movilidad Articular'),
      sessionType: 'CORE',
      metrics: { durationMinutes: '35', heartRateZone: 'ZONA 1', heartRateBpm: '112', tss: '28', borgScale: '5' }
    }
  ],
  MULTISPORT: [
    {
      id: 'multi_brick',
      label: L('Brick Bike + Corrida', 'Brick Bike + Run', 'Brick Bici + Carrera'),
      tag: 'Z3 • 25km',
      title: L('Treino Brick (Bike + Corrida)', 'Brick Workout (Bike + Run)', 'Entrenamiento Brick (Bici + Carrera)'),
      sessionType: 'TEMPO_RUN',
      metrics: { distanceKm: '25.0', durationMinutes: '65', heartRateZone: 'ZONA 3', heartRateBpm: '156', tss: '78', borgScale: '7' }
    },
    {
      id: 'multi_sprint',
      label: L('Simulado Sprint Tri', 'Sprint Tri Simulation', 'Simulacro Triatlón Sprint'),
      tag: 'Z4 • 25.75km',
      title: L('Simulado Triathlon Sprint', 'Sprint Triathlon Simulation', 'Simulacro Triatlón Sprint'),
      sessionType: 'INTERVALADO_Z5',
      metrics: { distanceKm: '25.75', durationMinutes: '85', heartRateZone: 'ZONA 4', heartRateBpm: '165', tss: '105', borgScale: '8' }
    }
  ]
});

const createInitialPlannedState = () => ({
  distanceKm: '10.0',
  durationMinutes: '50',
  pace: '05:00 /km',
  heartRateZone: 'ZONA 3',
  heartRateBpm: '152',
  cadence: '180',
  tss: '65',
  borgScale: '6',
  elevationGainM: '',
  avgSpeedKmh: '',
  powerWatts: '',
  ftpPercent: '',
  poolLengthMeters: '25',
  swimStroke: 'Crawl / Livre'
});

const createInitialActualState = () => ({
  distanceKm: '',
  durationMinutes: '',
  pace: '',
  heartRateZone: 'ZONA 3',
  heartRateBpm: '',
  cadence: '',
  tss: '',
  rpe: '',
  elevationGainM: '',
  avgSpeedKmh: '',
  powerWatts: ''
});

export default function NewWorkoutModal({ isOpen = true, onClose, onWorkoutCreated, athleteId = 1, defaultDate = null }) {
  const { L, lang, monthsShort } = useI18n();
  const [date, setDate] = useState(() => defaultDate || toLocalIsoDate());
  const [title, setTitle] = useState('');
  const [modality, setModality] = useState('Run');
  const [sessionType, setSessionType] = useState('LONGO');
  const [status, setStatus] = useState('PLANNED');
  const [activePresetId, setActivePresetId] = useState(null);

  const [plannedValues, setPlannedValues] = useState(createInitialPlannedState);
  const [actualValues, setActualValues] = useState(createInitialActualState);

  const [strengthBlocks, setStrengthBlocks] = useState([createDefaultStrengthBlock(1)]);
  const [multisportSegments, setMultisportSegments] = useState(createDefaultTriathlonSegments());

  const [showStages, setShowStages] = useState(false);
  const [stage1Title, setStage1Title] = useState(() => L('Aquecimento Dinâmico', 'Dynamic Warmup', 'Calentamiento Dinámico'));
  const [stage1Desc, setStage1Desc] = useState('');
  const [stage2Title, setStage2Title] = useState(() => L('Bloco Principal', 'Main Set', 'Bloque Principal'));
  const [stage2Desc, setStage2Desc] = useState('');
  const [stage3Title, setStage3Title] = useState(() => L('Desaquecimento & Soltura', 'Cooldown & Recovery', 'Vuelta a la Calma'));
  const [stage3Desc, setStage3Desc] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const schema = useMemo(() => getModalitySchema(modality), [modality]);
  const modalityLabel = useMemo(() => getModalityLabel(schema.modality, lang), [schema.modality, lang]);
  const groupLabel = useMemo(() => getSchemaGroupLabel(schema.id, lang), [schema.id, lang]);
  const presetsByGroup = useMemo(() => getWorkoutPresetsByGroup(L), [L]);
  const sessionTypes = useMemo(() => getSessionTypes(L), [L]);
  const presets = useMemo(() => presetsByGroup[schema.id] || [], [presetsByGroup, schema.id]);

  useEffect(() => {
    if (isOpen) {
      setDate(defaultDate || toLocalIsoDate());
      setError('');
      setSuccess(false);
    }
  }, [isOpen, defaultDate]);

  const multisportSummary = useMemo(
    () => (schema.id === 'MULTISPORT' ? computeMultisportSummary(multisportSegments) : null),
    [schema.id, multisportSegments]
  );

  // Preview numbers for right-side card preview & footer summary
  const previewDistText = useMemo(() => {
    if (schema.id === 'GYM_STRENGTH') {
      return `${strengthBlocks.length || 1} bloc.`;
    }
    if (schema.id === 'MULTISPORT' && multisportSummary) {
      return multisportSummary.totalPlannedKm > 0 ? `${multisportSummary.totalPlannedKm} km` : '0 km';
    }
    const d = parseFloat(plannedValues.distanceKm);
    if (!Number.isNaN(d) && d > 0) {
      return Number.isInteger(d) ? `${d} km` : `${d.toFixed(1)} km`;
    }
    return '0 km';
  }, [schema.id, strengthBlocks.length, multisportSummary, plannedValues.distanceKm]);

  const previewDurationMinutes = useMemo(() => {
    if (schema.id === 'MULTISPORT' && multisportSummary && multisportSummary.totalPlannedMins > 0) {
      return multisportSummary.totalPlannedMins;
    }
    return plannedValues.durationMinutes;
  }, [schema.id, multisportSummary, plannedValues.durationMinutes]);

  if (!isOpen) return null;

  const handlePlannedChange = (fieldOrPatch, val) => {
    setActivePresetId(null);
    setPlannedValues(prev =>
      typeof fieldOrPatch === 'object' && fieldOrPatch !== null
        ? { ...prev, ...fieldOrPatch }
        : { ...prev, [fieldOrPatch]: val }
    );
  };

  const handleActualChange = (fieldOrPatch, val) => {
    setActualValues(prev =>
      typeof fieldOrPatch === 'object' && fieldOrPatch !== null
        ? { ...prev, ...fieldOrPatch }
        : { ...prev, [fieldOrPatch]: val }
    );
  };

  const handleModalityChange = (nextModality) => {
    setModality(nextModality);
    setActivePresetId(null);
    const nextSchema = getModalitySchema(nextModality);

    if (nextSchema.id === 'SWIMMING') {
      setPlannedValues(prev => ({
        ...prev,
        distanceKm: prev.distanceKm === '10.0' ? '2.0' : prev.distanceKm,
        pace: !prev.pace || prev.pace.includes('/km') ? '01:55 /100m' : prev.pace,
        poolLengthMeters: prev.poolLengthMeters || '25'
      }));
    } else if (nextSchema.id === 'CYCLING') {
      setPlannedValues(prev => ({
        ...prev,
        distanceKm: prev.distanceKm === '2.0' ? '35.0' : prev.distanceKm,
        cadence: prev.cadence === '180' ? '90' : prev.cadence,
        avgSpeedKmh: prev.avgSpeedKmh || '30.0'
      }));
    } else if (nextSchema.id === 'RUN_WALK') {
      setPlannedValues(prev => ({
        ...prev,
        distanceKm: prev.distanceKm === '35.0' ? '10.0' : prev.distanceKm,
        cadence: prev.cadence === '90' ? '180' : prev.cadence,
        pace: !prev.pace || prev.pace.includes('/100m') ? '05:00 /km' : prev.pace
      }));
    } else if (nextSchema.id === 'GYM_STRENGTH') {
      setSessionType('CORE');
      if (strengthBlocks.length === 0) {
        setStrengthBlocks([createDefaultStrengthBlock(1)]);
      }
    } else if (nextSchema.id === 'MULTISPORT') {
      if (multisportSegments.length === 0) {
        setMultisportSegments(createDefaultTriathlonSegments());
      }
    }
  };

  const applyPreset = (preset) => {
    setActivePresetId(preset.id);
    setTitle(preset.title);
    setSessionType(preset.sessionType);
    setPlannedValues(prev => ({
      ...prev,
      ...preset.metrics
    }));
    if (preset.stages && preset.stages.length === 3) {
      setStage1Title(preset.stages[0][0]);
      setStage1Desc(preset.stages[0][1]);
      setStage2Title(preset.stages[1][0]);
      setStage2Desc(preset.stages[1][1]);
      setStage3Title(preset.stages[2][0]);
      setStage3Desc(preset.stages[2][1]);
      setShowStages(true);
    }
  };

  const handleAutoCalcDuration = () => {
    const distKm = parseFloat(plannedValues.distanceKm);
    if (Number.isNaN(distKm) || distKm <= 0) return;

    if (schema.id === 'CYCLING') {
      const spd = parseFloat(plannedValues.avgSpeedKmh);
      if (!Number.isNaN(spd) && spd > 0) {
        handlePlannedChange('durationMinutes', String(Math.max(1, Math.round((distKm / spd) * 60))));
      }
      return;
    }

    const paceMin = parsePaceToMin(plannedValues.pace);
    if (paceMin && paceMin > 0) {
      const units = schema.id === 'SWIMMING' ? distKm * 10 : distKm;
      handlePlannedChange('durationMinutes', String(Math.max(1, Math.round(units * paceMin))));
    }
  };

  const handleAutoCalcPace = () => {
    const distKm = parseFloat(plannedValues.distanceKm);
    const durMin = parseFloat(plannedValues.durationMinutes);
    if (Number.isNaN(distKm) || distKm <= 0 || Number.isNaN(durMin) || durMin <= 0) return;

    if (schema.id === 'CYCLING') {
      const speed = (distKm / (durMin / 60)).toFixed(1);
      handlePlannedChange('avgSpeedKmh', speed);
    } else if (schema.id === 'SWIMMING') {
      const pacePer100m = durMin / (distKm * 10);
      handlePlannedChange('pace', formatMinToPace(pacePer100m, '/100m'));
    } else {
      const pacePerKm = durMin / distKm;
      handlePlannedChange('pace', formatMinToPace(pacePerKm, '/km'));
    }
  };

  const handleEstimateTss = () => {
    const durMin = parseFloat(previewDurationMinutes);
    if (Number.isNaN(durMin) || durMin <= 0) return;
    const z = String(plannedValues.heartRateZone || '');
    const intensityFactor = z.includes('5') ? 1.08 : z.includes('4') ? 0.96 : z.includes('3') ? 0.85 : z.includes('2') ? 0.72 : 0.58;
    const estimated = Math.max(5, Math.round((durMin / 60) * 100 * intensityFactor * intensityFactor));
    handlePlannedChange('tss', String(estimated));
  };

  const copyPlannedToActual = () => {
    setActualValues({
      distanceKm: plannedValues.distanceKm || '',
      durationMinutes: String(previewDurationMinutes || ''),
      pace: plannedValues.pace || '',
      heartRateZone: plannedValues.heartRateZone || 'ZONA 3',
      heartRateBpm: plannedValues.heartRateBpm || '',
      cadence: plannedValues.cadence || '',
      tss: plannedValues.tss || '',
      rpe: plannedValues.borgScale || '',
      elevationGainM: plannedValues.elevationGainM || '',
      avgSpeedKmh: plannedValues.avgSpeedKmh || '',
      powerWatts: plannedValues.powerWatts || ''
    });
  };

  const handleResetForm = () => {
    setTitle('');
    setActivePresetId(null);
    setStatus('PLANNED');
    setPlannedValues(createInitialPlannedState());
    setActualValues(createInitialActualState());
    setStage1Desc('');
    setStage2Desc('');
    setStage3Desc('');
    setNotes('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(L('Por favor, informe o título do treino ou escolha um Modelo Rápido.', 'Please enter a workout title or choose a Quick Template.', 'Por favor, indica el título del entrenamiento o elige una Plantilla Rápida.'));
      return;
    }
    if (!date) {
      setError(L('Por favor, defina a data da sessão.', 'Please select the session date.', 'Por favor, selecciona la fecha de la sesión.'));
      return;
    }

    setLoading(true);
    setError('');

    let finalPlannedDist = plannedValues.distanceKm ? parseFloat(plannedValues.distanceKm) : null;
    let finalPlannedDur = plannedValues.durationMinutes ? parseInt(plannedValues.durationMinutes, 10) : null;

    if (schema.id === 'MULTISPORT' && multisportSegments.length > 0) {
      const summary = computeMultisportSummary(multisportSegments);
      if (summary.totalPlannedKm > 0) finalPlannedDist = summary.totalPlannedKm;
      if (summary.totalPlannedMins > 0) finalPlannedDur = summary.totalPlannedMins;
    }

    if (schema.id === 'GYM_STRENGTH') {
      finalPlannedDist = null;
    }

    const isExecuted = status === 'COMPLETED' || status === 'PARTIAL';

    const payload = {
      title: title.trim(),
      date,
      modality,
      sessionType,
      status,
      borderIndicatorColor: getBorderIndicatorColor(modality),
      plannedDistanceKm: finalPlannedDist,
      plannedDurationMinutes: finalPlannedDur,
      plannedPace: schema.showPace ? (plannedValues.pace || null) : null,
      plannedHeartRateZone: plannedValues.heartRateZone || null,
      plannedHeartRateBpm: plannedValues.heartRateBpm ? parseInt(plannedValues.heartRateBpm, 10) : null,
      plannedCadence: plannedValues.cadence ? parseInt(plannedValues.cadence, 10) : null,
      plannedTss: plannedValues.tss ? parseInt(plannedValues.tss, 10) : null,
      plannedBorgScale: plannedValues.borgScale ? parseInt(plannedValues.borgScale, 10) : null,
      plannedElevationGainM: plannedValues.elevationGainM ? parseFloat(plannedValues.elevationGainM) : null,
      plannedAvgSpeedKmh: plannedValues.avgSpeedKmh ? parseFloat(plannedValues.avgSpeedKmh) : null,
      plannedPowerWatts: plannedValues.powerWatts ? parseInt(plannedValues.powerWatts, 10) : null,
      plannedFtpPercent: plannedValues.ftpPercent ? parseInt(plannedValues.ftpPercent, 10) : null,
      poolLengthMeters: schema.showPoolLength && plannedValues.poolLengthMeters ? parseInt(plannedValues.poolLengthMeters, 10) : null,
      swimStroke: schema.id === 'SWIMMING' ? (plannedValues.swimStroke || null) : null,
      strengthBlocksJson: schema.id === 'GYM_STRENGTH' ? JSON.stringify(strengthBlocks) : null,
      multisportSegmentsJson: schema.id === 'MULTISPORT' ? JSON.stringify(multisportSegments) : null,
      stage1Title: schema.id !== 'GYM_STRENGTH' && stage1Desc.trim() ? (stage1Title || null) : null,
      stage1Desc: schema.id !== 'GYM_STRENGTH' ? (stage1Desc.trim() || null) : null,
      stage2Title: schema.id !== 'GYM_STRENGTH' && stage2Desc.trim() ? (stage2Title || null) : null,
      stage2Desc: schema.id !== 'GYM_STRENGTH' ? (stage2Desc.trim() || null) : null,
      stage3Title: schema.id !== 'GYM_STRENGTH' && stage3Desc.trim() ? (stage3Title || null) : null,
      stage3Desc: schema.id !== 'GYM_STRENGTH' ? (stage3Desc.trim() || null) : null,
      athleteFeedbackNotes: notes.trim() || null,
      ...(isExecuted ? {
        actualDistanceKm: actualValues.distanceKm !== '' ? parseFloat(actualValues.distanceKm) : null,
        actualDurationMinutes: actualValues.durationMinutes !== '' ? parseInt(actualValues.durationMinutes, 10) : null,
        actualPace: schema.showPace ? (actualValues.pace || null) : null,
        actualHeartRateAvg: actualValues.heartRateBpm !== '' ? parseInt(actualValues.heartRateBpm, 10) : null,
        actualCadence: actualValues.cadence !== '' ? parseInt(actualValues.cadence, 10) : null,
        actualTss: actualValues.tss !== '' ? parseInt(actualValues.tss, 10) : null,
        actualRpe: actualValues.rpe !== '' ? parseInt(actualValues.rpe, 10) : null,
        actualElevationGainM: actualValues.elevationGainM !== '' ? parseFloat(actualValues.elevationGainM) : null,
        actualAvgSpeedKmh: actualValues.avgSpeedKmh !== '' ? parseFloat(actualValues.avgSpeedKmh) : null,
        actualPowerWatts: actualValues.powerWatts !== '' ? parseInt(actualValues.powerWatts, 10) : null
      } : {})
    };

    try {
      const response = await fetch(`/api/workouts?athleteId=${athleteId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || L(`Erro do servidor (${response.status})`, `Server error (${response.status})`, `Error del servidor (${response.status})`));
      }

      const savedWorkout = await response.json();
      setSuccess(true);
      setTimeout(() => {
        onWorkoutCreated?.(savedWorkout);
        onClose();
      }, 500);
    } catch (err) {
      console.error('Erro ao cadastrar treino:', err);
      setError(err.message || L('Não foi possível cadastrar o treino no servidor.', 'Could not save workout to server.', 'No se pudo guardar el entrenamiento en el servidor.'));
    } finally {
      setLoading(false);
    }
  };

  const todayIso = toLocalIsoDate();
  const tomorrowIso = shiftIsoDate(1);
  const plus2Iso = shiftIsoDate(2);

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-3 sm:py-5 space-y-3.5 sm:space-y-5 font-sans animate-fade-in">
      {/* Top Page Header (Desktop — no mobile o Top App Bar já exibe Novo Treino e Voltar) */}
      <div className="hidden md:flex bg-white dark:bg-[#111827] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition cursor-pointer shrink-0"
            title={L('Voltar', 'Back', 'Volver')}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{L('Voltar', 'Back', 'Volver')}</span>
          </button>
          <div className="w-11 h-11 rounded-2xl bg-[#111827] dark:bg-[#1E293B] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
            <GoogleIcon name={schema.modality.icon} className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {L('Criar Novo Treino', 'Create New Workout', 'Crear Nuevo Entrenamiento')}
              </h1>
              <span className="text-[11px] font-sans font-semibold bg-[#F97316] text-white px-2.5 py-0.5 rounded-md">
                {modalityLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-sans tabular-nums font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                <Calendar className="w-3.5 h-3.5 text-[#F97316]" />
                {formatDateShort(date, monthsShort)}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-sans mt-0.5">
              {L('Use um modelo rápido ou personalize métricas, zonas e etapas', 'Use a quick template or customize metrics, zones, and stages', 'Usa una plantilla rápida o personaliza métricas, zonas y etapas')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetForm}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-sans font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer shrink-0"
          title={L('Limpar campos', 'Clear fields', 'Limpiar campos')}
        >
          <Repeat className="w-3.5 h-3.5" />
          <span>{L('Limpar', 'Reset', 'Limpiar')}</span>
        </button>
      </div>

      {/* Form with natural page flow */}
      <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
        <div className="space-y-3.5 sm:space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{L('Treino salvo no calendário! Atualizando visualização...', 'Workout saved to calendar! Updating view...', '¡Entrenamiento guardado! Actualizando vista...')}</span>
              </div>
            )}

            <div className="space-y-3.5 sm:space-y-4">
              {/* MAIN BUILDER COLUMN */}
              <div className="space-y-3.5 sm:space-y-4">
                {/* 1. Modalidade & Modelos Rápidos */}
                <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-sans font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-[#F97316]" />
                      <span>{L('1. Modalidade', '1. Sport / Modality', '1. Modalidad')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetForm}
                      className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 active:bg-slate-200 dark:active:bg-slate-700 transition cursor-pointer"
                      title={L('Limpar campos', 'Clear fields', 'Limpiar campos')}
                    >
                      <Repeat className="w-3 h-3" />
                      <span>{L('Limpar', 'Reset', 'Limpiar')}</span>
                    </button>
                  </div>

                  <ModalitySelector value={modality} onChange={handleModalityChange} />

                  {presets.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                        <span>{L('Modelos rápidos (1 clique)', 'Quick templates (1-click)', 'Plantillas rápidas (1 clic)')}</span>
                      </div>
                      <div
                        className="flex items-stretch gap-2 overflow-x-auto sm:flex-wrap pb-1 sm:pb-0 select-none"
                        style={{ WebkitTapHighlightColor: 'transparent' }}
                      >
                        {presets.map((p) => {
                          const isSelected = activePresetId === p.id;
                          return (
                            <button
                              type="button"
                              key={p.id}
                              onClick={() => applyPreset(p)}
                              className={`shrink-0 sm:shrink px-3 py-2 rounded-xl border text-left transition flex flex-col justify-center gap-0.5 min-w-[144px] sm:min-w-0 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#F97316] text-white border-[#EA580C] shadow-xs'
                                  : 'bg-slate-50 dark:bg-[#1E293B] hover:bg-orange-50/60 dark:hover:bg-orange-500/15 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-[#F97316]/50'
                              }`}
                            >
                              <span className="font-sans font-semibold text-xs leading-tight">{p.label}</span>
                              <span
                                className={`text-[11px] font-sans tabular-nums leading-tight ${
                                  isSelected ? 'text-orange-100' : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {p.tag}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Identificação, Data & Status */}
                <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3.5 shadow-xs">
                  <div className="text-xs font-sans font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#06B6D4]" />
                    <span>{L('2. Identificação, Data & Status', '2. Title, Date & Status', '2. Título, Fecha y Estado')}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                    <div className="sm:col-span-7">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {L('Título do Treino *', 'Workout Title *', 'Título del Entrenamiento *')}
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={`${L('ex', 'e.g.', 'ej')}: ${modalityLabel} — ${L('Série Principal', 'Main Session', 'Serie Principal')}`}
                          className="w-full min-h-[44px] px-3.5 py-2.5 pr-9 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                          required
                        />
                        {title && (
                          <button
                            type="button"
                            onClick={() => setTitle('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                            title={L('Limpar título', 'Clear title', 'Limpiar título')}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-5">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {L('Data *', 'Date *', 'Fecha *')}
                        </label>
                        <div className="flex items-center gap-1 font-sans tabular-nums text-[11px]">
                          {[
                            { label: L('Hoje', 'Today', 'Hoy'), val: todayIso },
                            { label: L('Amanhã', 'Tomorrow', 'Mañana'), val: tomorrowIso },
                            { label: '+2d', val: plus2Iso }
                          ].map((shortcut) => (
                            <button
                              type="button"
                              key={shortcut.label}
                              onClick={() => setDate(shortcut.val)}
                              className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                                date === shortcut.val
                                  ? 'bg-[#111827] dark:bg-[#F97316] text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {shortcut.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2.5 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-slate-900 dark:text-white tabular-nums focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                        required
                      />
                    </div>
                  </div>

                  {/* Status + Session Type */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 pt-1">
                    <div className="sm:col-span-5">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {L('Situação do Treino', 'Workout Status', 'Estado del Entrenamiento')}
                      </label>
                      <div
                        className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl font-sans text-xs font-semibold select-none"
                        style={{ WebkitTapHighlightColor: 'transparent' }}
                      >
                        {[
                          { id: 'PLANNED', label: L('Planejado', 'Planned', 'Planificado') },
                          { id: 'COMPLETED', label: L('Realizado', 'Completed', 'Completado') },
                          { id: 'PARTIAL', label: L('Parcial', 'Partial', 'Parcial') }
                        ].map((st) => (
                          <button
                            type="button"
                            key={st.id}
                            onClick={() => setStatus(st.id)}
                            className={`py-2 sm:py-1.5 px-2 rounded-lg transition cursor-pointer text-center ${
                              status === st.id
                                ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sm:col-span-7">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {L('Foco / Tipo de Sessão', 'Focus / Session Type', 'Enfoque / Tipo de Sesión')}
                      </label>
                      <div
                        className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap pb-1 sm:pb-0 select-none"
                        style={{ WebkitTapHighlightColor: 'transparent' }}
                      >
                        {sessionTypes.map((type) => (
                          <button
                            type="button"
                            key={type.id}
                            onClick={() => setSessionType(type.id)}
                            className={`px-3 py-2 sm:py-1.5 rounded-full font-sans text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                              sessionType === type.id
                                ? 'bg-[#F97316] text-white shadow-xs'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {type.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Metas & Telemetria (Planejado + Auto-calc + Realizado opcional) */}
                {schema.id === 'MULTISPORT' ? (
                  <MultisportBuilder
                    segments={multisportSegments}
                    onChange={setMultisportSegments}
                    showActual={status === 'COMPLETED' || status === 'PARTIAL'}
                  />
                ) : (
                  <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3.5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-sans font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <Sliders className="w-4 h-4 text-[#F97316]" />
                        <span>{L('3. Metas & Telemetria', '3. Targets & Telemetry', '3. Metas y Telemetría')} ({groupLabel})</span>
                      </span>

                      {/* Smart Auto-Calculation Helpers */}
                      <div className="flex flex-wrap items-center gap-1.5 font-sans text-[11px]">
                        {schema.id !== 'GYM_STRENGTH' && (
                          <>
                            <button
                              type="button"
                              onClick={handleAutoCalcDuration}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-500/15 text-slate-700 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-300 border border-slate-200 dark:border-slate-700 font-semibold transition cursor-pointer flex items-center gap-1"
                              title={L('Calcula Duração a partir de Distância + Pace/Velocidade', 'Calculates Duration from Distance + Pace/Speed', 'Calcula Duración desde Distancia + Ritmo/Velocidad')}
                            >
                              <Clock className="w-3.5 h-3.5" />
                              {L('Calc. Duração', 'Calc. Duration', 'Calc. Duración')}
                            </button>
                            <button
                              type="button"
                              onClick={handleAutoCalcPace}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-500/15 text-slate-700 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-300 border border-slate-200 dark:border-slate-700 font-semibold transition cursor-pointer"
                              title={L('Calcula Pace/Velocidade a partir de Distância + Duração', 'Calculates Pace/Speed from Distance + Duration', 'Calcula Ritmo/Velocidad desde Distancia + Duración')}
                            >
                              {schema.id === 'CYCLING' ? L('Calc. Vel.', 'Calc. Speed', 'Calc. Vel.') : L('Calc. Pace', 'Calc. Pace', 'Calc. Ritmo')}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={handleEstimateTss}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-500/15 text-slate-700 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-300 border border-slate-200 dark:border-slate-700 font-semibold transition cursor-pointer flex items-center gap-1"
                          title={L('Estima carga TSS com base em Duração e Zona de FC', 'Estimates TSS based on Duration and HR Zone', 'Estima carga TSS según Duración y Zona de FC')}
                        >
                          <Flame className="w-3.5 h-3.5 text-[#F97316]" />
                          {L('Estimar TSS', 'Estimate TSS', 'Estimar TSS')}
                        </button>
                      </div>
                    </div>

                    <SchemaTelemetryFields
                      mode="planned"
                      schema={schema}
                      values={plannedValues}
                      onChange={handlePlannedChange}
                    />

                    {/* Conditional Actual Execution Inputs when COMPLETED or PARTIAL */}
                    {(status === 'COMPLETED' || status === 'PARTIAL') && (
                      <div className="pt-4 mt-2 border-t border-emerald-200 dark:border-emerald-800/60 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-sans font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                            <Check className="w-4 h-4" />
                            <span>{L('Registro Executado', 'Logged Results', 'Registro Ejecutado')} ({status === 'COMPLETED' ? L('Realizado', 'Completed', 'Completado') : L('Parcial', 'Partial', 'Parcial')})</span>
                          </span>
                          <button
                            type="button"
                            onClick={copyPlannedToActual}
                            className="text-xs font-sans font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70 transition cursor-pointer"
                          >
                            {L('Copiar valores do planejado', 'Copy planned values', 'Copiar valores planificados')}
                          </button>
                        </div>

                        <SchemaTelemetryFields
                          mode="actual"
                          schema={schema}
                          values={actualValues}
                          onChange={handleActualChange}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* 4. Blocos de Força OU Etapas da Sessão (expansível) + Observações */}
                {schema.id === 'GYM_STRENGTH' ? (
                  <StrengthBlocksEditor blocks={strengthBlocks} onChange={setStrengthBlocks} />
                ) : schema.id !== 'MULTISPORT' ? (
                  <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-sans font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-[#F97316]" />
                        <span>{L('4. Etapas da Sessão (opcional)', '4. Session Stages (optional)', '4. Etapas de la Sesión (opcional)')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowStages(prev => !prev)}
                        className="text-xs font-sans font-semibold text-[#EA580C] dark:text-orange-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <GoogleIcon name={showStages ? 'expand_less' : 'expand_more'} className="w-4 h-4" />
                        {showStages ? L('Recolher', 'Collapse', 'Ocultar') : L('Detalhar etapas', 'Detail stages', 'Detallar etapas')}
                      </button>
                    </div>

                    {showStages && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                        <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                          <div className="text-xs font-sans font-semibold text-slate-500 dark:text-slate-400">{L('Aquecimento', 'Warmup', 'Calentamiento')}</div>
                          <input
                            type="text"
                            value={stage1Title}
                            onChange={(e) => setStage1Title(e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-base sm:text-xs font-semibold text-slate-900 dark:text-white"
                          />
                          <textarea
                            value={stage1Desc}
                            onChange={(e) => setStage1Desc(e.target.value)}
                            rows="3"
                            placeholder={L('Ex: 10 min trote leve Z1 + mobilidade...', 'e.g. 10 min easy Z1 jog + mobility...', 'Ej: 10 min trote suave Z1 + movilidad...')}
                            className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-base sm:text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                        </div>

                        <div className="bg-orange-50/60 dark:bg-orange-950/30 p-3 rounded-xl border border-orange-200 dark:border-orange-500/40 space-y-1.5">
                          <div className="text-xs font-sans font-semibold text-[#EA580C] dark:text-orange-400">{L('Bloco Principal', 'Main Set', 'Bloque Principal')}</div>
                          <input
                            type="text"
                            value={stage2Title}
                            onChange={(e) => setStage2Title(e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-orange-300 dark:border-orange-500/50 rounded-lg text-base sm:text-xs font-semibold text-orange-950 dark:text-orange-200"
                          />
                          <textarea
                            value={stage2Desc}
                            onChange={(e) => setStage2Desc(e.target.value)}
                            rows="3"
                            placeholder={L('Ex: 8x400m Z5 com 1min recuperação...', 'e.g. 8x400m Z5 with 1min recovery...', 'Ej: 8x400m Z5 con 1min recuperación...')}
                            className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-orange-300 dark:border-orange-500/50 rounded-lg text-base sm:text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                        </div>

                        <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                          <div className="text-xs font-sans font-semibold text-slate-500 dark:text-slate-400">{L('Desaquecimento', 'Cooldown', 'Vuelta a la Calma')}</div>
                          <input
                            type="text"
                            value={stage3Title}
                            onChange={(e) => setStage3Title(e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-base sm:text-xs font-semibold text-slate-900 dark:text-white"
                          />
                          <textarea
                            value={stage3Desc}
                            onChange={(e) => setStage3Desc(e.target.value)}
                            rows="3"
                            placeholder={L('Ex: 5 min solto + hidratação...', 'e.g. 5 min easy + hydration...', 'Ej: 5 min suave + hidratación...')}
                            className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg text-base sm:text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Observações */}
                <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                  <label className="block text-xs font-sans font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {L('Orientações / Observações do Treinador', 'Coach Notes / Instructions', 'Indicaciones / Notas del Entrenador')}
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows="2"
                    placeholder={L('Hidratação, foco técnico, terreno ou observações clínicas...', 'Hydration, technique focus, terrain, or clinical notes...', 'Hidratación, enfoque técnico, terreno u observaciones clínicas...')}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Form Actions Footer */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:px-6 sm:py-3.5 shadow-sm flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 md:sticky md:bottom-4 md:z-20">
            <div className="hidden md:flex items-center gap-2 text-xs font-sans tabular-nums text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-[#111827] dark:text-white">{modalityLabel}</span>
              <span>•</span>
              <span>{formatDateShort(date, monthsShort)}</span>
              <span>•</span>
              <span>{previewDistText}</span>
              <span>•</span>
              <span>{previewDurationMinutes || 0} min</span>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="w-full sm:w-auto px-5 py-3 sm:py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-xs transition cursor-pointer text-center"
              >
                {L('Cancelar', 'Cancel', 'Cancelar')}
              </button>

              <button
                type="submit"
                disabled={loading || success}
                className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] py-3.5 sm:py-2.5 px-6 rounded-xl transition flex items-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer text-sm"
              >
                {loading ? (
                  <>
                    <span className="inline-block animate-spin mr-1">⟳</span>
                    <span>{L('Salvando...', 'Saving...', 'Guardando...')}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>{status === 'PLANNED' ? L('Criar Treino na Planilha', 'Create Workout', 'Crear Entrenamiento') : L('Salvar Treino Realizado', 'Save Logged Workout', 'Guardar Entrenamiento Realizado')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
    </div>
  );
}
