import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bone,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  HeartPulse,
  Moon,
  Pill,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  Trophy
} from './GoogleIcon';
import GoogleIcon from './GoogleIcon';

const WIZARD_STEPS = [
  { id: 1, short: 'Experiência', title: 'Passo 1 de 5: Experiência Esportiva', icon: 'person' },
  { id: 2, short: 'Objetivos', title: 'Passo 2 de 5: Objetivos e Metas', icon: 'target' },
  { id: 3, short: 'Histórico', title: 'Passo 3 de 5: Histórico e Volume Atual', icon: 'monitoring' },
  { id: 4, short: 'Rotina', title: 'Passo 4 de 5: Rotina e Equipamentos', icon: 'calendar_month' },
  { id: 5, short: 'Saúde PAR-Q', title: 'Passo 5 de 5: Saúde, Lesões e Segurança', icon: 'stethoscope' }
];

const EXPERIENCE_LEVELS = [
  {
    id: 'Iniciante',
    title: 'Iniciante',
    desc: 'Começando agora ou parado há mais de 6 meses.'
  },
  {
    id: 'Intermediário',
    title: 'Intermediário',
    desc: 'Treina regularmente há 6 meses a 2 anos.'
  },
  {
    id: 'Avançado',
    title: 'Avançado',
    desc: 'Treina há mais de 2 anos com foco em performance.'
  }
];

const PRIMARY_GOALS = [
  { id: 'Saúde e Bem-estar', label: 'Saúde & Bem-estar', icon: 'favorite' },
  { id: 'Emagrecimento', label: 'Emagrecimento', icon: 'local_fire_department' },
  { id: 'Ganho de Resistência', label: 'Ganho de Resistência', icon: 'route' },
  { id: 'Melhora de Velocidade / Pace', label: 'Velocidade / Pace', icon: 'speed' },
  { id: 'Preparação para Prova Específica', label: 'Prova Específica', icon: 'emoji_events' }
];

const MODALITIES_MULTI = [
  'Corrida',
  'Ciclismo',
  'Natação',
  'Musculação',
  'Triathlon',
  'Funcional / Core',
  'Yoga / Pilates',
  'Crossfit'
];

const RUN_TERRAINS = ['Rua / Asfalto', 'Esteira', 'Trilha / Trail', 'Pista de Atletismo'];

const GPS_DEVICES = ['Garmin', 'Apple Watch', 'Polar / Coros', 'Strava no Celular', 'Sem relógio GPS'];

const DEFAULT_WEEKLY_SCHEDULE = [
  { day: 'SEG', label: 'Segunda', available: true, minutes: 45 },
  { day: 'TER', label: 'Terça', available: false, minutes: 45 },
  { day: 'QUA', label: 'Quarta', available: true, minutes: 45 },
  { day: 'QUI', label: 'Quinta', available: false, minutes: 45 },
  { day: 'SEX', label: 'Sexta', available: true, minutes: 45 },
  { day: 'SAB', label: 'Sábado', available: false, minutes: 60 },
  { day: 'DOM', label: 'Domingo', available: true, minutes: 90 }
];

const CARDIAC_TAGS = [
  'Problema Cardíaco',
  'Hipertensão',
  'Diabetes',
  'Asma / Broncoespasmo',
  'Arritmia',
  'Colesterol Alto'
];

const SYMPTOM_TAGS = [
  'Dor no peito',
  'Tontura / Vertigem',
  'Falta de ar desproporcional',
  'Desmaio / Síncope'
];

const INJURY_TYPES = [
  'Joelho / Condromalácia',
  'Canelite (Periostite)',
  'Fascite plantar',
  'Lombar / Coluna',
  'Tendinite / Aquiles',
  'Estiramento muscular',
  'Ombro / Manguito'
];

const parseTags = (raw) => {
  if (!raw) return [];
  return String(raw).split(',').map(s => s.trim()).filter(Boolean);
};

const joinTags = (arr) => arr.join(', ');

const createEmptyInjury = () => ({
  id: `inj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  type: 'Joelho / Condromalácia',
  region: '',
  side: 'Esquerdo',
  recoveryStatus: 'Em Reabilitação',
  notes: ''
});

function YesNoToggle({ value, onChange, dangerOnYes = false }) {
  return (
    <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 font-['IBM_Plex_Mono'] text-xs font-bold shrink-0">
      <button
        type="button"
        onClick={() => onChange(true)}
        className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
          value === true
            ? (dangerOnYes ? 'bg-rose-600 text-white shadow-xs' : 'bg-[#111827] text-[#F97316] shadow-xs')
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        SIM
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
          value === false
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        NÃO
      </button>
    </div>
  );
}

export default function AnamnesisView({ athleteId = 1, athleteData = null, embedded = false, onSaved }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [showAllInOnePage, setShowAllInOnePage] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    // Bloco 1: Dados Básicos e Biometria
    age: athleteData?.athlete?.age || 35,
    biologicalSex: athleteData?.athlete?.gender || 'Masculino',
    weightKg: athleteData?.athlete?.weight || 68,
    heightMeters: athleteData?.athlete?.height || 1.80,
    experienceLevel: 'Intermediário',

    // Bloco 2: Objetivos e Metas
    primaryGoalType: 'Melhora de Velocidade / Pace',
    hasTargetEvent: false,
    targetEventName: '',
    targetEventModality: 'Corrida',
    targetEventDistance: '5 km',
    targetEventDate: '',
    targetGoalTimeOrPace: '',
    mainGoalAndTimeline: '',

    // Bloco 3: Histórico de Treino e Volume Atual
    practicedModalities: 'Corrida',
    primaryModality: 'Corrida',
    practiceDuration: '1-2 anos',
    weeklyFrequencyDays: 4,
    weeklyVolumeKm: 25,
    weeklyVolumeHours: 4.5,
    pr5k: '',
    pr10k: '',
    pr21k: '',
    pr42k: '',
    baseFtpWatts: athleteData?.biometrics?.ftpCycling || '',
    baseCssPace: athleteData?.biometrics?.cssSwimPace || '',
    knownRestingHrBpm: athleteData?.biometrics?.restingHeartRate || '',
    knownMaxHrBpm: athleteData?.biometrics?.maxHeartRate || '',

    // Bloco 4: Rotina, Disponibilidade e Equipamentos
    weeklySchedule: DEFAULT_WEEKLY_SCHEDULE,
    runTerrains: 'Rua / Asfalto',
    hasPoolAccess: true,
    hasGymAccess: true,
    hasBikeOrTrainer: true,
    gpsDeviceBrand: 'Garmin',
    avgSleepHours: 7.5,
    sleepQuality: 'Boa',
    dailyStressLevel: 'Moderado',

    // Bloco 5: Saúde, Lesões e Segurança (PAR-Q+)
    hadRecentInjury12m: false,
    recentInjuries: [],
    hasCurrentDiscomfort: false,
    currentPainScoreEva: 0,
    currentDiscomfortDetails: '',
    hadPriorSurgery: false,
    priorSurgeriesDetails: '',
    biomechanicalNotes: '',
    hasCardiacOrChronicCondition: false,
    cardiacConditionsList: '',
    cardiacHistoryDetails: '',
    hasExertionSymptoms: false,
    exertionSymptomsList: '',
    exertionSymptomsDetails: '',
    hasFamilyCardiacHistory: false,
    familyHistoryDetails: '',
    usesContinuousMedication: false,
    usesBetaBlockers: false,
    continuousMedications: '',
    hasMedicalClearance: true,
    lastCheckupDate: '',
    tueCertificateNumber: '',
    parqDeclarationAccepted: true
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/athletes/${athleteId}/anamnesis`, { credentials: 'include' })
      .then(res => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        let parsedInjuries = [];
        try {
          parsedInjuries = data.recentInjuriesJson ? JSON.parse(data.recentInjuriesJson) : [];
        } catch {
          parsedInjuries = [];
        }

        let parsedSchedule = DEFAULT_WEEKLY_SCHEDULE;
        try {
          if (data.weeklyScheduleJson) {
            const arr = JSON.parse(data.weeklyScheduleJson);
            if (Array.isArray(arr) && arr.length === 7) parsedSchedule = arr;
          }
        } catch {
          parsedSchedule = DEFAULT_WEEKLY_SCHEDULE;
        }

        setForm(prev => ({
          ...prev,
          age: data.age ?? athleteData?.athlete?.age ?? prev.age,
          biologicalSex: data.biologicalSex || athleteData?.athlete?.gender || prev.biologicalSex,
          weightKg: data.weightKg ?? athleteData?.athlete?.weight ?? prev.weightKg,
          heightMeters: data.heightMeters ?? athleteData?.athlete?.height ?? prev.heightMeters,
          experienceLevel: data.experienceLevel || prev.experienceLevel,

          primaryGoalType: data.primaryGoalType || prev.primaryGoalType,
          hasTargetEvent: data.hasTargetEvent ?? Boolean(data.targetEventName),
          targetEventName: data.targetEventName || '',
          targetEventModality: data.targetEventModality || prev.targetEventModality,
          targetEventDistance: data.targetEventDistance || prev.targetEventDistance,
          targetEventDate: data.targetEventDate || '',
          targetGoalTimeOrPace: data.targetGoalTimeOrPace || '',
          mainGoalAndTimeline: data.mainGoalAndTimeline || '',

          practicedModalities: data.practicedModalities || data.primaryModality || prev.practicedModalities,
          primaryModality: data.primaryModality || prev.primaryModality,
          practiceDuration: data.practiceDuration || prev.practiceDuration,
          weeklyFrequencyDays: data.weeklyFrequencyDays ?? prev.weeklyFrequencyDays,
          weeklyVolumeKm: data.weeklyVolumeKm ?? prev.weeklyVolumeKm,
          weeklyVolumeHours: data.weeklyVolumeHours ?? prev.weeklyVolumeHours,
          pr5k: data.pr5k || '',
          pr10k: data.pr10k || '',
          pr21k: data.pr21k || '',
          pr42k: data.pr42k || '',
          baseFtpWatts: data.baseFtpWatts ?? athleteData?.biometrics?.ftpCycling ?? '',
          baseCssPace: data.baseCssPace || athleteData?.biometrics?.cssSwimPace || '',
          knownRestingHrBpm: data.knownRestingHrBpm ?? athleteData?.biometrics?.restingHeartRate ?? '',
          knownMaxHrBpm: data.knownMaxHrBpm ?? athleteData?.biometrics?.maxHeartRate ?? '',

          weeklySchedule: parsedSchedule,
          runTerrains: data.runTerrains || prev.runTerrains,
          hasPoolAccess: data.hasPoolAccess ?? prev.hasPoolAccess,
          hasGymAccess: data.hasGymAccess ?? prev.hasGymAccess,
          hasBikeOrTrainer: data.hasBikeOrTrainer ?? prev.hasBikeOrTrainer,
          gpsDeviceBrand: data.gpsDeviceBrand || prev.gpsDeviceBrand,
          avgSleepHours: data.avgSleepHours ?? prev.avgSleepHours,
          sleepQuality: data.sleepQuality || prev.sleepQuality,
          dailyStressLevel: data.dailyStressLevel || prev.dailyStressLevel,

          hadRecentInjury12m: Boolean(data.hadRecentInjury12m),
          recentInjuries: Array.isArray(parsedInjuries) ? parsedInjuries : [],
          hasCurrentDiscomfort: Boolean(data.hasCurrentDiscomfort),
          currentPainScoreEva: data.currentPainScoreEva ?? 0,
          currentDiscomfortDetails: data.currentDiscomfortDetails || '',
          hadPriorSurgery: Boolean(data.hadPriorSurgery),
          priorSurgeriesDetails: data.priorSurgeriesDetails || '',
          biomechanicalNotes: data.biomechanicalNotes || '',

          hasCardiacOrChronicCondition: Boolean(data.hasCardiacOrChronicCondition),
          cardiacConditionsList: data.cardiacConditionsList || '',
          cardiacHistoryDetails: data.cardiacHistoryDetails || '',
          hasExertionSymptoms: Boolean(data.hasExertionSymptoms),
          exertionSymptomsList: data.exertionSymptomsList || '',
          exertionSymptomsDetails: data.exertionSymptomsDetails || '',
          hasFamilyCardiacHistory: Boolean(data.hasFamilyCardiacHistory),
          familyHistoryDetails: data.familyHistoryDetails || '',
          usesContinuousMedication: Boolean(data.usesContinuousMedication),
          usesBetaBlockers: Boolean(data.usesBetaBlockers),
          continuousMedications: data.continuousMedications || '',
          hasMedicalClearance: data.hasMedicalClearance !== undefined ? Boolean(data.hasMedicalClearance) : true,
          lastCheckupDate: data.lastCheckupDate || '',
          tueCertificateNumber: data.tueCertificateNumber || '',
          parqDeclarationAccepted: data.parqDeclarationAccepted !== undefined ? Boolean(data.parqDeclarationAccepted) : true
        }));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [athleteId]);

  const setField = (key, val) => setForm(prev => ({ ...prev, [key]: val }));

  const toggleTag = (key, tag) => {
    const current = parseTags(form[key]);
    const next = current.includes(tag)
      ? current.filter(item => item !== tag)
      : [...current, tag];
    setField(key, joinTags(next));
  };

  const handleToggleDaySchedule = (idx) => {
    setForm(prev => ({
      ...prev,
      weeklySchedule: prev.weeklySchedule.map((d, i) => (i === idx ? { ...d, available: !d.available } : d))
    }));
  };

  const handleChangeDayMinutes = (idx, mins) => {
    setForm(prev => ({
      ...prev,
      weeklySchedule: prev.weeklySchedule.map((d, i) => (i === idx ? { ...d, minutes: Number(mins) } : d))
    }));
  };

  const handleAddInjury = () => {
    setForm(prev => ({
      ...prev,
      hadRecentInjury12m: true,
      recentInjuries: [...prev.recentInjuries, createEmptyInjury()]
    }));
  };

  const handleUpdateInjury = (idx, field, val) => {
    setForm(prev => ({
      ...prev,
      recentInjuries: prev.recentInjuries.map((inj, i) => (i === idx ? { ...inj, [field]: val } : inj))
    }));
  };

  const handleRemoveInjury = (idx) => {
    setForm(prev => ({
      ...prev,
      recentInjuries: prev.recentInjuries.filter((_, i) => i !== idx)
    }));
  };

  const bmiValue = useMemo(() => {
    const w = parseFloat(form.weightKg);
    const h = parseFloat(form.heightMeters);
    if (!w || !h || h <= 0) return null;
    return (w / (h * h)).toFixed(1);
  }, [form.weightKg, form.heightMeters]);

  const scheduleSummary = useMemo(() => {
    const avail = form.weeklySchedule.filter(d => d.available);
    const totalMin = avail.reduce((sum, d) => sum + Number(d.minutes || 0), 0);
    return {
      daysCount: avail.length,
      totalHours: (totalMin / 60).toFixed(1)
    };
  }, [form.weeklySchedule]);

  const safetyAssessment = useMemo(() => {
    const redFlags = [];
    const warnings = [];

    if (form.hasExertionSymptoms) redFlags.push('Sintomas em esforço relatados (PAR-Q positivo)');
    if (form.hasFamilyCardiacHistory) redFlags.push('Histórico familiar cardíaco precoce (< 50 anos)');
    if (form.hasCardiacOrChronicCondition && !form.hasMedicalClearance) {
      redFlags.push('Condição médica relatada sem liberação médica confirmada');
    }

    if (form.hasCardiacOrChronicCondition && form.hasMedicalClearance) {
      warnings.push(`Condição monitorada: ${form.cardiacConditionsList || 'informada pelo atleta'}`);
    }
    if (form.usesBetaBlockers) {
      warnings.push('Uso de betabloqueadores: calibrar por RPE / Pace / Watts');
    }
    if (form.hasCurrentDiscomfort && Number(form.currentPainScoreEva) >= 4) {
      warnings.push(`Dor / desconforto atual (EVA ${form.currentPainScoreEva}/10)`);
    }

    if (redFlags.length > 0) {
      return {
        level: 'CRITICAL',
        title: 'ALERTA CLÍNICO • RECOMENDADA AVALIAÇÃO MÉDICA ANTES DE TREINOS INTENSOS',
        badge: 'RESTRIÇÃO PREVENTIVA Z4/Z5',
        items: [...redFlags, ...warnings],
        containerClass: 'bg-rose-50 border-rose-300 text-rose-950',
        badgeClass: 'bg-rose-600 text-white'
      };
    }

    if (warnings.length > 0) {
      return {
        level: 'WARNING',
        title: 'ATENÇÃO CLÍNICA • PRESCRIÇÃO ADAPTADA ATIVA NA IA',
        badge: 'MONITORADO',
        items: warnings,
        containerClass: 'bg-amber-50 border-amber-300 text-amber-950',
        badgeClass: 'bg-amber-600 text-white'
      };
    }

    return {
      level: 'CLEAR',
      title: 'TRIAGEM LIMPA • APTO PARA PRESCRIÇÃO PERSONALIZADA PELA IA',
      badge: 'PAR-Q+ LIBERADO',
      items: ['Sem sinais impeditivos. A IA utilizará todos os seus 5 blocos para dosar a carga com segurança.'],
      containerClass: 'bg-emerald-50 border-emerald-300 text-emerald-950',
      badgeClass: 'bg-emerald-600 text-white'
    };
  }, [form]);

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!form.parqDeclarationAccepted) {
      setError('Confirme a leitura do termo de responsabilidade e recomendação médica no Passo 5.');
      setCurrentStep(5);
      return;
    }

    setSaving(true);
    setError('');
    setSaveSuccess(false);

    const payload = {
      age: form.age !== '' ? parseInt(form.age, 10) : null,
      biologicalSex: form.biologicalSex,
      weightKg: form.weightKg !== '' ? parseFloat(form.weightKg) : null,
      heightMeters: form.heightMeters !== '' ? parseFloat(form.heightMeters) : null,
      experienceLevel: form.experienceLevel,

      primaryGoalType: form.primaryGoalType,
      hasTargetEvent: Boolean(form.hasTargetEvent),
      targetEventName: form.hasTargetEvent ? (form.targetEventName || null) : null,
      targetEventModality: form.hasTargetEvent ? (form.targetEventModality || null) : null,
      targetEventDistance: form.hasTargetEvent ? (form.targetEventDistance || null) : null,
      targetEventDate: form.hasTargetEvent && form.targetEventDate ? form.targetEventDate : null,
      targetGoalTimeOrPace: form.targetGoalTimeOrPace || null,
      mainGoalAndTimeline: form.mainGoalAndTimeline || null,

      practicedModalities: form.practicedModalities || null,
      primaryModality: form.primaryModality || null,
      practiceDuration: form.practiceDuration || null,
      weeklyFrequencyDays: form.weeklyFrequencyDays ? parseInt(form.weeklyFrequencyDays, 10) : null,
      weeklyVolumeKm: form.weeklyVolumeKm !== '' ? parseFloat(form.weeklyVolumeKm) : null,
      weeklyVolumeHours: form.weeklyVolumeHours !== '' ? parseFloat(form.weeklyVolumeHours) : null,
      pr5k: form.pr5k || null,
      pr10k: form.pr10k || null,
      pr21k: form.pr21k || null,
      pr42k: form.pr42k || null,
      baseFtpWatts: form.baseFtpWatts !== '' ? parseInt(form.baseFtpWatts, 10) : null,
      baseCssPace: form.baseCssPace || null,
      knownRestingHrBpm: form.knownRestingHrBpm !== '' ? parseInt(form.knownRestingHrBpm, 10) : null,
      knownMaxHrBpm: form.knownMaxHrBpm !== '' ? parseInt(form.knownMaxHrBpm, 10) : null,

      weeklyScheduleJson: JSON.stringify(form.weeklySchedule),
      runTerrains: form.runTerrains || null,
      hasPoolAccess: Boolean(form.hasPoolAccess),
      hasGymAccess: Boolean(form.hasGymAccess),
      hasBikeOrTrainer: Boolean(form.hasBikeOrTrainer),
      gpsDeviceBrand: form.gpsDeviceBrand || null,
      avgSleepHours: form.avgSleepHours !== '' ? parseFloat(form.avgSleepHours) : null,
      sleepQuality: form.sleepQuality || null,
      dailyStressLevel: form.dailyStressLevel || null,

      hadRecentInjury12m: Boolean(form.hadRecentInjury12m),
      recentInjuriesJson: JSON.stringify(form.recentInjuries || []),
      hasCurrentDiscomfort: Boolean(form.hasCurrentDiscomfort),
      currentPainScoreEva: Number(form.currentPainScoreEva || 0),
      currentDiscomfortDetails: form.currentDiscomfortDetails || null,
      hadPriorSurgery: Boolean(form.hadPriorSurgery),
      priorSurgeriesDetails: form.priorSurgeriesDetails || null,
      biomechanicalNotes: form.biomechanicalNotes || null,
      hasCardiacOrChronicCondition: Boolean(form.hasCardiacOrChronicCondition),
      cardiacConditionsList: form.cardiacConditionsList || null,
      cardiacHistoryDetails: form.cardiacHistoryDetails || null,
      hasExertionSymptoms: Boolean(form.hasExertionSymptoms),
      exertionSymptomsList: form.exertionSymptomsList || null,
      exertionSymptomsDetails: form.exertionSymptomsDetails || null,
      hasFamilyCardiacHistory: Boolean(form.hasFamilyCardiacHistory),
      familyHistoryDetails: form.familyHistoryDetails || null,
      usesContinuousMedication: Boolean(form.usesContinuousMedication),
      usesBetaBlockers: Boolean(form.usesBetaBlockers),
      continuousMedications: form.continuousMedications || null,
      hasMedicalClearance: Boolean(form.hasMedicalClearance),
      lastCheckupDate: form.lastCheckupDate || null,
      tueCertificateNumber: form.tueCertificateNumber || null,
      parqDeclarationAccepted: Boolean(form.parqDeclarationAccepted)
    };

    try {
      const res = await fetch(`/api/athletes/${athleteId}/anamnesis`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        throw new Error(`Erro ao salvar anamnese (${res.status})`);
      }
      setSaveSuccess(true);
      await onSaved?.();
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      setError(err.message || 'Falha ao salvar a anamnese no banco de dados.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500 font-['IBM_Plex_Mono'] text-sm">
        ⟳ Carregando ficha de anamnese inteligente...
      </div>
    );
  }

  const activeStepMeta = WIZARD_STEPS[currentStep - 1];
  const progressPct = Math.round((currentStep / WIZARD_STEPS.length) * 100);
  const showStep = (stepNum) => showAllInOnePage || currentStep === stepNum;

  const wrapperClass = embedded
    ? 'space-y-5'
    : 'max-w-[1380px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5';

  return (
    <form onSubmit={handleSave} className={wrapperClass}>
      {/* 1. Wizard Header & Progress Bar */}
      {!embedded && (
        <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#111827] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
                <Stethoscope className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#111827]">
                    Anamnese Esportiva &amp; Perfil IA
                  </h1>
                  <span className="bg-[#F97316] text-white text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded uppercase">
                    {showAllInOnePage ? 'VISÃO COMPLETA' : activeStepMeta.title}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-['IBM_Plex_Mono'] mt-0.5">
                  5 blocos rápidos para calibrar seu Treinador IA com precisão e segurança clínica
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllInOnePage(prev => !prev)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 transition cursor-pointer"
              >
                {showAllInOnePage ? 'Modo Passo a Passo' : 'Ver Tudo em 1 Tela'}
              </button>

              <button
                type="submit"
                disabled={saving}
                className="bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] text-xs sm:text-sm py-2.5 px-5 rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar Anamnese'}
              </button>
            </div>
          </div>

          {/* Progress Bar + Clickable Steps */}
          {!showAllInOnePage && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono'] font-bold">
                <span className="text-[#EA580C]">{activeStepMeta.title}</span>
                <span className="text-slate-400">{progressPct}% concluído</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#F97316] to-amber-400 rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {WIZARD_STEPS.map((st) => {
                  const isActive = currentStep === st.id;
                  const isPast = currentStep > st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setCurrentStep(st.id)}
                      className={`px-2 py-2 rounded-xl border text-left transition flex items-center gap-1.5 cursor-pointer ${
                        isActive
                          ? 'bg-[#111827] text-white border-[#111827] shadow-xs'
                          : isPast
                            ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100/60'
                            : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <GoogleIcon
                        name={isPast ? 'check_circle' : st.icon}
                        filled={isActive || isPast}
                        className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#F97316]' : ''}`}
                      />
                      <span className="text-[10px] sm:text-xs font-['Outfit'] font-bold truncate">
                        {st.id}. {st.short}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Alerts */}
      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {saveSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Anamnese salva e sincronizada com seu perfil, biometria e Treinador IA!</span>
        </div>
      )}

      {/* ==================== BLOCO 1: EXPERIÊNCIA ESPORTIVA ==================== */}
      {showStep(1) && (
        <section className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5 animate-fade-in">
          <div className="border-b border-slate-100 pb-3">
            <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#F97316] uppercase">
              BLOCO 1 DE 5
            </span>
            <h2 className="text-lg sm:text-xl font-bold font-['Outfit'] text-[#111827]">
              Nível de Experiência Esportiva
            </h2>
            <p className="text-xs text-slate-500">
              Calibra a progressão inicial de carga na IA (seus dados biométricos vêm automaticamente da aba Dados Pessoais &amp; Perfil do Atleta).
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Nível de Experiência Atual *
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {EXPERIENCE_LEVELS.map((lvl) => {
                const active = form.experienceLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setField('experienceLevel', lvl.id)}
                    className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#111827] text-white border-[#111827] ring-2 ring-[#F97316] shadow-sm'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-['Outfit'] font-bold text-base">{lvl.title}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-[#F97316]" />}
                    </div>
                    <p className={`text-xs mt-1 leading-relaxed ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                      {lvl.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ==================== BLOCO 2: OBJETIVOS E METAS ==================== */}
      {showStep(2) && (
        <section className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5 animate-fade-in">
          <div className="border-b border-slate-100 pb-3">
            <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#F97316] uppercase">
              BLOCO 2 DE 5
            </span>
            <h2 className="text-lg sm:text-xl font-bold font-['Outfit'] text-[#111827]">
              Objetivos e Metas
            </h2>
            <p className="text-xs text-slate-500">
              Define o foco fisiológico da sua periodização e se existe uma prova-alvo no horizonte.
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Qual é o seu objetivo principal? *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {PRIMARY_GOALS.map((g) => {
                const active = form.primaryGoalType === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setField('primaryGoalType', g.id);
                      if (g.id === 'Preparação para Prova Específica') {
                        setField('hasTargetEvent', true);
                      }
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition flex flex-col gap-2 cursor-pointer ${
                      active
                        ? 'bg-[#F97316] text-white border-[#EA580C] shadow-sm'
                        : 'bg-slate-50 hover:bg-orange-50/50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <GoogleIcon name={g.icon} filled={active} className={`w-5 h-5 ${active ? 'text-white' : 'text-[#F97316]'}`} />
                    <span className="font-['Outfit'] font-bold text-xs sm:text-sm leading-tight">{g.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prova-alvo (se houver) */}
          <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#F97316]" />
                  Tem uma Prova-Alvo definida?
                </h3>
                <p className="text-xs text-slate-600">
                  Informe modalidade, distância e data para a IA calcular a periodização até o grande dia.
                </p>
              </div>
              <YesNoToggle
                value={form.hasTargetEvent}
                onChange={(v) => setField('hasTargetEvent', v)}
              />
            </div>

            {form.hasTargetEvent && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200 font-['IBM_Plex_Mono']">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Nome da Prova</label>
                  <input
                    type="text"
                    value={form.targetEventName}
                    onChange={(e) => setField('targetEventName', e.target.value)}
                    placeholder="Ex: Corrida 5K, 70.3 Floripa"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Modalidade</label>
                  <select
                    value={form.targetEventModality}
                    onChange={(e) => setField('targetEventModality', e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-[#111827]"
                  >
                    <option value="Corrida">Corrida</option>
                    <option value="Ciclismo">Ciclismo</option>
                    <option value="Natação">Natação</option>
                    <option value="Triatlo">Triatlo / Multiesporte</option>
                    <option value="Trail Run">Trail Run</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Distância</label>
                  <input
                    type="text"
                    value={form.targetEventDistance}
                    onChange={(e) => setField('targetEventDistance', e.target.value)}
                    placeholder="5 km, 10 km, 21.1 km, 42.2 km"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Data da Prova</label>
                  <input
                    type="date"
                    value={form.targetEventDate}
                    onChange={(e) => setField('targetEventDate', e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-[#111827]"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                Meta de Tempo ou Foco (Opcional)
              </label>
              <input
                type="text"
                value={form.targetGoalTimeOrPace}
                onChange={(e) => setField('targetGoalTimeOrPace', e.target.value)}
                placeholder="Ex: Apenas completar bem OU Bater RP (5 km em 20:00)"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                Notas Adicionais sobre sua Meta
              </label>
              <input
                type="text"
                value={form.mainGoalAndTimeline}
                onChange={(e) => setField('mainGoalAndTimeline', e.target.value)}
                placeholder="Ex: Quero evoluir sem sentir cansaço excessivo no trabalho."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              />
            </div>
          </div>
        </section>
      )}

      {/* ==================== BLOCO 3: HISTÓRICO DE TREINO E VOLUME ATUAL ==================== */}
      {showStep(3) && (
        <section className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5 animate-fade-in">
          <div className="border-b border-slate-100 pb-3">
            <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#F97316] uppercase">
              BLOCO 3 DE 5
            </span>
            <h2 className="text-lg sm:text-xl font-bold font-['Outfit'] text-[#111827]">
              Histórico de Treino e Volume Atual
            </h2>
            <p className="text-xs text-slate-500">
              Crucial para a IA progredir com segurança a partir do que você já faz nas últimas 4 semanas.
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Modalidades que pratica atualmente (selecione uma ou mais)
            </label>
            <div className="flex flex-wrap gap-2">
              {MODALITIES_MULTI.map((mod) => {
                const active = parseTags(form.practicedModalities).includes(mod);
                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => {
                      toggleTag('practicedModalities', mod);
                      if (!active && !form.primaryModality) setField('primaryModality', mod);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-['IBM_Plex_Mono'] font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-[#111827] text-[#F97316] border-[#111827]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {mod}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Volume nas últimas 4 semanas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-['IBM_Plex_Mono'] bg-slate-50/80 p-4 rounded-2xl border border-slate-200">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Dias por semana que treina hoje
              </label>
              <input
                type="number"
                min="0"
                max="7"
                value={form.weeklyFrequencyDays}
                onChange={(e) => setField('weeklyFrequencyDays', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-bold text-[#111827]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Km médios por semana (últ. 4 sem)
              </label>
              <input
                type="number"
                step="0.5"
                value={form.weeklyVolumeKm}
                onChange={(e) => setField('weeklyVolumeKm', e.target.value)}
                placeholder="Ex: 25"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-bold text-[#111827]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Horas médias por semana (últ. 4 sem)
              </label>
              <input
                type="number"
                step="0.5"
                value={form.weeklyVolumeHours}
                onChange={(e) => setField('weeklyVolumeHours', e.target.value)}
                placeholder="Ex: 4.5"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-bold text-[#111827]"
              />
            </div>
          </div>

          {/* Melhores Marcas Recentes & FC conhecida */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Melhores Marcas Recentes &amp; Frequência Cardíaca (Opcional — calibra suas zonas no 1º dia)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-['IBM_Plex_Mono']">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Tempo 5 km</label>
                <input
                  type="text"
                  value={form.pr5k}
                  onChange={(e) => setField('pr5k', e.target.value)}
                  placeholder="22:00"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-[#111827]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Tempo 10 km</label>
                <input
                  type="text"
                  value={form.pr10k}
                  onChange={(e) => setField('pr10k', e.target.value)}
                  placeholder="46:30"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-[#111827]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">FTP Bike (W)</label>
                <input
                  type="number"
                  value={form.baseFtpWatts}
                  onChange={(e) => setField('baseFtpWatts', e.target.value)}
                  placeholder="240"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-[#111827]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">CSS Nado</label>
                <input
                  type="text"
                  value={form.baseCssPace}
                  onChange={(e) => setField('baseCssPace', e.target.value)}
                  placeholder="1:45 /100m"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-[#111827]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">FC Repouso</label>
                <input
                  type="number"
                  value={form.knownRestingHrBpm}
                  onChange={(e) => setField('knownRestingHrBpm', e.target.value)}
                  placeholder="48 bpm"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-rose-600"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">FC Máxima</label>
                <input
                  type="number"
                  value={form.knownMaxHrBpm}
                  onChange={(e) => setField('knownMaxHrBpm', e.target.value)}
                  placeholder="188 bpm"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-rose-600"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== BLOCO 4: ROTINA, DISPONIBILIDADE E EQUIPAMENTOS ==================== */}
      {showStep(4) && (
        <section className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#F97316] uppercase">
                BLOCO 4 DE 5
              </span>
              <h2 className="text-lg sm:text-xl font-bold font-['Outfit'] text-[#111827]">
                Rotina, Disponibilidade e Equipamentos
              </h2>
              <p className="text-xs text-slate-500">
                Selecione exatamente quais dias pode treinar e quanto tempo livre tem em cada dia.
              </p>
            </div>
            <div className="bg-orange-50 border border-orange-200 px-3 py-1.5 rounded-xl font-['IBM_Plex_Mono'] text-xs font-bold text-[#EA580C]">
              {scheduleSummary.daysCount} dias • {scheduleSummary.totalHours}h disponíveis/sem
            </div>
          </div>

          {/* 7-Day Schedule + Free Minutes */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 font-['IBM_Plex_Mono']">
            {form.weeklySchedule.map((item, idx) => (
              <div
                key={item.day}
                className={`p-3 rounded-2xl border transition space-y-2 ${
                  item.available
                    ? 'bg-[#111827] text-white border-[#111827] shadow-xs'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleToggleDaySchedule(idx)}
                  className="w-full flex items-center justify-between cursor-pointer"
                >
                  <span className="text-xs font-extrabold">{item.day}</span>
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${
                      item.available ? 'bg-[#F97316] text-white' : 'bg-slate-200 text-slate-400'
                    }`}
                  >
                    {item.available ? '✓' : ''}
                  </span>
                </button>
                <div className="text-[10px] opacity-75">{item.label}</div>

                {item.available ? (
                  <select
                    value={item.minutes}
                    onChange={(e) => handleChangeDayMinutes(idx, e.target.value)}
                    className="w-full px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white text-[11px] font-bold"
                  >
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>1h 00m</option>
                    <option value={75}>1h 15m</option>
                    <option value={90}>1h 30m</option>
                    <option value={120}>2h 00m</option>
                    <option value={180}>3h+</option>
                  </select>
                ) : (
                  <div className="text-[10px] py-1 text-center text-slate-400">Dia livre / off</div>
                )}
              </div>
            ))}
          </div>

          {/* Local e Equipamentos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                Onde costuma correr?
              </label>
              <div className="flex flex-wrap gap-2">
                {RUN_TERRAINS.map((ter) => {
                  const active = parseTags(form.runTerrains).includes(ter);
                  return (
                    <button
                      key={ter}
                      type="button"
                      onClick={() => toggleTag('runTerrains', ter)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-['IBM_Plex_Mono'] font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-[#F97316] text-white border-[#EA580C]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {ter}
                    </button>
                  );
                })}
              </div>

              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide pt-2">
                Relógio GPS / Frequencímetro
              </label>
              <div className="flex flex-wrap gap-2">
                {GPS_DEVICES.map((dev) => {
                  const active = form.gpsDeviceBrand === dev;
                  return (
                    <button
                      key={dev}
                      type="button"
                      onClick={() => setField('gpsDeviceBrand', dev)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-['IBM_Plex_Mono'] font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-[#111827] text-white border-[#111827]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {dev}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 bg-slate-50/80 p-4 rounded-2xl border border-slate-200">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                Acesso a Estrutura &amp; Recuperação
              </div>

              <div className="flex items-center justify-between gap-3 py-1">
                <span className="text-xs font-semibold text-slate-700">Tem acesso à piscina?</span>
                <YesNoToggle value={form.hasPoolAccess} onChange={(v) => setField('hasPoolAccess', v)} />
              </div>

              <div className="flex items-center justify-between gap-3 py-1 border-t border-slate-200/70">
                <span className="text-xs font-semibold text-slate-700">Tem acesso à academia / musculação?</span>
                <YesNoToggle value={form.hasGymAccess} onChange={(v) => setField('hasGymAccess', v)} />
              </div>

              <div className="flex items-center justify-between gap-3 py-1 border-t border-slate-200/70">
                <span className="text-xs font-semibold text-slate-700">Possui bicicleta / rolo de treino?</span>
                <YesNoToggle value={form.hasBikeOrTrainer} onChange={(v) => setField('hasBikeOrTrainer', v)} />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 font-['IBM_Plex_Mono']">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Sono médio (h/noite)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.avgSleepHours}
                    onChange={(e) => setField('avgSleepHours', e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Estresse Diário</label>
                  <select
                    value={form.dailyStressLevel}
                    onChange={(e) => setField('dailyStressLevel', e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                  >
                    <option value="Baixo">Baixo</option>
                    <option value="Moderado">Moderado</option>
                    <option value="Alto">Alto</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== BLOCO 5: SAÚDE, LESÕES E SEGURANÇA (TRIAGEM PAR-Q) ==================== */}
      {showStep(5) && (
        <section className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5 animate-fade-in">
          <div className="border-b border-slate-100 pb-3">
            <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-rose-600 uppercase">
              BLOCO 5 DE 5
            </span>
            <h2 className="text-lg sm:text-xl font-bold font-['Outfit'] text-[#111827]">
              Saúde, Lesões e Segurança (Triagem PAR-Q+)
            </h2>
            <p className="text-xs text-slate-500">
              Protege seu coração e suas articulações antes da IA prescrever sessões intensas.
            </p>
          </div>

          {/* Live Safety Banner */}
          <div className={`p-4 rounded-2xl border-2 space-y-2 ${safetyAssessment.containerClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-['Outfit'] font-bold text-sm">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>{safetyAssessment.title}</span>
              </div>
              <span className={`text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2.5 py-1 rounded-full ${safetyAssessment.badgeClass}`}>
                {safetyAssessment.badge}
              </span>
            </div>
            <ul className="text-xs space-y-1 pl-7 list-disc opacity-90">
              {safetyAssessment.items.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          {/* 5.1 Histórico de Lesões 12 meses */}
          <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">
                  Lesões musculares ou articulares nos últimos 12 meses?
                </h3>
                <p className="text-xs text-slate-600">
                  Ex: joelho, canelite, fascite plantar, tendinite ou dor lombar.
                </p>
              </div>
              <YesNoToggle
                value={form.hadRecentInjury12m}
                onChange={(v) => {
                  setField('hadRecentInjury12m', v);
                  if (v && form.recentInjuries.length === 0) {
                    setField('recentInjuries', [createEmptyInjury()]);
                  }
                }}
              />
            </div>

            {form.hadRecentInjury12m && (
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddInjury}
                    className="px-3 py-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar Lesão
                  </button>
                </div>
                {form.recentInjuries.map((inj, idx) => (
                  <div key={inj.id || idx} className="bg-white p-3 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <select
                      value={inj.type}
                      onChange={(e) => handleUpdateInjury(idx, 'type', e.target.value)}
                      className="sm:col-span-4 px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                    >
                      {INJURY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <select
                      value={inj.side}
                      onChange={(e) => handleUpdateInjury(idx, 'side', e.target.value)}
                      className="sm:col-span-3 px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                    >
                      <option value="Esquerdo">Lado Esquerdo</option>
                      <option value="Direito">Lado Direito</option>
                      <option value="Bilateral">Bilateral</option>
                      <option value="Central">Central</option>
                    </select>
                    <select
                      value={inj.recoveryStatus}
                      onChange={(e) => handleUpdateInjury(idx, 'recoveryStatus', e.target.value)}
                      className="sm:col-span-4 px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                    >
                      <option value="Recuperado">Totalmente Recuperado</option>
                      <option value="Em Reabilitação">Em Reabilitação / Fisioterapia</option>
                      <option value="Dor Ativa">Com Dor Ativa</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveInjury(idx)}
                      className="sm:col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg justify-self-end cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5.2 Dor atual + EVA */}
          <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Sente alguma dor ou rigidez atualmente?</h3>
                <p className="text-xs text-slate-600">Ao correr, pedalar, nadar ou realizar atividades diárias.</p>
              </div>
              <YesNoToggle value={form.hasCurrentDiscomfort} onChange={(v) => setField('hasCurrentDiscomfort', v)} />
            </div>

            {form.hasCurrentDiscomfort && (
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="bg-white p-3 rounded-xl border border-slate-200 font-['IBM_Plex_Mono']">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-bold text-slate-700">ESCALA DE DOR (EVA 0–10):</span>
                    <span className="font-black text-[#EA580C]">{form.currentPainScoreEva} / 10</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    value={form.currentPainScoreEva}
                    onChange={(e) => setField('currentPainScoreEva', parseInt(e.target.value, 10))}
                    className="w-full accent-[#F97316] cursor-pointer"
                  />
                </div>
                <textarea
                  rows="2"
                  value={form.currentDiscomfortDetails}
                  onChange={(e) => setField('currentDiscomfortDetails', e.target.value)}
                  placeholder="Onde dói e em qual movimento aparece..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                />
              </div>
            )}
          </div>

          {/* 5.3 Condições Médicas & Sintomas em Esforço */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    Condição cardiovascular, respiratória ou metabólica?
                  </h3>
                  <p className="text-xs text-slate-600">Ex: pressão alta, asma, diabetes, arritmia.</p>
                </div>
                <YesNoToggle
                  value={form.hasCardiacOrChronicCondition}
                  onChange={(v) => setField('hasCardiacOrChronicCondition', v)}
                  dangerOnYes
                />
              </div>

              {form.hasCardiacOrChronicCondition && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <div className="flex flex-wrap gap-1.5">
                    {CARDIAC_TAGS.map((tag) => {
                      const active = parseTags(form.cardiacConditionsList).includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag('cardiacConditionsList', tag)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-['IBM_Plex_Mono'] font-bold border cursor-pointer ${
                            active
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={form.cardiacHistoryDetails}
                    onChange={(e) => setField('cardiacHistoryDetails', e.target.value)}
                    placeholder="Detalhes médicos ou restrições..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                  />
                </div>
              )}
            </div>

            <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    Sintomas em esforço (dor no peito, tontura ou desmaio)?
                  </h3>
                  <p className="text-xs text-slate-600">Triagem de segurança cardiovascular PAR-Q.</p>
                </div>
                <YesNoToggle
                  value={form.hasExertionSymptoms}
                  onChange={(v) => setField('hasExertionSymptoms', v)}
                  dangerOnYes
                />
              </div>

              {form.hasExertionSymptoms && (
                <div className="space-y-2 pt-2 border-t border-rose-200">
                  <div className="flex flex-wrap gap-1.5">
                    {SYMPTOM_TAGS.map((tag) => {
                      const active = parseTags(form.exertionSymptomsList).includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag('exertionSymptomsList', tag)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-['IBM_Plex_Mono'] font-bold border cursor-pointer ${
                            active
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-rose-700 border-rose-200'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={form.exertionSymptomsDetails}
                    onChange={(e) => setField('exertionSymptomsDetails', e.target.value)}
                    placeholder="Quando ocorreu..."
                    className="w-full px-3 py-2 bg-white border border-rose-300 rounded-xl text-xs"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 5.4 Liberação Médica + Termo Simples de Responsabilidade */}
          <div className="bg-orange-50/60 p-4 rounded-2xl border border-orange-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Já possui liberação médica para treinos intensos?</h3>
                <p className="text-xs text-slate-600">
                  Check-up cardiológico / liberação clínica para prática esportiva vigorosa.
                </p>
              </div>
              <YesNoToggle
                value={form.hasMedicalClearance}
                onChange={(v) => setField('hasMedicalClearance', v)}
              />
            </div>

            <label className="flex items-start gap-2.5 pt-3 border-t border-orange-200/80 cursor-pointer">
              <input
                type="checkbox"
                checked={form.parqDeclarationAccepted}
                onChange={(e) => setField('parqDeclarationAccepted', e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#F97316] shrink-0 cursor-pointer"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong>Termo de Responsabilidade &amp; Recomendação Médica:</strong> Declaro que as informações acima
                são verdadeiras. Estou ciente de que é altamente recomendada uma avaliação médica prévia antes de
                iniciar treinos intensos (Z4/Z5), especialmente se houver qualquer resposta positiva nesta triagem.
              </span>
            </label>
          </div>
        </section>
      )}

      {/* Wizard Bottom Navigation Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {!showAllInOnePage ? (
          <>
            <button
              type="button"
              disabled={currentStep === 1}
              onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
              className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Passo Anterior
            </button>

            <div className="text-center text-xs font-['IBM_Plex_Mono'] font-bold text-slate-400 hidden sm:block">
              Bloco {currentStep} de {WIZARD_STEPS.length}
            </div>

            {currentStep < WIZARD_STEPS.length ? (
              <button
                type="button"
                onClick={() => setCurrentStep(prev => Math.min(WIZARD_STEPS.length, prev + 1))}
                className="bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-2.5 px-6 rounded-xl transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <span>Próximo Passo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-2.5 px-6 rounded-xl transition flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>{saving ? 'Salvando Anamnese...' : 'Finalizar & Salvar Anamnese'}</span>
              </button>
            )}
          </>
        ) : (
          <div className="w-full flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-3 px-8 rounded-xl transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{saving ? 'Salvando...' : 'Salvar Toda a Anamnese'}</span>
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
