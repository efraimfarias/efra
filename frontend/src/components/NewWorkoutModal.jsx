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
  Layers
} from './GoogleIcon';
import ModalitySelector from './workout/ModalitySelector';
import GoogleIcon from './GoogleIcon';
import { SchemaTelemetryFields, StrengthBlocksEditor } from './workout/SchemaTelemetryFields';
import MultisportBuilder from './workout/MultisportBuilder';
import {
  getModalitySchema,
  getBorderIndicatorColor,
  createDefaultStrengthBlock,
  createDefaultTriathlonSegments,
  computeMultisportSummary
} from '../schemas/modalitySchema';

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

const formatDateShort = (iso) => {
  if (!iso || !iso.includes('-')) return '--';
  const [, m, d] = iso.split('-');
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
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

const formatClockPreview = (minutes) => {
  const mTotal = parseInt(minutes, 10);
  if (Number.isNaN(mTotal) || mTotal <= 0) return '0:00:00';
  const h = Math.floor(mTotal / 60);
  const m = mTotal % 60;
  return `${h}:${String(m).padStart(2, '0')}:00`;
};

const getZoneShortLabel = (hrZone) => {
  const z = String(hrZone || '').toUpperCase();
  if (z.includes('1')) return 'Leve';
  if (z.includes('2')) return 'Base';
  if (z.includes('3')) return 'Mod.';
  if (z.includes('4') || z.includes('5')) return 'Forte';
  return 'Base';
};

const SESSION_TYPES = [
  { id: 'INTERVALADO_Z5', label: 'Intervalado Z5' },
  { id: 'FARTLEK', label: 'Fartlek Aeróbio' },
  { id: 'LONGO', label: 'Longo / Base' },
  { id: 'TEMPO_RUN', label: 'Limiar Z4' },
  { id: 'REGENERATIVO', label: 'Regenerativo Z1' },
  { id: 'CORE', label: 'Força & Core' }
];

const WORKOUT_PRESETS_BY_GROUP = {
  RUN_WALK: [
    {
      id: 'run_regen',
      label: 'Regenerativo 5km',
      tag: 'Z1 • 30m',
      title: 'Corrida Regenerativa 5km',
      sessionType: 'REGENERATIVO',
      metrics: { distanceKm: '5.0', durationMinutes: '30', pace: '06:00 /km', heartRateZone: 'ZONA 1', heartRateBpm: '132', cadence: '176', tss: '32', borgScale: '3' },
      stages: [
        ['Etapa 1: Soltura Inicial', '5 min de trote muito leve + mobilidade de tornozelo e quadril.'],
        ['Etapa 2: Rodagem Leve Z1', '4 km contínuos confortáveis mantendo conversa fácil e cadência solta.'],
        ['Etapa 3: Desaquecimento', 'Caminhada leve 3 min + alongamento leve de panturrilha.']
      ]
    },
    {
      id: 'run_tiros',
      label: 'Tiros 10x400m Z5',
      tag: 'Z5 • 8km',
      title: 'Intervalado 10x400m Z5',
      sessionType: 'INTERVALADO_Z5',
      metrics: { distanceKm: '8.0', durationMinutes: '42', pace: '03:55 /km', heartRateZone: 'ZONA 5', heartRateBpm: '174', cadence: '188', tss: '78', borgScale: '8' },
      stages: [
        ['Etapa 1: Aquecimento + Educativos', '12 min Z1–Z2 leve + 4x80m acelerações progressivas.'],
        ['Etapa 2: 10x400m em Z5', '10 estímulos de 400m fortes (RPE 8–9) com 200m trote leve de recuperação.'],
        ['Etapa 3: Volta à Calma', '10 min trote regenerativo em Z1 até baixar a FC abaixo de 130 bpm.']
      ]
    },
    {
      id: 'run_tempo',
      label: 'Tempo Run 8km Z4',
      tag: 'Z4 • 38m',
      title: 'Tempo Run Limiar 8km',
      sessionType: 'TEMPO_RUN',
      metrics: { distanceKm: '8.0', durationMinutes: '38', pace: '04:25 /km', heartRateZone: 'ZONA 4', heartRateBpm: '164', cadence: '184', tss: '72', borgScale: '7' },
      stages: [
        ['Etapa 1: Aquecimento Progressivo', '2 km começando em Z1 e subindo até Z2 alto.'],
        ['Etapa 2: Bloco de Limiar (5km Z4)', '5 km sustentados no ritmo alvo de limiar com respiração ritmada.'],
        ['Etapa 3: Desaquecimento', '1 km trote solto para limpeza de lactato.']
      ]
    },
    {
      id: 'run_longao',
      label: 'Longão Base 16km',
      tag: 'Z2 • 88m',
      title: 'Longão Aeróbio 16km',
      sessionType: 'LONGO',
      metrics: { distanceKm: '16.0', durationMinutes: '88', pace: '05:30 /km', heartRateZone: 'ZONA 2', heartRateBpm: '144', cadence: '178', tss: '96', borgScale: '5' },
      stages: [
        ['Etapa 1: Saída Controlada', 'Primeiros 3 km em Z1–Z2 mantendo economia de corrida.'],
        ['Etapa 2: Cruzeiro Aeróbio', '11 km constantes em Z2; hidratação a cada 25 min e gel no km 8.'],
        ['Etapa 3: Fechamento Forte Leve', 'Últimos 2 km em Z2 alto / Z3 leve mantendo postura alta.']
      ]
    }
  ],
  CYCLING: [
    {
      id: 'bike_z2',
      label: 'Rolo Aeróbio 60m',
      tag: 'Z2 • 30km',
      title: 'Pedal Aeróbio Z2 (Base)',
      sessionType: 'LONGO',
      metrics: { distanceKm: '30.0', durationMinutes: '60', avgSpeedKmh: '30.0', powerWatts: '195', ftpPercent: '72', heartRateZone: 'ZONA 2', heartRateBpm: '140', cadence: '90', tss: '55', borgScale: '4' },
      stages: [
        ['Etapa 1: Aquecimento Girando Leve', '10 min com cadência 90–95 rpm em Z1.'],
        ['Etapa 2: Base Contínua 70–75% FTP', '40 min estáveis mantendo torque leve e cadência fluida.'],
        ['Etapa 3: Soltura Final', '10 min reduzindo carga progressivamente.']
      ]
    },
    {
      id: 'bike_ftp',
      label: 'Limiar FTP 2x20m',
      tag: 'Z4 • 65m',
      title: 'Sweet Spot / Limiar 2x20min',
      sessionType: 'TEMPO_RUN',
      metrics: { distanceKm: '36.0', durationMinutes: '65', avgSpeedKmh: '33.5', powerWatts: '260', ftpPercent: '92', heartRateZone: 'ZONA 4', heartRateBpm: '164', cadence: '92', tss: '84', borgScale: '7' },
      stages: [
        ['Etapa 1: Ativação', '15 min progressivos com 3x1 min em 100 rpm.'],
        ['Etapa 2: 2x20min @ 90–95% FTP', 'Dois blocos de 20 min no limiar com 5 min de giro leve entre eles.'],
        ['Etapa 3: Desaquecimento', '10 min Z1 solto + hidratação.']
      ]
    },
    {
      id: 'bike_long',
      label: 'Endurance Estrada 60km',
      tag: 'Z2 • 120m',
      title: 'Fundo Estrada 60km',
      sessionType: 'LONGO',
      metrics: { distanceKm: '60.0', durationMinutes: '120', avgSpeedKmh: '30.0', powerWatts: '205', ftpPercent: '75', heartRateZone: 'ZONA 2', heartRateBpm: '145', cadence: '88', tss: '112', borgScale: '6' },
      stages: [
        ['Etapa 1: Giro Inicial', '20 min em grupo/plano controlando potência em Z2.'],
        ['Etapa 2: Ritmo Sustentado + Subidas Z3', '80 min contínuos sem picos em Z5; 60g carboidrato/hora.'],
        ['Etapa 3: Retorno Solto', '20 min finais girando leve em Z1–Z2.']
      ]
    }
  ],
  SWIMMING: [
    {
      id: 'swim_tec',
      label: 'Técnica + Crawl 1800m',
      tag: 'Z2 • 1.8km',
      title: 'Natação Técnica & Base 1800m',
      sessionType: 'FARTLEK',
      metrics: { distanceKm: '1.8', durationMinutes: '45', pace: '02:00 /100m', heartRateZone: 'ZONA 2', heartRateBpm: '138', tss: '48', borgScale: '5', poolLengthMeters: '25', swimStroke: 'Crawl / Livre' },
      stages: [
        ['Etapa 1: Aquecimento + Educativos', '300m solto + 4x50m educativos de braçada e respiração bilateral.'],
        ['Etapa 2: Série Aeróbia', '3x400m crawl contínuo em Z2 com 20s descanso.'],
        ['Etapa 3: Soltura', '100m costas/crawl muito leve.']
      ]
    },
    {
      id: 'swim_css',
      label: 'Tiros 12x100m CSS',
      tag: 'Z4 • 2.2km',
      title: 'Intervalado 12x100m Ritmo CSS',
      sessionType: 'INTERVALADO_Z5',
      metrics: { distanceKm: '2.2', durationMinutes: '50', pace: '01:42 /100m', heartRateZone: 'ZONA 4', heartRateBpm: '160', tss: '68', borgScale: '8', poolLengthMeters: '25', swimStroke: 'Crawl / Livre' },
      stages: [
        ['Etapa 1: Aquecimento', '400m variando 100m crawl / 50m perna + 4x50m progressivo.'],
        ['Etapa 2: 12x100m @ CSS', '12 tiros de 100m fortes com 15s de pausa fixa na borda.'],
        ['Etapa 3: Desaquecimento', '200m solto para recuperação.']
      ]
    }
  ],
  GYM_STRENGTH: [
    {
      id: 'gym_force',
      label: 'Força + Core 50m',
      tag: 'RPE 7 • 50m',
      title: 'Força Funcional & Core',
      sessionType: 'CORE',
      metrics: { durationMinutes: '50', heartRateZone: 'ZONA 2', heartRateBpm: '126', tss: '45', borgScale: '7' }
    },
    {
      id: 'gym_prev',
      label: 'Mobilidade & Prevenção',
      tag: 'RPE 5 • 35m',
      title: 'Prevenção & Mobilidade Articular',
      sessionType: 'CORE',
      metrics: { durationMinutes: '35', heartRateZone: 'ZONA 1', heartRateBpm: '112', tss: '28', borgScale: '5' }
    }
  ],
  MULTISPORT: [
    {
      id: 'multi_brick',
      label: 'Brick Bike + Corrida',
      tag: 'Z3 • 25km',
      title: 'Treino Brick (Bike + Corrida)',
      sessionType: 'TEMPO_RUN',
      metrics: { distanceKm: '25.0', durationMinutes: '65', heartRateZone: 'ZONA 3', heartRateBpm: '156', tss: '78', borgScale: '7' }
    },
    {
      id: 'multi_sprint',
      label: 'Simulado Sprint Tri',
      tag: 'Z4 • 25.75km',
      title: 'Simulado Triathlon Sprint',
      sessionType: 'INTERVALADO_Z5',
      metrics: { distanceKm: '25.75', durationMinutes: '85', heartRateZone: 'ZONA 4', heartRateBpm: '165', tss: '105', borgScale: '8' }
    }
  ]
};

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

export default function NewWorkoutModal({ isOpen, onClose, onWorkoutCreated, athleteId = 1, defaultDate = null }) {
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
  const [stage1Title, setStage1Title] = useState('Aquecimento Dinâmico');
  const [stage1Desc, setStage1Desc] = useState('');
  const [stage2Title, setStage2Title] = useState('Bloco Principal');
  const [stage2Desc, setStage2Desc] = useState('');
  const [stage3Title, setStage3Title] = useState('Desaquecimento & Soltura');
  const [stage3Desc, setStage3Desc] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const schema = useMemo(() => getModalitySchema(modality), [modality]);
  const presets = useMemo(() => WORKOUT_PRESETS_BY_GROUP[schema.id] || [], [schema.id]);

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

  const previewPaceText = useMemo(() => {
    if (schema.id === 'GYM_STRENGTH') {
      return plannedValues.borgScale ? `RPE ${plannedValues.borgScale}` : '--';
    }
    if (schema.id === 'CYCLING') {
      if (plannedValues.avgSpeedKmh) return `${plannedValues.avgSpeedKmh}km/h`;
      if (plannedValues.powerWatts) return `${plannedValues.powerWatts}W`;
      return '0 km/h';
    }
    if (schema.id === 'SWIMMING') {
      return plannedValues.pace ? plannedValues.pace.replace(/\s+\//g, '/') : '0/100m';
    }
    return plannedValues.pace ? plannedValues.pace.replace(/\s+\//g, '/') : '0/km';
  }, [schema.id, plannedValues]);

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
      setError('Por favor, informe o título do treino ou escolha um Modelo Rápido.');
      return;
    }
    if (!date) {
      setError('Por favor, defina a data da sessão.');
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
        throw new Error(errorData.message || `Erro do servidor (${response.status})`);
      }

      const savedWorkout = await response.json();
      setSuccess(true);
      setTimeout(() => {
        onWorkoutCreated?.(savedWorkout);
        onClose();
      }, 500);
    } catch (err) {
      console.error('Erro ao cadastrar treino:', err);
      setError(err.message || 'Não foi possível cadastrar o treino no servidor.');
    } finally {
      setLoading(false);
    }
  };

  const todayIso = toLocalIsoDate();
  const tomorrowIso = shiftIsoDate(1);
  const plus2Iso = shiftIsoDate(2);
  const borgNum = Math.min(10, Math.max(1, parseInt(plannedValues.borgScale, 10) || 6));

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/80 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-5 animate-fade-in">
      <div className="bg-[#F4F6F9] border border-slate-300 w-full max-w-6xl rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden flex flex-col mt-auto md:my-auto max-h-[92dvh] md:max-h-[94dvh] efra-bottom-sheet pb-[env(safe-area-inset-bottom)] md:pb-0">
        {/* Mobile Sheet Drag Handle */}
        <div className="md:hidden bg-[#111827] pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-600" />
        </div>
        {/* Top Header */}
        <div className="bg-[#111827] text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 border-b border-[#1F2937] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#F97316]/20 border border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
              <GoogleIcon name={schema.modality.icon} className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold font-['Outfit'] text-white">
                  Criar Novo Treino
                </h2>
                <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold bg-[#F97316] text-white px-2 py-0.5 rounded uppercase">
                  {schema.modality.label}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-['IBM_Plex_Mono'] font-bold bg-slate-800 text-slate-200 px-2 py-0.5 rounded border border-slate-700">
                  <Calendar className="w-3 h-3 text-[#F97316]" />
                  {formatDateShort(date)}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 font-['IBM_Plex_Mono'] truncate">
                Use um modelo rápido ou personalize métricas, zonas e etapas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetForm}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-['IBM_Plex_Mono'] font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title="Limpar campos"
            >
              <Repeat className="w-3.5 h-3.5" />
              Limpar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form wrapper with scrollable body + sticky bottom footer */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Treino salvo no calendário! Atualizando visualização...</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
              {/* LEFT / MAIN BUILDER COLUMN */}
              <div className="lg:col-span-8 space-y-4">
                {/* 1. Modalidade & Modelos Rápidos */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#F97316]" />
                      1. ESCOLHA A MODALIDADE
                    </div>
                    <span className="text-[11px] font-['Outfit'] font-bold text-slate-700 bg-orange-50 border border-orange-200/80 px-2.5 py-0.5 rounded-full">
                      Selecionada: <span className="text-[#EA580C]">{schema.modality.label}</span>
                    </span>
                  </div>

                  <ModalitySelector value={modality} onChange={handleModalityChange} />

                  {presets.length > 0 && (
                    <div className="pt-2.5 border-t border-slate-100">
                      <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase mb-2 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                        Preenchimento Rápido (1 clique)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {presets.map((p) => {
                          const isSelected = activePresetId === p.id;
                          return (
                            <button
                              type="button"
                              key={p.id}
                              onClick={() => applyPreset(p)}
                              className={`px-3 py-1.5 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#F97316] text-white border-[#EA580C] shadow-xs'
                                  : 'bg-slate-50 hover:bg-orange-50/60 text-slate-800 border-slate-200 hover:border-[#F97316]/50'
                              }`}
                            >
                              <span className="font-['Outfit'] font-bold text-xs">{p.label}</span>
                              <span
                                className={`text-[9px] font-['IBM_Plex_Mono'] px-1.5 py-0.5 rounded font-bold ${
                                  isSelected ? 'bg-white/20 text-white' : 'bg-white text-slate-500 border border-slate-200'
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
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-4 shadow-xs">
                  <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#06B6D4]" />
                    2. IDENTIFICAÇÃO, DATA & STATUS
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                    <div className="sm:col-span-7">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                        Título do Treino *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={`ex: ${schema.modality.label} — Série Principal`}
                          className="w-full px-3.5 py-2.5 pr-8 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                          required
                        />
                        {title && (
                          <button
                            type="button"
                            onClick={() => setTitle('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                            title="Limpar título"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-5">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                          Data *
                        </label>
                        <div className="flex items-center gap-1 font-['IBM_Plex_Mono'] text-[10px]">
                          {[
                            { label: 'Hoje', val: todayIso },
                            { label: 'Amanhã', val: tomorrowIso },
                            { label: '+2d', val: plus2Iso }
                          ].map((shortcut) => (
                            <button
                              type="button"
                              key={shortcut.label}
                              onClick={() => setDate(shortcut.val)}
                              className={`px-1.5 py-0.5 rounded font-bold transition cursor-pointer ${
                                date === shortcut.val
                                  ? 'bg-[#111827] text-[#F97316]'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                        required
                      />
                    </div>
                  </div>

                  {/* Status + Session Type */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 pt-1">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                        Situação do Treino
                      </label>
                      <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl font-['IBM_Plex_Mono'] text-[11px] font-bold">
                        {[
                          { id: 'PLANNED', label: 'Planejado' },
                          { id: 'COMPLETED', label: 'Realizado' },
                          { id: 'PARTIAL', label: 'Parcial' }
                        ].map((st) => (
                          <button
                            type="button"
                            key={st.id}
                            onClick={() => setStatus(st.id)}
                            className={`py-1.5 px-2 rounded-lg transition cursor-pointer text-center ${
                              status === st.id
                                ? 'bg-[#111827] text-white shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sm:col-span-7">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                        Foco / Tipo de Sessão
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {SESSION_TYPES.map((type) => (
                          <button
                            type="button"
                            key={type.id}
                            onClick={() => setSessionType(type.id)}
                            className={`px-2.5 py-1.5 rounded-lg font-['IBM_Plex_Mono'] text-[11px] font-bold transition cursor-pointer ${
                              sessionType === type.id
                                ? 'bg-[#F97316] text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-[#F97316]" />
                        3. METAS & TELEMETRIA ({schema.label.toUpperCase()})
                      </span>

                      {/* Smart Auto-Calculation Helpers */}
                      <div className="flex flex-wrap items-center gap-1.5 font-['IBM_Plex_Mono'] text-[10px]">
                        {schema.id !== 'GYM_STRENGTH' && (
                          <>
                            <button
                              type="button"
                              onClick={handleAutoCalcDuration}
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-[#EA580C] border border-slate-200 font-bold transition cursor-pointer flex items-center gap-1"
                              title="Calcula Duração a partir de Distância + Pace/Velocidade"
                            >
                              <Clock className="w-3 h-3" />
                              Calc. Duração
                            </button>
                            <button
                              type="button"
                              onClick={handleAutoCalcPace}
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-[#EA580C] border border-slate-200 font-bold transition cursor-pointer"
                              title="Calcula Pace/Velocidade a partir de Distância + Duração"
                            >
                              Calc. {schema.id === 'CYCLING' ? 'Vel.' : 'Pace'}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={handleEstimateTss}
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-[#EA580C] border border-slate-200 font-bold transition cursor-pointer flex items-center gap-1"
                          title="Estima carga TSS com base em Duração e Zona de FC"
                        >
                          <Flame className="w-3 h-3 text-[#F97316]" />
                          Estimar TSS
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
                      <div className="pt-4 mt-2 border-t border-emerald-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-['IBM_Plex_Mono'] font-extrabold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5" />
                            REGISTRO EXECUTADO ({status === 'COMPLETED' ? 'REALIZADO' : 'PARCIAL'})
                          </span>
                          <button
                            type="button"
                            onClick={copyPlannedToActual}
                            className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition cursor-pointer"
                          >
                            Copiar valores do planejado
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
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#F97316]" />
                        4. ETAPAS DA SESSÃO (OPCIONAL)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowStages(prev => !prev)}
                        className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <GoogleIcon name={showStages ? 'expand_less' : 'expand_more'} className="w-4 h-4" />
                        {showStages ? 'Recolher etapas' : 'Detalhar Aquecimento / Principal / Volta à calma'}
                      </button>
                    </div>

                    {showStages && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase">Aquecimento</div>
                          <input
                            type="text"
                            value={stage1Title}
                            onChange={(e) => setStage1Title(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900"
                          />
                          <textarea
                            value={stage1Desc}
                            onChange={(e) => setStage1Desc(e.target.value)}
                            rows="3"
                            placeholder="Ex: 10 min trote leve Z1 + mobilidade..."
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700"
                          />
                        </div>

                        <div className="bg-orange-50/60 p-3 rounded-xl border border-orange-200 space-y-1.5">
                          <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase">Bloco Principal</div>
                          <input
                            type="text"
                            value={stage2Title}
                            onChange={(e) => setStage2Title(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-orange-300 rounded-lg text-xs font-bold text-orange-950"
                          />
                          <textarea
                            value={stage2Desc}
                            onChange={(e) => setStage2Desc(e.target.value)}
                            rows="3"
                            placeholder="Ex: 8x400m Z5 com 1min recuperação..."
                            className="w-full px-2.5 py-1.5 bg-white border border-orange-300 rounded-lg text-xs text-slate-700"
                          />
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase">Desaquecimento</div>
                          <input
                            type="text"
                            value={stage3Title}
                            onChange={(e) => setStage3Title(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900"
                          />
                          <textarea
                            value={stage3Desc}
                            onChange={(e) => setStage3Desc(e.target.value)}
                            rows="3"
                            placeholder="Ex: 5 min solto + hidratação..."
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Observações */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    Orientações / Observações do Treinador
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows="2"
                    placeholder="Hidratação, foco técnico, terreno ou observações clínicas..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>
              </div>

              {/* RIGHT SIDEBAR: LIVE CALENDAR CARD PREVIEW & INTENSITY SUMMARY */}
              <div className="lg:col-span-4 lg:sticky lg:top-0 space-y-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider">
                      PRÉVIA NO CALENDÁRIO
                    </span>
                    <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#F97316]">
                      {formatDateShort(date)}
                    </span>
                  </div>

                  {/* Mini Live Card matching WeeklyCalendarView */}
                  <div className="bg-white rounded-xl overflow-hidden shadow-sm border border-slate-200 max-w-[230px] mx-auto">
                    <div
                      className={`px-2.5 py-1.5 grid grid-cols-3 items-center ${
                        status === 'COMPLETED'
                          ? 'bg-[#86EFAC] text-[#064E3B]'
                          : status === 'PARTIAL'
                            ? 'bg-[#FDE047] text-[#713F12]'
                            : 'bg-slate-200 text-[#111827]'
                      }`}
                    >
                      <div className="flex items-center justify-start">
                        {status === 'PLANNED' ? (
                          <GoogleIcon name="schedule" className="w-3.5 h-3.5 text-slate-500" />
                        ) : (
                          <GoogleIcon name="check" className="w-4 h-4 font-bold" />
                        )}
                      </div>
                      <div className="flex items-center justify-center">
                        <GoogleIcon name={schema.modality.icon} className="w-5 h-5 text-[#111827]" />
                      </div>
                      <div className="flex items-center justify-end">
                        {status === 'COMPLETED' ? (
                          <GoogleIcon name="sentiment_satisfied" className="w-4 h-4" />
                        ) : status === 'PARTIAL' ? (
                          <GoogleIcon name="sentiment_neutral" className="w-4 h-4" />
                        ) : (
                          <span className="w-4" />
                        )}
                      </div>
                    </div>

                    <div className="px-2 pt-1.5 pb-1 border-b border-slate-100 text-[11px] font-bold font-['Outfit'] text-[#111827] truncate text-center">
                      {title.trim() || `${schema.modality.label} Estruturado`}
                    </div>

                    <div className="px-2.5 py-2 space-y-1.5 font-['IBM_Plex_Mono'] text-[11px] tabular-nums">
                      <div className="grid grid-cols-[1fr_20px_1fr] items-center gap-1">
                        <span className="text-center text-[#111827] font-semibold truncate">{previewDistText}</span>
                        <span className="flex items-center justify-center text-[#111827]">
                          <GoogleIcon name="add_road" filled className="w-3.5 h-3.5" />
                        </span>
                        <span className={`text-center truncate ${
                          status !== 'PLANNED' && actualValues.distanceKm
                            ? (status === 'COMPLETED' ? 'text-[#15803D] font-bold' : 'text-[#B45309] font-bold')
                            : 'text-slate-400'
                        }`}>
                          {status !== 'PLANNED' && actualValues.distanceKm ? `${actualValues.distanceKm} km` : '--'}
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_20px_1fr] items-center gap-1">
                        <span className="text-center text-[#111827] font-medium truncate">
                          {formatClockPreview(previewDurationMinutes)}
                        </span>
                        <span className="flex items-center justify-center text-[#111827]">
                          <GoogleIcon name="timer" className="w-3.5 h-3.5" />
                        </span>
                        <span className={`text-center truncate ${
                          status !== 'PLANNED' && actualValues.durationMinutes
                            ? (status === 'COMPLETED' ? 'text-[#15803D] font-bold' : 'text-[#B45309] font-bold')
                            : 'text-slate-400'
                        }`}>
                          {status !== 'PLANNED' && actualValues.durationMinutes ? formatClockPreview(actualValues.durationMinutes) : '--:--:--'}
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_20px_1fr] items-center gap-1">
                        <span className="text-center text-[#111827] font-medium truncate">{previewPaceText}</span>
                        <span className="flex items-center justify-center text-[#111827]">
                          <GoogleIcon name="bolt" filled className="w-3.5 h-3.5" />
                        </span>
                        <span className={`text-center truncate ${
                          status !== 'PLANNED' && actualValues.pace
                            ? (status === 'COMPLETED' ? 'text-[#15803D] font-bold' : 'text-[#B45309] font-bold')
                            : 'text-slate-400'
                        }`}>
                          {status !== 'PLANNED' && actualValues.pace ? actualValues.pace.replace(/\s+\//g, '/') : '--'}
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_20px_1fr] items-center gap-1">
                        <span className="text-center text-[#111827] font-semibold truncate">
                          {getZoneShortLabel(plannedValues.heartRateZone)}
                        </span>
                        <span className="flex items-center justify-center text-[#111827]">
                          <GoogleIcon name="favorite" filled className="w-3.5 h-3.5" />
                        </span>
                        <span className={`text-center truncate ${status !== 'PLANNED' && actualValues.heartRateBpm ? 'text-[#111827] font-semibold' : 'text-slate-400'}`}>
                          {status !== 'PLANNED' && actualValues.heartRateBpm ? `${actualValues.heartRateBpm} bpm` : '-- bpm'}
                        </span>
                      </div>

                      <div className="flex justify-end pt-0.5">
                        {status === 'COMPLETED' ? (
                          <span className="text-[8px] font-extrabold px-2 py-0.5 rounded-full bg-[#15803D] text-white">CUMPRIDO</span>
                        ) : status === 'PARTIAL' ? (
                          <span className="text-[8px] font-extrabold px-2 py-0.5 rounded-full bg-[#CA8A04] text-white">INCOMPLETO</span>
                        ) : (
                          <span className="text-[8px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">PLANEJADO</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Resumo Fisiológico / Carga */}
                <div className="bg-[#111827] text-white p-4 rounded-xl space-y-3 shadow-xs">
                  <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase">
                    <span>CARGA & INTENSIDADE</span>
                    <span className="text-[#F97316]">{plannedValues.heartRateZone || 'ZONA 3'}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 font-['IBM_Plex_Mono']">
                    <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-2.5">
                      <div className="text-[9px] text-slate-400 uppercase">CARGA TSS</div>
                      <div className="text-base font-extrabold text-white mt-0.5">
                        {plannedValues.tss || '--'} <span className="text-[10px] text-[#F97316]">pts</span>
                      </div>
                    </div>
                    <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-2.5">
                      <div className="text-[9px] text-slate-400 uppercase">DURAÇÃO</div>
                      <div className="text-base font-extrabold text-white mt-0.5">
                        {previewDurationMinutes || '0'} <span className="text-[10px] text-cyan-400">min</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] font-['IBM_Plex_Mono'] mb-1">
                      <span className="text-slate-400">PERCEPÇÃO DE ESFORÇO (BORG)</span>
                      <span className="font-bold text-[#F97316]">{borgNum} / 10</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#F97316] transition-all duration-300"
                        style={{ width: `${borgNum * 10}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Modal Actions Footer */}
          <div className="bg-white px-4 sm:px-6 py-3.5 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs font-['IBM_Plex_Mono'] text-slate-500">
              <span className="font-bold text-[#111827]">{schema.modality.label}</span>
              <span>•</span>
              <span>{formatDateShort(date)}</span>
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
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition cursor-pointer text-center"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={loading || success}
                className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-2.5 px-6 rounded-xl transition flex items-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="inline-block animate-spin mr-1">⟳</span>
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>{status === 'PLANNED' ? 'Criar Treino na Planilha' : 'Salvar Treino Realizado'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
