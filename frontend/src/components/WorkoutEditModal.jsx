import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import {
  X,
  Trash2,
  Check,
  Activity,
  AlertTriangle,
  Cpu,
  Calendar,
  Save
} from './GoogleIcon';
import ModalitySelector from './workout/ModalitySelector';
import GoogleIcon from './GoogleIcon';
import { SchemaTelemetryFields, StrengthBlocksEditor } from './workout/SchemaTelemetryFields';
import MultisportBuilder from './workout/MultisportBuilder';
import WorkoutGuideButton from './workout/WorkoutGuideButton';

const WorkoutTelemetryCharts = lazy(() => import('./workout/WorkoutTelemetryCharts'));
import {
  getModalitySchema,
  getModalityLabel,
  getCategoryLabel,
  getSchemaGroupLabel,
  getBorderIndicatorColor,
  createDefaultStrengthBlock,
  createDefaultTriathlonSegments,
  parseJsonSafe,
  computeMultisportSummary
} from '../schemas/modalitySchema';
import { useI18n } from '../i18n/I18nContext';

const getFeedbackFaces = (L) => [
  {
    value: 1,
    label: L('Ruim', 'Poor', 'Malo'),
    shortLabel: L('Ruim', 'Poor', 'Malo'),
    icon: 'sentiment_very_dissatisfied',
    idleCls: 'bg-rose-50/45 dark:bg-rose-950/30 border-rose-200/70 dark:border-rose-800/50 text-rose-400 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-300 hover:border-rose-300 dark:hover:border-rose-700',
    activeCls: 'bg-rose-100 dark:bg-rose-950/70 border-rose-400 dark:border-rose-500 text-rose-600 dark:text-rose-300 ring-2 ring-rose-300/70 dark:ring-rose-500/40',
    badgeCls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
  },
  {
    value: 2,
    label: L('Mais ou menos', 'Fair', 'Regular'),
    shortLabel: L('Médio', 'Fair', 'Reg.'),
    icon: 'sentiment_dissatisfied',
    idleCls: 'bg-orange-50/45 dark:bg-orange-950/30 border-orange-200/70 dark:border-orange-800/50 text-orange-400 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/50 hover:text-orange-600 dark:hover:text-orange-300 hover:border-orange-300 dark:hover:border-orange-700',
    activeCls: 'bg-orange-100 dark:bg-orange-950/70 border-orange-400 dark:border-orange-500 text-orange-600 dark:text-orange-300 ring-2 ring-orange-300/70 dark:ring-orange-500/40',
    badgeCls: 'bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/60'
  },
  {
    value: 3,
    label: 'Ok',
    shortLabel: 'Ok',
    icon: 'sentiment_neutral',
    idleCls: 'bg-amber-50/45 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-800/50 text-amber-500 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:text-amber-600 dark:hover:text-amber-300 hover:border-amber-300 dark:hover:border-amber-700',
    activeCls: 'bg-amber-100 dark:bg-amber-950/70 border-amber-400 dark:border-amber-500 text-amber-600 dark:text-amber-300 ring-2 ring-amber-300/70 dark:ring-amber-500/40',
    badgeCls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
  },
  {
    value: 4,
    label: L('Bom', 'Good', 'Bueno'),
    shortLabel: L('Bom', 'Good', 'Bien'),
    icon: 'sentiment_satisfied',
    idleCls: 'bg-emerald-50/45 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-800/50 text-emerald-500 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 dark:hover:text-emerald-300 hover:border-emerald-300 dark:hover:border-emerald-700',
    activeCls: 'bg-emerald-100 dark:bg-emerald-950/70 border-emerald-400 dark:border-emerald-500 text-emerald-600 dark:text-emerald-300 ring-2 ring-emerald-300/70 dark:ring-emerald-500/40',
    badgeCls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
  },
  {
    value: 5,
    label: L('Muito bom', 'Great', 'Muy bueno'),
    shortLabel: L('Ótimo', 'Great', 'Genial'),
    icon: 'sentiment_very_satisfied',
    idleCls: 'bg-teal-50/50 dark:bg-teal-950/30 border-teal-200/70 dark:border-teal-800/50 text-teal-600 dark:text-teal-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-300 hover:border-emerald-300 dark:hover:border-emerald-700',
    activeCls: 'bg-emerald-100 dark:bg-emerald-950/70 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-400/70 dark:ring-emerald-500/40',
    badgeCls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
  }
];

export default function WorkoutEditModal({ workout, athleteId, athleteName, onClose, onSave }) {
  const { L, lang } = useI18n();
  const feedbackFaces = useMemo(() => getFeedbackFaces(L), [L]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(false);
  const [error, setError] = useState('');

  // Identificação e Programação
  const [id, setId] = useState(workout?.id || null);
  const [title, setTitle] = useState(workout?.title || '');
  const [date, setDate] = useState(workout?.date || '');
  const [dayOfWeek, setDayOfWeek] = useState(workout?.dayOfWeek || '');
  const [activeSport, setActiveSport] = useState(workout?.modality || 'Run');
  const [activeSessionType, setActiveSessionType] = useState(workout?.sessionType || 'INTERVALADO_Z5');
  const [status, setStatus] = useState(workout?.status || 'PLANNED');

  const [plannedValues, setPlannedValues] = useState({
    distanceKm: workout?.plannedDistanceKm != null ? String(workout.plannedDistanceKm) : '',
    durationMinutes: workout?.plannedDurationMinutes != null ? String(workout.plannedDurationMinutes) : '',
    pace: workout?.plannedPace || '',
    heartRateZone: workout?.plannedHeartRateZone || 'ZONA 4',
    heartRateBpm: workout?.plannedHeartRateBpm != null ? String(workout.plannedHeartRateBpm) : '',
    cadence: workout?.plannedCadence != null ? String(workout.plannedCadence) : '',
    tss: workout?.plannedTss != null ? String(workout.plannedTss) : '',
    borgScale: workout?.plannedBorgScale != null ? String(workout.plannedBorgScale) : '7',
    elevationGainM: workout?.plannedElevationGainM != null ? String(workout.plannedElevationGainM) : '',
    avgSpeedKmh: workout?.plannedAvgSpeedKmh != null ? String(workout.plannedAvgSpeedKmh) : '',
    powerWatts: workout?.plannedPowerWatts != null ? String(workout.plannedPowerWatts) : '',
    ftpPercent: workout?.plannedFtpPercent != null ? String(workout.plannedFtpPercent) : '',
    poolLengthMeters: workout?.poolLengthMeters != null ? String(workout.poolLengthMeters) : '25',
    swimStroke: workout?.swimStroke || 'Crawl / Livre'
  });

  const [actualValues, setActualValues] = useState({
    distanceKm: workout?.actualDistanceKm != null ? String(workout.actualDistanceKm) : '',
    durationMinutes: workout?.actualDurationMinutes != null ? String(workout.actualDurationMinutes) : '',
    pace: workout?.actualPace || '',
    heartRateZone: workout?.plannedHeartRateZone || 'ZONA 4',
    heartRateBpm: workout?.actualHeartRateAvg != null ? String(workout.actualHeartRateAvg) : '',
    cadence: workout?.actualCadence != null ? String(workout.actualCadence) : '',
    tss: workout?.actualTss != null ? String(workout.actualTss) : '',
    rpe: workout?.actualRpe != null ? String(workout.actualRpe) : '',
    elevationGainM: workout?.actualElevationGainM != null ? String(workout.actualElevationGainM) : '',
    avgSpeedKmh: workout?.actualAvgSpeedKmh != null ? String(workout.actualAvgSpeedKmh) : '',
    powerWatts: workout?.actualPowerWatts != null ? String(workout.actualPowerWatts) : ''
  });

  const [strengthBlocks, setStrengthBlocks] = useState(() =>
    parseJsonSafe(workout?.strengthBlocksJson, [createDefaultStrengthBlock(1)])
  );
  const [multisportSegments, setMultisportSegments] = useState(() =>
    parseJsonSafe(workout?.multisportSegmentsJson, createDefaultTriathlonSegments())
  );

  // Estrutura de etapas genérica
  const [stage1Title, setStage1Title] = useState(workout?.stage1Title || 'Aquecimento Gradual');
  const [stage1Desc, setStage1Desc] = useState(workout?.stage1Desc || 'Aquecimento leve Z1 com ativação neuromuscular.');
  const [stage2Title, setStage2Title] = useState(workout?.stage2Title || 'Bloco Principal');
  const [stage2Desc, setStage2Desc] = useState(workout?.stage2Desc || 'Série principal no ritmo e intensidade prescritos.');
  const [stage3Title, setStage3Title] = useState(workout?.stage3Title || 'Desaquecimento Regenerativo');
  const [stage3Desc, setStage3Desc] = useState(workout?.stage3Desc || 'Trote solto Z1 para descompressão muscular.');
  const [systemDiagnosis, setSystemDiagnosis] = useState(workout?.systemDiagnosis || '');

  // Subjetivo & Dispositivo
  const [notes, setNotes] = useState(workout?.athleteFeedbackNotes || '');
  const [feedbackRating, setFeedbackRating] = useState(workout?.feedbackRating ?? null);
  const [deviceName, setDeviceName] = useState(workout?.deviceName || 'Garmin Forerunner 955');
  const [syncSource, setSyncSource] = useState(workout?.syncSource || 'Garmin Connect');
  const [fitZones, setFitZones] = useState([]);
  const [sessionZoneSeconds, setSessionZoneSeconds] = useState([
    workout?.z5SecondsActual || 0,
    workout?.z4SecondsActual || 0,
    workout?.z3SecondsActual || 0,
    workout?.z2SecondsActual || 0,
    workout?.z1SecondsActual || 0
  ]);

  const schema = useMemo(() => getModalitySchema(activeSport), [activeSport]);

  // Carrega dados completos do banco via GET /api/workouts/{id}
  useEffect(() => {
    if (!workout?.id) return;

    let isMounted = true;
    const fetchFullWorkout = async () => {
      setFetching(true);
      try {
        const response = await fetch(`/api/workouts/${workout.id}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include'
        });

        if (response.ok && isMounted) {
          const data = await response.json();
          setId(data.id);
          setTitle(data.title || '');
          setDate(data.date || '');
          setDayOfWeek(data.dayOfWeek || '');
          setActiveSport(data.modality || 'Run');
          setActiveSessionType(data.sessionType || 'INTERVALADO_Z5');
          setStatus(data.status || 'PLANNED');

          setPlannedValues({
            distanceKm: data.plannedDistanceKm != null ? String(data.plannedDistanceKm) : '',
            durationMinutes: data.plannedDurationMinutes != null ? String(data.plannedDurationMinutes) : '',
            pace: data.plannedPace || '',
            heartRateZone: data.plannedHeartRateZone || 'ZONA 4',
            heartRateBpm: data.plannedHeartRateBpm != null ? String(data.plannedHeartRateBpm) : '',
            cadence: data.plannedCadence != null ? String(data.plannedCadence) : '',
            tss: data.plannedTss != null ? String(data.plannedTss) : '',
            borgScale: data.plannedBorgScale != null ? String(data.plannedBorgScale) : '7',
            elevationGainM: data.plannedElevationGainM != null ? String(data.plannedElevationGainM) : '',
            avgSpeedKmh: data.plannedAvgSpeedKmh != null ? String(data.plannedAvgSpeedKmh) : '',
            powerWatts: data.plannedPowerWatts != null ? String(data.plannedPowerWatts) : '',
            ftpPercent: data.plannedFtpPercent != null ? String(data.plannedFtpPercent) : '',
            poolLengthMeters: data.poolLengthMeters != null ? String(data.poolLengthMeters) : '25',
            swimStroke: data.swimStroke || 'Crawl / Livre'
          });

          setActualValues({
            distanceKm: data.actualDistanceKm != null ? String(data.actualDistanceKm) : '',
            durationMinutes: data.actualDurationMinutes != null ? String(data.actualDurationMinutes) : '',
            pace: data.actualPace || '',
            heartRateZone: data.plannedHeartRateZone || 'ZONA 4',
            heartRateBpm: data.actualHeartRateAvg != null ? String(data.actualHeartRateAvg) : '',
            cadence: data.actualCadence != null ? String(data.actualCadence) : '',
            tss: data.actualTss != null ? String(data.actualTss) : '',
            rpe: data.actualRpe != null ? String(data.actualRpe) : '',
            elevationGainM: data.actualElevationGainM != null ? String(data.actualElevationGainM) : '',
            avgSpeedKmh: data.actualAvgSpeedKmh != null ? String(data.actualAvgSpeedKmh) : '',
            powerWatts: data.actualPowerWatts != null ? String(data.actualPowerWatts) : ''
          });

          setStrengthBlocks(parseJsonSafe(data.strengthBlocksJson, [createDefaultStrengthBlock(1)]));
          setMultisportSegments(parseJsonSafe(data.multisportSegmentsJson, createDefaultTriathlonSegments()));

          if (data.stage1Title) setStage1Title(data.stage1Title);
          if (data.stage1Desc) setStage1Desc(data.stage1Desc);
          if (data.stage2Title) setStage2Title(data.stage2Title);
          if (data.stage2Desc) setStage2Desc(data.stage2Desc);
          if (data.stage3Title) setStage3Title(data.stage3Title);
          if (data.stage3Desc) setStage3Desc(data.stage3Desc);
          if (data.systemDiagnosis) setSystemDiagnosis(data.systemDiagnosis);

          if (data.athleteFeedbackNotes) setNotes(data.athleteFeedbackNotes);
          if (data.feedbackRating != null) setFeedbackRating(data.feedbackRating);
          if (data.deviceName) setDeviceName(data.deviceName);
          if (data.syncSource) setSyncSource(data.syncSource);
          setSessionZoneSeconds([
            data.z5SecondsActual || 0,
            data.z4SecondsActual || 0,
            data.z3SecondsActual || 0,
            data.z2SecondsActual || 0,
            data.z1SecondsActual || 0
          ]);
        }
      } catch (err) {
        console.warn('Não foi possível obter detalhes adicionais da API, usando props:', err);
      } finally {
        if (isMounted) setFetching(false);
      }
    };

    fetchFullWorkout();

    return () => {
      isMounted = false;
    };
  }, [workout?.id]);

  const handlePlannedChange = (fieldOrPatch, val) => {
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

  // Salvar alterações no banco (PUT /api/workouts/{id})
  const handleUpdate = async () => {
    if (!id) {
      onSave?.();
      onClose();
      return;
    }

    setLoading(true);
    setError('');

    let finalPlannedDist = plannedValues.distanceKm ? parseFloat(plannedValues.distanceKm) : null;
    let finalPlannedDur = plannedValues.durationMinutes ? parseInt(plannedValues.durationMinutes, 10) : null;
    let finalActualDist = actualValues.distanceKm ? parseFloat(actualValues.distanceKm) : null;
    let finalActualDur = actualValues.durationMinutes ? parseInt(actualValues.durationMinutes, 10) : null;

    if (schema.id === 'MULTISPORT' && multisportSegments.length > 0) {
      const summary = computeMultisportSummary(multisportSegments);
      if (summary.totalPlannedKm > 0) finalPlannedDist = summary.totalPlannedKm;
      if (summary.totalPlannedMins > 0) finalPlannedDur = summary.totalPlannedMins;
      if (summary.totalActualKm > 0) finalActualDist = summary.totalActualKm;
      if (summary.totalActualMins > 0) finalActualDur = summary.totalActualMins;
    }

    if (schema.id === 'GYM_STRENGTH') {
      finalPlannedDist = null;
      finalActualDist = null;
    }

    const payload = {
      id: id,
      title: title.trim(),
      date: date || null,
      dayOfWeek: dayOfWeek || null,
      modality: activeSport,
      sessionType: activeSessionType,
      status: status,
      borderIndicatorColor: getBorderIndicatorColor(activeSport),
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
      stage1Title: stage1Title || null,
      stage1Desc: stage1Desc || null,
      stage2Title: stage2Title || null,
      stage2Desc: stage2Desc || null,
      stage3Title: stage3Title || null,
      stage3Desc: stage3Desc || null,
      athleteFeedbackNotes: notes || null,
      feedbackRating: feedbackRating ?? null,
      actualDistanceKm: finalActualDist,
      actualDurationMinutes: finalActualDur,
      actualPace: schema.showPace ? (actualValues.pace || null) : null,
      actualHeartRateAvg: actualValues.heartRateBpm ? parseInt(actualValues.heartRateBpm, 10) : null,
      actualCadence: actualValues.cadence ? parseInt(actualValues.cadence, 10) : null,
      actualTss: actualValues.tss ? parseInt(actualValues.tss, 10) : null,
      actualRpe: actualValues.rpe ? parseInt(actualValues.rpe, 10) : null,
      actualElevationGainM: actualValues.elevationGainM ? parseFloat(actualValues.elevationGainM) : null,
      actualAvgSpeedKmh: actualValues.avgSpeedKmh ? parseFloat(actualValues.avgSpeedKmh) : null,
      actualPowerWatts: actualValues.powerWatts ? parseInt(actualValues.powerWatts, 10) : null,
      deviceName: deviceName || null,
      syncSource: syncSource || null
    };

    try {
      const response = await fetch(`/api/workouts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(L(`Erro do servidor (${response.status}) ao salvar treino.`, `Server error (${response.status}) saving workout.`, `Error del servidor (${response.status}) al guardar.`));
      }

      setSaveSuccess(true);
      setTimeout(() => {
        onSave?.();
        onClose();
      }, 500);
    } catch (err) {
      console.error('Erro ao atualizar treino:', err);
      setError(err.message || L('Falha ao atualizar o treino no banco.', 'Failed to update workout in database.', 'Error al actualizar el entrenamiento.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!id) {
      onClose();
      return;
    }

    if (!window.confirm(L(`Deseja realmente excluir o treino "${title}" do banco de dados?`, `Are you sure you want to permanently delete "${title}"?`, `¿Seguro que deseas eliminar permanentemente "${title}"?`))) {
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/workouts/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (!response.ok && response.status !== 204) {
        throw new Error(L(`Erro (${response.status}) ao excluir treino.`, `Error (${response.status}) deleting workout.`, `Error (${response.status}) al eliminar.`));
      }

      setDeleteSuccess(true);
      setTimeout(() => {
        onSave?.();
        onClose();
      }, 450);
    } catch (err) {
      console.error('Erro ao excluir treino:', err);
      setError(err.message || L('Falha ao excluir treino.', 'Failed to delete workout.', 'Error al eliminar entrenamiento.'));
    } finally {
      setLoading(false);
    }
  };

  const sessionTypesList = [
    { id: 'INTERVALADO_Z5', label: L('INTERVALADO / TIROS Z5', 'Z5 INTERVALS', 'SERIES Z5') },
    { id: 'FARTLEK', label: L('FARTLEK AERÓBIO', 'AEROBIC FARTLEK', 'FARTLEK AERÓBICO') },
    { id: 'LONGO', label: L('LONGO / ENDURANCE', 'LONG / ENDURANCE', 'LARGO / FONDO') },
    { id: 'TEMPO_RUN', label: L('TEMPO RUN / LIMIAR Z4', 'TEMPO / Z4 THRESHOLD', 'TEMPO / UMBRAL Z4') },
    { id: 'REGENERATIVO', label: L('REGENERATIVO ATIVO Z1', 'ACTIVE RECOVERY Z1', 'REGENERATIVO ACTIVO Z1') },
    { id: 'CORE', label: L('FORÇA & CORE', 'STRENGTH & CORE', 'FUERZA Y CORE') }
  ];
  const modalityLabel = getModalityLabel(schema.modality, lang);
  const categoryLabel = getCategoryLabel(schema.categoryMeta, lang);
  const groupLabel = getSchemaGroupLabel(schema.id, lang);

  return (
    <div className="fixed inset-0 z-[60] overflow-hidden bg-slate-900/80 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6 animate-fade-in">
      <div className="bg-[#F4F6F9] dark:bg-[#0B1120] border border-slate-300 dark:border-slate-800 w-full max-w-[1400px] rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden flex flex-col mt-auto md:my-auto max-h-[92dvh] md:max-h-[95dvh] efra-bottom-sheet pb-[env(safe-area-inset-bottom)] md:pb-0">
        {/* Mobile Sheet Drag Handle */}
        <div className="md:hidden bg-[#111827] pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-600" />
        </div>
        {/* Modal Top Bar */}
        <div className="bg-[#111827] text-white px-4 sm:px-6 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-[#1F2937] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#F97316]/20 border border-[#F97316] flex items-center justify-center font-bold font-['Outfit'] text-[#F97316]">
              <GoogleIcon name={schema.modality.icon} className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={L('Título do Treino', 'Workout Title', 'Título del Entrenamiento')}
                  className="w-full sm:w-auto sm:min-w-[240px] text-base sm:text-xl font-bold font-['Outfit'] text-white bg-slate-800/80 hover:bg-slate-800 focus:bg-[#1F2937] border border-slate-700 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-2 focus:ring-[#F97316] transition"
                />
                <span className="text-slate-400 text-xs font-['IBM_Plex_Mono']">
                  • {dayOfWeek || L('Sessão', 'Session', 'Sesión')} {date ? `(${date})` : ''}
                </span>
                <select
                  value={status}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setStatus(nextStatus);
                    if (
                      nextStatus === 'COMPLETED' &&
                      !actualValues.distanceKm &&
                      !actualValues.durationMinutes &&
                      !actualValues.pace &&
                      !actualValues.heartRateBpm
                    ) {
                      setActualValues({
                        distanceKm: plannedValues.distanceKm || '',
                        durationMinutes: plannedValues.durationMinutes || '',
                        pace: plannedValues.pace || '',
                        heartRateZone: plannedValues.heartRateZone || 'ZONA 4',
                        heartRateBpm: plannedValues.heartRateBpm || '',
                        cadence: plannedValues.cadence || '',
                        tss: plannedValues.tss || '',
                        rpe: plannedValues.borgScale || '',
                        elevationGainM: plannedValues.elevationGainM || '',
                        avgSpeedKmh: plannedValues.avgSpeedKmh || '',
                        powerWatts: plannedValues.powerWatts || ''
                      });
                    }
                  }}
                  className={`text-xs font-['IBM_Plex_Mono'] font-bold px-2.5 py-1 rounded-md border focus:outline-none ${
                    status === 'COMPLETED'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : status === 'PARTIAL'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-slate-700 text-slate-200 border-slate-600'
                  }`}
                >
                  <option value="PLANNED">{L('PLANEJADO', 'PLANNED', 'PLANIFICADO')}</option>
                  <option value="COMPLETED">{L('REALIZADO', 'COMPLETED', 'COMPLETADO')}</option>
                  <option value="PARTIAL">{L('PARCIAL / INTERROMPIDO', 'PARTIAL / STOPPED', 'PARCIAL / INTERRUMPIDO')}</option>
                  <option value="MISSED">{L('NÃO REALIZADO', 'MISSED', 'NO REALIZADO')}</option>
                </select>
                <span className="bg-[#F97316] text-white text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded uppercase">
                  {groupLabel}
                </span>
                {fetching && (
                  <span className="text-[10px] text-slate-400 font-['IBM_Plex_Mono'] animate-pulse">
                    ⟳ {L('Sincronizando dados...', 'Syncing data...', 'Sincronizando datos...')}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-['IBM_Plex_Mono'] mt-1">
                {L('Atleta', 'Athlete', 'Atleta')}: <strong className="text-white">{athleteName || workout?.athleteName || L('Atleta Autenticado', 'Authenticated Athlete', 'Atleta Autenticado')}</strong> | {L('Modalidade', 'Sport', 'Modalidad')}: {modalityLabel} (#{id || 'N/A'})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-end flex-wrap">
            <button
              onClick={handleDelete}
              disabled={loading}
              className="px-3.5 py-2 text-xs font-semibold text-rose-300 hover:text-white bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
              title={L('Excluir treino', 'Delete workout', 'Eliminar entrenamiento')}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {L('Excluir', 'Delete', 'Eliminar')}
            </button>
            <button
              onClick={handleUpdate}
              disabled={loading || saveSuccess}
              className="bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] text-xs py-2 px-4 rounded-lg transition flex items-center gap-1.5 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <span className="animate-spin">⟳</span>
                  <span>{L('Salvando...', 'Saving...', 'Guardando...')}</span>
                </>
              ) : saveSuccess ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>✓ {L('Salvo!', 'Saved!', '¡Guardado!')}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{L('Salvar Alterações', 'Save Changes', 'Guardar Cambios')}</span>
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg transition ml-1 cursor-pointer"
              title={L('Fechar', 'Close', 'Cerrar')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-5 sm:space-y-6">
          {error && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{L('Treino atualizado com sucesso no PostgreSQL!', 'Workout updated successfully!', '¡Entrenamiento actualizado con éxito!')}</span>
            </div>
          )}

          {deleteSuccess && (
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-semibold flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{L('Treino excluído com sucesso do banco de dados.', 'Workout permanently deleted.', 'Entrenamiento eliminado con éxito.')}</span>
            </div>
          )}

          {/* 1. Seleção de Modalidade & Data */}
          <div className="kinetic-card p-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-3 rounded-xl shadow-xs">
            <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between flex-wrap gap-2">
              <span>{L('1. SELEÇÃO DE MODALIDADE', '1. SPORT SELECTION', '1. SELECCIÓN DE MODALIDAD')} ({categoryLabel.toUpperCase()}) & {L('DATA', 'DATE', 'FECHA')}</span>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Calendar className="w-3.5 h-3.5 text-[#F97316]" />
                <span className="text-xs font-bold font-['IBM_Plex_Mono'] text-slate-700 dark:text-slate-200">{L('Data', 'Date', 'Fecha')}:</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="px-2.5 py-1 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-md text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#F97316]"
                />
              </div>
            </div>

            <ModalitySelector value={activeSport} onChange={setActiveSport} />

            {/* Session Type Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-400 dark:text-slate-500 font-['IBM_Plex_Mono'] text-[11px] font-bold">{L('TIPO DE SESSÃO:', 'SESSION TYPE:', 'TIPO DE SESIÓN:')}</span>
              {sessionTypesList.map((type) => (
                <button
                  type="button"
                  key={type.id}
                  onClick={() => setActiveSessionType(type.id)}
                  className={`px-3 py-1.5 rounded-full font-['IBM_Plex_Mono'] text-[11px] font-bold transition cursor-pointer ${
                    activeSessionType === type.id
                      ? 'bg-[#111827] dark:bg-[#F97316] text-[#F97316] dark:text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          {/* Multisport Container OR Schema-Driven Side-by-Side Panels */}
          {schema.id === 'MULTISPORT' && (
            <MultisportBuilder
              segments={multisportSegments}
              onChange={setMultisportSegments}
              showActual={true}
            />
          )}

          {/* 2. Side-by-Side Comparative Panels (Planejado x Executado) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Panel A (Left): Prescrição / Alvo */}
            <div className="kinetic-card p-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 dark:text-slate-200">
                  <Cpu className="w-4 h-4 text-[#F97316]" />
                  {L('PRESCRIÇÃO', 'PRESCRIPTION', 'PRESCRIPCIÓN')} ({groupLabel.toUpperCase()})
                </div>
                <div className="flex items-center gap-2">
                  <WorkoutGuideButton
                    workoutId={id}
                    workoutDate={date}
                    workoutStatus={status}
                    targetGoalId={workout?.targetGoalId}
                    athleteId={athleteId || workout?.athleteId}
                    title={title}
                    schema={schema}
                    sessionType={activeSessionType}
                    plannedValues={plannedValues}
                    actualValues={actualValues}
                    stage1Title={stage1Title}
                    stage1Desc={stage1Desc}
                    stage2Title={stage2Title}
                    stage2Desc={stage2Desc}
                    stage3Title={stage3Title}
                    stage3Desc={stage3Desc}
                    strengthBlocks={strengthBlocks}
                    systemDiagnosis={systemDiagnosis}
                  />
                  <span className="hidden sm:inline-block bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded">
                    TARGET LOAD
                  </span>
                </div>
              </div>

              <SchemaTelemetryFields
                mode="planned"
                schema={schema}
                values={plannedValues}
                onChange={handlePlannedChange}
              />

              {/* Borg Scale Gauge */}
              {schema.id !== 'GYM_STRENGTH' && (
                <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="flex justify-between items-center text-xs font-['IBM_Plex_Mono'] mb-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">{L('PSE ALVO (ESCALA DE BORG 1-10):', 'TARGET RPE (BORG SCALE 1-10):', 'RPE OBJETIVO (ESCALA BORG 1-10):')}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={plannedValues.borgScale}
                        onChange={(e) => handlePlannedChange('borgScale', e.target.value)}
                        className="w-12 text-center font-bold text-[#111827] dark:text-white bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded py-0.5 text-xs"
                      />
                      <span className="font-bold text-[#111827] dark:text-white">/ 10</span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-[#F97316] transition-all duration-300"
                      style={{ width: `${Math.min(100, (parseInt(plannedValues.borgScale, 10) || 7) * 10)}%` }}
                    ></div>
                  </div>
                </div>
              )}

              {/* Session Stages (when not GYM_STRENGTH) */}
              {schema.id !== 'GYM_STRENGTH' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    {L('ESTRUTURA DETALHADA DA SESSÃO', 'DETAILED SESSION STRUCTURE', 'ESTRUCTURA DETALLADA DE LA SESIÓN')}
                  </div>

                  <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                    <input
                      type="text"
                      value={stage1Title}
                      onChange={(e) => setStage1Title(e.target.value)}
                      className="w-full font-bold text-slate-800 dark:text-white font-['Outfit'] bg-white dark:bg-[#0B1120] px-2 py-1 rounded border border-slate-300 dark:border-slate-700"
                    />
                    <textarea
                      rows="2"
                      value={stage1Desc}
                      onChange={(e) => setStage1Desc(e.target.value)}
                      className="w-full text-slate-600 dark:text-slate-300 leading-relaxed font-['Inter'] bg-white dark:bg-[#0B1120] p-2 rounded border border-slate-300 dark:border-slate-700"
                    />
                  </div>

                  <div className="bg-orange-50/50 dark:bg-orange-950/30 p-3 rounded-lg border border-[#F97316]/40 text-xs space-y-1">
                    <input
                      type="text"
                      value={stage2Title}
                      onChange={(e) => setStage2Title(e.target.value)}
                      className="w-full font-bold text-orange-900 dark:text-orange-300 font-['Outfit'] bg-white dark:bg-[#0B1120] px-2 py-1 rounded border border-orange-300 dark:border-orange-700/70"
                    />
                    <textarea
                      rows="2"
                      value={stage2Desc}
                      onChange={(e) => setStage2Desc(e.target.value)}
                      className="w-full text-slate-700 dark:text-slate-200 leading-relaxed font-['Inter'] bg-white dark:bg-[#0B1120] p-2 rounded border border-orange-300 dark:border-orange-700/70"
                    />
                  </div>

                  <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                    <input
                      type="text"
                      value={stage3Title}
                      onChange={(e) => setStage3Title(e.target.value)}
                      className="w-full font-bold text-slate-800 dark:text-white font-['Outfit'] bg-white dark:bg-[#0B1120] px-2 py-1 rounded border border-slate-300 dark:border-slate-700"
                    />
                    <textarea
                      rows="2"
                      value={stage3Desc}
                      onChange={(e) => setStage3Desc(e.target.value)}
                      className="w-full text-slate-600 dark:text-slate-300 leading-relaxed font-['Inter'] bg-white dark:bg-[#0B1120] p-2 rounded border border-slate-300 dark:border-slate-700"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Panel B (Right): Telemetria Real Executada */}
            <div className="kinetic-card p-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 dark:text-slate-200">
                  <Activity className="w-4 h-4 text-[#06B6D4]" />
                  {L('TELEMETRIA REAL: Executado / Sensores', 'ACTUAL TELEMETRY: Executed / Sensors', 'TELEMETRÍA REAL: Ejecutado / Sensores')}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setStatus('COMPLETED');
                      setActualValues({
                        distanceKm: plannedValues.distanceKm || '',
                        durationMinutes: plannedValues.durationMinutes || '',
                        pace: plannedValues.pace || '',
                        heartRateZone: plannedValues.heartRateZone || 'ZONA 4',
                        heartRateBpm: plannedValues.heartRateBpm || '',
                        cadence: plannedValues.cadence || '',
                        tss: plannedValues.tss || '',
                        rpe: plannedValues.borgScale || '',
                        elevationGainM: plannedValues.elevationGainM || '',
                        avgSpeedKmh: plannedValues.avgSpeedKmh || '',
                        powerWatts: plannedValues.powerWatts || ''
                      });
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-1 rounded-lg transition flex items-center gap-1 shadow-2xs cursor-pointer"
                    title={L('Marcar como Realizado copiando todas as metas do Planejado', 'Mark as Completed copying all Planned targets', 'Marcar como Completado copiando objetivos planificados')}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    {L('Realizei (= Planejado)', 'Completed (= Planned)', 'Completado (= Plan)')}
                  </button>
                  <span className="bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 text-[10px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded">
                    {syncSource}
                  </span>
                </div>
              </div>

              <SchemaTelemetryFields
                mode="actual"
                schema={schema}
                values={actualValues}
                onChange={handleActualChange}
              />

              {/* RPE Gauge */}
              <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center text-xs font-['IBM_Plex_Mono'] mb-1.5">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{L('RPE INFORMADO PELO ATLETA:', 'ATHLETE REPORTED RPE:', 'RPE REPORTADO POR EL ATLETA:')}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={actualValues.rpe}
                      onChange={(e) => handleActualChange('rpe', e.target.value)}
                      placeholder="8"
                      className="w-12 text-center font-bold text-rose-600 dark:text-rose-400 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded py-0.5 text-xs"
                    />
                    <span className="font-bold text-rose-600 dark:text-rose-400">/ 10</span>
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex">
                  <div
                    className="h-full bg-rose-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, (parseInt(actualValues.rpe, 10) || 8) * 10)}%` }}
                  ></div>
                </div>
              </div>

              {/* Subjective Report + 5-Level Feedback Faces */}
              <div className="space-y-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 font-sans">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold tracking-tight">{L('Como foi o treino?', 'How did it feel?', '¿Cómo te sentiste?')}</span>
                  {(() => {
                    const selectedFace = feedbackFaces.find((f) => f.value === feedbackRating);
                    return selectedFace ? (
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border tabular-nums ${selectedFace.badgeCls}`}>
                        {selectedFace.value}/5 • {selectedFace.label}
                      </span>
                    ) : null;
                  })()}
                </div>

                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {feedbackFaces.map((face) => {
                    const isSelected = feedbackRating === face.value;
                    return (
                      <button
                        key={face.value}
                        type="button"
                        onClick={() => setFeedbackRating(face.value)}
                        title={face.label}
                        className={`py-2 px-1 rounded-xl border flex flex-col items-center justify-center gap-1 transition cursor-pointer hover:scale-[1.03] active:scale-95 ${
                          isSelected
                            ? `${face.activeCls} shadow-xs`
                            : face.idleCls
                        }`}
                      >
                        <GoogleIcon name={face.icon} filled={isSelected} className="w-7 h-7 text-[26px]!" />
                        <span className={`text-[10px] sm:text-[11px] leading-none text-center truncate max-w-full ${isSelected ? 'font-semibold' : 'font-medium opacity-90'}`}>
                          <span className="sm:hidden">{face.shortLabel}</span>
                          <span className="hidden sm:inline">{face.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400 pt-1">
                  <span className="font-bold uppercase">{L('RELATO SUBJETIVO & FEEDBACK DO ATLETA', 'ATHLETE SUBJECTIVE REPORT & NOTES', 'RELATO SUBJETIVO Y FEEDBACK DEL ATLETA')}</span>
                </div>

                <textarea
                  rows="3"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={L('Relato de sensações, dor, esforço percebido, suplementação ou intercorrências durante a sessão...', 'How you felt, soreness, perceived effort, nutrition or notes from the session...', 'Sensaciones, dolor, esfuerzo percibido, hidratación o notas de la sesión...')}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 leading-relaxed font-['Inter'] focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                />
              </div>

              <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400 pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                <span>{L('Dispositivo', 'Device', 'Dispositivo')}: <strong className="dark:text-slate-200">{deviceName}</strong></span>
                <span className="text-[#06B6D4] font-semibold">{L('Sincronizado via Telemetria EFRA', 'Synced via EFRA Telemetry', 'Sincronizado vía Telemetría EFRA')}</span>
              </div>
            </div>
          </div>

          {/* Strength Blocks Editor (GYM_STRENGTH) */}
          {schema.id === 'GYM_STRENGTH' && (
            <StrengthBlocksEditor blocks={strengthBlocks} onChange={setStrengthBlocks} />
          )}

          {/* 2.5 Mapa GPS (OpenFreeMap) & Gráficos Interativos ECharts (Garmin FIT) */}
          {id && (
            <Suspense fallback={<div className="h-24 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 animate-pulse" />}>
              <WorkoutTelemetryCharts
                workoutId={id}
                modality={activeSport}
                syncSource={syncSource}
                onZonesLoaded={(zones) => setFitZones(zones)}
              />
            </Suspense>
          )}

          {/* 3. Biofeedback: Distribuição por Zonas Cardíacas (Oculto para Academia se não aplicável) */}
          {schema.id !== 'GYM_STRENGTH' && (() => {
            const hasFitZones = Array.isArray(fitZones) && fitZones.some((z) => (z.seconds || 0) > 0);
            const totalSessionSec = sessionZoneSeconds.reduce((a, b) => a + (b || 0), 0);
            const fallbackZones = [
              { zone: 'Z1', label: L('Z1 - Recuperação Ativa', 'Z1 - Active Recovery', 'Z1 - Recuperación Activa'), seconds: sessionZoneSeconds[4] || 0 },
              { zone: 'Z2', label: L('Z2 - Base Aeróbia', 'Z2 - Aerobic Base', 'Z2 - Base Aeróbica'), seconds: sessionZoneSeconds[3] || 0 },
              { zone: 'Z3', label: L('Z3 - Ritmo Tempo', 'Z3 - Tempo Pace', 'Z3 - Ritmo Tempo'), seconds: sessionZoneSeconds[2] || 0 },
              { zone: 'Z4', label: L('Z4 - Limiar de Lactato', 'Z4 - Lactate Threshold', 'Z4 - Umbral de Lactato'), seconds: sessionZoneSeconds[1] || 0 },
              { zone: 'Z5', label: L('Z5 - VO2 Máximo', 'Z5 - VO2 Max', 'Z5 - VO2 Máximo'), seconds: sessionZoneSeconds[0] || 0 }
            ];
            const rawList = hasFitZones ? fitZones : fallbackZones;
            const orderedList = [...rawList].sort((a, b) => {
              const order = { Z5: 0, Z4: 1, Z3: 2, Z2: 3, Z1: 4 };
              return (order[a.zone] ?? 9) - (order[b.zone] ?? 9);
            });
            const totalZSec = Math.max(1, orderedList.reduce((acc, z) => acc + (z.seconds || 0), 0));
            const hasAnyZoneData = hasFitZones || totalSessionSec > 0;
            const zoneStyles = {
              Z5: { text: 'text-rose-600', bar: 'bg-rose-500' },
              Z4: { text: 'text-amber-600', bar: 'bg-amber-500' },
              Z3: { text: 'text-blue-600', bar: 'bg-blue-500' },
              Z2: { text: 'text-emerald-600', bar: 'bg-emerald-500' },
              Z1: { text: 'text-slate-500', bar: 'bg-slate-400' }
            };
            const fmtZoneTime = (sec) => {
              const m = Math.floor((sec || 0) / 60);
              const s = Math.round((sec || 0) % 60);
              return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
            };

            return (
              <div className="kinetic-card p-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div>
                    <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase">{L('BIOFEEDBACK & FISIOLOGIA', 'BIOFEEDBACK & PHYSIOLOGY', 'BIOFEEDBACK Y FISIOLOGÍA')}</span>
                    <h3 className="text-base font-bold font-['Outfit'] text-[#111827] dark:text-white">
                      {L('Distribuição por Zonas Cardíacas (Z1 a Z5)', 'Heart Rate Zone Distribution (Z1–Z5)', 'Distribución por Zonas Cardíacas (Z1–Z5)')}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-['IBM_Plex_Mono']">
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <span className="w-3 h-2 rounded bg-emerald-500"></span>
                      {hasAnyZoneData ? L('Tempo Executado Real (FIT / FC)', 'Actual Executed Time (FIT / HR)', 'Tiempo Ejecutado Real (FIT / FC)') : L('Aguardando leitura de FC', 'Awaiting HR data', 'Esperando datos de FC')}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 font-['IBM_Plex_Mono'] text-xs">
                  {orderedList.map((z) => {
                    const st = zoneStyles[z.zone] || zoneStyles.Z1;
                    const pct = hasAnyZoneData ? Math.round(((z.seconds || 0) * 100) / totalZSec) : 0;
                    return (
                      <div key={z.zone}>
                        <div className="flex justify-between mb-1 gap-2">
                          <span className={`font-bold ${st.text}`}>{z.label}</span>
                          <span className="text-slate-600 dark:text-slate-300 shrink-0">
                            <strong>{fmtZoneTime(z.seconds)}</strong> ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                          <div className={`${st.bar} h-full rounded-full transition-all duration-300`} style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 4. Bottom Actions Bar */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <button
              type="button"
              onClick={handleDelete}
              disabled={loading}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 transition flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer py-1.5"
            >
              <Trash2 className="w-4 h-4" />
              {L('Excluir este treino permanentemente', 'Delete this workout permanently', 'Eliminar este entrenamiento permanentemente')}
            </button>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer text-center"
              >
                {L('Descartar', 'Discard', 'Descartar')}
              </button>

              <button
                type="button"
                onClick={handleUpdate}
                disabled={loading || saveSuccess}
                className="bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-2.5 px-5 sm:px-6 rounded-xl transition flex items-center justify-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="animate-spin mr-1">⟳</span>
                    <span>{L('Salvando...', 'Saving...', 'Guardando...')}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>{L('Salvar Alterações no Banco', 'Save Changes', 'Guardar Cambios')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
