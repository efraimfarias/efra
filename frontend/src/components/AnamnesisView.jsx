import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  HeartPulse,
  Info,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Trophy
} from './GoogleIcon';
import GoogleIcon from './GoogleIcon';
import YesNoToggle, { parseTags, joinTags } from './YesNoToggle';
import { useI18n } from '../i18n/I18nContext';

const getExperienceLevels = (L) => [
  {
    id: 'Iniciante',
    title: L('Iniciante', 'Beginner', 'Principiante'),
    desc: L(
      'Começando agora ou parado há mais de 6 meses.',
      'Just starting out or inactive for over 6 months.',
      'Empezando ahora o inactivo por más de 6 meses.'
    )
  },
  {
    id: 'Intermediário',
    title: L('Intermediário', 'Intermediate', 'Intermedio'),
    desc: L(
      'Treina regularmente há 6 meses a 2 anos.',
      'Training consistently for 6 months to 2 years.',
      'Entrena regularmente hace 6 meses a 2 años.'
    )
  },
  {
    id: 'Avançado',
    title: L('Avançado', 'Advanced', 'Avanzado'),
    desc: L(
      'Treina há mais de 2 anos com foco em performance.',
      'Training 2+ years with a performance focus.',
      'Entrena hace más de 2 años enfocado en rendimiento.'
    )
  }
];

const getPrimaryGoals = (L) => [
  { id: 'Saúde e Bem-estar', label: L('Saúde & Bem-estar', 'Health & Wellness', 'Salud y Bienestar'), icon: 'favorite' },
  { id: 'Emagrecimento', label: L('Emagrecimento', 'Weight Loss', 'Pérdida de Peso'), icon: 'local_fire_department' },
  { id: 'Ganho de Resistência', label: L('Ganho de Resistência', 'Endurance Gain', 'Ganar Resistencia'), icon: 'route' },
  { id: 'Melhora de Velocidade / Pace', label: L('Velocidade / Pace', 'Speed / Pace', 'Velocidad / Ritmo'), icon: 'speed' },
  { id: 'Preparação para Prova Específica', label: L('Prova Específica', 'Target Race', 'Carrera Específica'), icon: 'emoji_events' }
];

const getModalitiesMulti = (L) => [
  { value: 'Corrida', label: L('Corrida', 'Running', 'Carrera') },
  { value: 'Ciclismo', label: L('Ciclismo', 'Cycling', 'Ciclismo') },
  { value: 'Natação', label: L('Natação', 'Swimming', 'Natación') },
  { value: 'Musculação', label: L('Musculação', 'Strength Training', 'Fuerza / Gimnasio') },
  { value: 'Triathlon', label: L('Triathlon', 'Triathlon', 'Triatlón') },
  { value: 'Funcional / Core', label: L('Funcional / Core', 'Functional / Core', 'Funcional / Core') },
  { value: 'Yoga / Pilates', label: L('Yoga / Pilates', 'Yoga / Pilates', 'Yoga / Pilates') },
  { value: 'Crossfit', label: L('Crossfit', 'CrossFit', 'CrossFit') }
];

const getPracticeDurations = (L) => [
  { value: 'Menos de 6 meses', label: L('Menos de 6 meses', 'Less than 6 months', 'Menos de 6 meses') },
  { value: '6 meses - 1 ano', label: L('6 meses - 1 ano', '6 months - 1 year', '6 meses - 1 año') },
  { value: '1-2 anos', label: L('1-2 anos', '1-2 years', '1-2 años') },
  { value: '2-5 anos', label: L('2-5 anos', '2-5 years', '2-5 años') },
  { value: 'Mais de 5 anos', label: L('Mais de 5 anos', 'More than 5 years', 'Más de 5 años') }
];

const getCardiacTags = (L) => [
  { value: 'Problema Cardíaco', label: L('Problema Cardíaco', 'Heart Condition', 'Problema Cardíaco') },
  { value: 'Hipertensão', label: L('Hipertensão', 'Hypertension', 'Hipertensión') },
  { value: 'Diabetes', label: L('Diabetes', 'Diabetes', 'Diabetes') },
  { value: 'Asma / Broncoespasmo', label: L('Asma / Broncoespasmo', 'Asthma / Bronchospasm', 'Asma / Broncoespasmo') },
  { value: 'Arritmia', label: L('Arritmia', 'Arrhythmia', 'Arritmia') },
  { value: 'Colesterol Alto', label: L('Colesterol Alto', 'High Cholesterol', 'Colesterol Alto') }
];

const getSymptomTags = (L) => [
  { value: 'Dor no peito', label: L('Dor no peito', 'Chest pain', 'Dolor en el pecho') },
  { value: 'Tontura / Vertigem', label: L('Tontura / Vertigem', 'Dizziness / Vertigo', 'Mareo / Vértigo') },
  { value: 'Falta de ar desproporcional', label: L('Falta de ar desproporcional', 'Disproportionate shortness of breath', 'Falta de aire desproporcionada') },
  { value: 'Desmaio / Síncope', label: L('Desmaio / Síncope', 'Fainting / Syncope', 'Desmayo / Síncope') }
];

const getInjuryTypes = (L) => [
  { value: 'Joelho / Condromalácia', label: L('Joelho / Condromalácia', 'Knee / Runner’s Knee', 'Rodilla / Condromalacia') },
  { value: 'Canelite (Periostite)', label: L('Canelite (Periostite)', 'Shin Splints', 'Periostitis Tibial') },
  { value: 'Fascite plantar', label: L('Fascite plantar', 'Plantar Fasciitis', 'Fascitis Plantar') },
  { value: 'Lombar / Coluna', label: L('Lombar / Coluna', 'Lower Back / Spine', 'Lumbar / Columna') },
  { value: 'Tendinite / Aquiles', label: L('Tendinite / Aquiles', 'Tendinitis / Achilles', 'Tendinitis / Aquiles') },
  { value: 'Estiramento muscular', label: L('Estiramento muscular', 'Muscle Strain', 'Distensión Muscular') },
  { value: 'Ombro / Manguito', label: L('Ombro / Manguito', 'Shoulder / Rotator Cuff', 'Hombro / Manguito') }
];

const createEmptyInjury = () => ({
  id: `inj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  type: 'Joelho / Condromalácia',
  region: '',
  side: 'Esquerdo',
  recoveryStatus: 'Em Reabilitação',
  notes: ''
});

const inputBaseClass =
  'w-full min-h-[44px] px-3.5 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]';

export default function AnamnesisView({ athleteId = 1, athleteData = null, embedded = false, onSaved }) {
  const { L } = useI18n();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState('');
  const declarationRef = useRef(null);

  const [form, setForm] = useState({
    // Dados base sincronizados do Perfil / Biometria
    age: athleteData?.athlete?.age || 35,
    biologicalSex: athleteData?.athlete?.gender || 'Masculino',
    weightKg: athleteData?.athlete?.weight || 68,
    heightMeters: athleteData?.athlete?.height || 1.80,
    experienceLevel: 'Intermediário',

    // Objetivos
    primaryGoalType: 'Melhora de Velocidade / Pace',
    hasTargetEvent: false,
    targetEventName: '',
    targetEventModality: 'Corrida',
    targetEventDistance: '5 km',
    targetEventDate: '',
    targetGoalTimeOrPace: '',
    mainGoalAndTimeline: '',

    // Histórico & Volume Atual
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

    // Triagem PAR-Q+, Lesões e Medicações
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
    allergiesAndEnvironment: '',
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
      .then((res) => {
        if (res.status === 401) {
          onSaved?.();
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (!active || !data) return;
        let parsedInjuries = [];
        try {
          parsedInjuries = data.recentInjuriesJson ? JSON.parse(data.recentInjuriesJson) : [];
        } catch {
          parsedInjuries = [];
        }

        setForm((prev) => ({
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
          allergiesAndEnvironment: data.allergiesAndEnvironment || '',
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

  const setField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const toggleTag = (key, tag) => {
    const current = parseTags(form[key]);
    const next = current.includes(tag)
      ? current.filter((item) => item !== tag)
      : [...current, tag];
    setField(key, joinTags(next));
  };

  const handleAddInjury = () => {
    setForm((prev) => ({
      ...prev,
      hadRecentInjury12m: true,
      recentInjuries: [...prev.recentInjuries, createEmptyInjury()]
    }));
  };

  const handleUpdateInjury = (idx, field, val) => {
    setForm((prev) => ({
      ...prev,
      recentInjuries: prev.recentInjuries.map((inj, i) => (i === idx ? { ...inj, [field]: val } : inj))
    }));
  };

  const handleRemoveInjury = (idx) => {
    setForm((prev) => {
      const next = prev.recentInjuries.filter((_, i) => i !== idx);
      return {
        ...prev,
        recentInjuries: next,
        hadRecentInjury12m: next.length > 0 ? prev.hadRecentInjury12m : false
      };
    });
  };

  const safetyAssessment = useMemo(() => {
    const redFlags = [];
    const warnings = [];

    if (form.hasExertionSymptoms) {
      redFlags.push(L('Sintomas em esforço relatados (PAR-Q+ positivo)', 'Exertion symptoms reported (positive PAR-Q+)', 'Síntomas en esfuerzo reportados (PAR-Q+ positivo)'));
    }
    if (form.hasFamilyCardiacHistory) {
      redFlags.push(L('Histórico familiar cardíaco precoce (< 50 anos)', 'Early family cardiac history (< 50 yrs)', 'Antecedentes familiares cardíacos precoces (< 50 años)'));
    }
    if (form.hasCardiacOrChronicCondition && !form.hasMedicalClearance) {
      redFlags.push(L('Condição médica relatada sem liberação médica confirmada', 'Medical condition reported without confirmed clearance', 'Condición médica reportada sin autorización médica confirmada'));
    }

    if (form.hasCardiacOrChronicCondition && form.hasMedicalClearance) {
      warnings.push(
        L(
          `Condição monitorada: ${form.cardiacConditionsList || 'informada pelo atleta'}`,
          `Monitored condition: ${form.cardiacConditionsList || 'reported by athlete'}`,
          `Condición monitoreada: ${form.cardiacConditionsList || 'informada por el atleta'}`
        )
      );
    }
    if (form.usesBetaBlockers) {
      warnings.push(L('Uso de betabloqueadores: treinos calibrados por RPE / Pace / Watts', 'Beta-blocker use: workouts calibrated by RPE / Pace / Watts', 'Uso de betabloqueantes: sesiones calibradas por RPE / Ritmo / Vatios'));
    }
    if (form.hadRecentInjury12m && form.recentInjuries?.some((i) => i.recoveryStatus !== 'Recuperado')) {
      warnings.push(L('Lesão recente em reabilitação ou com dor ativa: progressão de impacto moderada', 'Recent injury in rehab or active pain: moderate impact progression', 'Lesión reciente en rehabilitación o dolor activo: progresión moderada de impacto'));
    }
    if (form.hasCurrentDiscomfort && Number(form.currentPainScoreEva) >= 4) {
      warnings.push(L(`Dor / desconforto atual (EVA ${form.currentPainScoreEva}/10)`, `Current pain / discomfort (VAS ${form.currentPainScoreEva}/10)`, `Dolor / molestia actual (EVA ${form.currentPainScoreEva}/10)`));
    }

    if (redFlags.length > 0) {
      return {
        level: 'CRITICAL',
        title: L('Alerta Clínico • Avaliação médica recomendada antes de treinos intensos', 'Clinical Alert • Medical evaluation recommended before intense sessions', 'Alerta Clínica • Evaluación médica recomendada antes de sesiones intensas'),
        badge: L('RESTRIÇÃO PREVENTIVA Z4/Z5', 'Z4/Z5 PREVENTIVE RESTRICTION', 'RESTRICCIÓN PREVENTIVA Z4/Z5'),
        items: [...redFlags, ...warnings],
        containerClass: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-950 dark:text-rose-200',
        badgeClass: 'bg-rose-600 text-white',
        iconColor: 'text-rose-600 dark:text-rose-400'
      };
    }

    if (warnings.length > 0) {
      return {
        level: 'WARNING',
        title: L('Atenção Clínica • Prescrição adaptada ativa no planejador', 'Clinical Attention • Adaptive prescription active in planner', 'Atención Clínica • Prescripción adaptada activa en el planificador'),
        badge: L('MONITORADO', 'MONITORED', 'MONITOREADO'),
        items: warnings,
        containerClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-200',
        badgeClass: 'bg-amber-600 text-white',
        iconColor: 'text-amber-600 dark:text-amber-400'
      };
    }

    return {
      level: 'CLEAR',
      title: L('Triagem Limpa • Apto para prescrição personalizada', 'Clear Screening • Ready for personalized training', 'Evaluación Limpia • Apto para prescripción personalizada'),
      badge: L('PAR-Q+ LIBERADO', 'PAR-Q+ CLEARED', 'PAR-Q+ APROBADO'),
      items: [L('Sem sinais impeditivos. O planejador dosará carga e intensidades normalmente com base no seu histórico.', 'No contraindications. The planner will calibrate load and intensity based on your history.', 'Sin señales restrictivas. El planificador dosificará carga e intensidad según tu historial.')],
      containerClass: 'bg-emerald-50/90 dark:bg-emerald-950/45 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-200',
      badgeClass: 'bg-emerald-600 text-white',
      iconColor: 'text-emerald-600 dark:text-emerald-400'
    };
  }, [L, form]);

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!form.parqDeclarationAccepted) {
      setError(
        L(
          'Confirme a leitura do Termo de Responsabilidade ao final da triagem antes de salvar.',
          'Confirm the Liability Waiver at the bottom of the screening before saving.',
          'Confirma la lectura del Término de Responsabilidad al final del formulario antes de guardar.'
        )
      );
      declarationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSaving(true);
    setError('');
    setSaveSuccess(false);

    // Mantém campos biométricos sincronizados com a aba Biometria sem duplicá-los na tela
    const syncFtp = athleteData?.biometrics?.ftpCycling ?? form.baseFtpWatts;
    const syncCss = athleteData?.biometrics?.cssSwimPace || form.baseCssPace;
    const syncRestHr = athleteData?.biometrics?.restingHeartRate ?? form.knownRestingHrBpm;
    const syncMaxHr = athleteData?.biometrics?.maxHeartRate ?? form.knownMaxHrBpm;

    const payload = {
      age: athleteData?.athlete?.age ?? (form.age !== '' ? parseInt(form.age, 10) : null),
      biologicalSex: athleteData?.athlete?.gender || form.biologicalSex,
      weightKg: athleteData?.athlete?.weight ?? (form.weightKg !== '' ? parseFloat(form.weightKg) : null),
      heightMeters: athleteData?.athlete?.height ?? (form.heightMeters !== '' ? parseFloat(form.heightMeters) : null),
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
      weeklyFrequencyDays: form.weeklyFrequencyDays !== '' ? parseInt(form.weeklyFrequencyDays, 10) : null,
      weeklyVolumeKm: form.weeklyVolumeKm !== '' ? parseFloat(form.weeklyVolumeKm) : null,
      weeklyVolumeHours: form.weeklyVolumeHours !== '' ? parseFloat(form.weeklyVolumeHours) : null,
      pr5k: form.pr5k || null,
      pr10k: form.pr10k || null,
      pr21k: form.pr21k || null,
      pr42k: form.pr42k || null,
      baseFtpWatts: syncFtp !== '' && syncFtp != null ? parseInt(syncFtp, 10) : null,
      baseCssPace: syncCss || null,
      knownRestingHrBpm: syncRestHr !== '' && syncRestHr != null ? parseInt(syncRestHr, 10) : null,
      knownMaxHrBpm: syncMaxHr !== '' && syncMaxHr != null ? parseInt(syncMaxHr, 10) : null,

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
      allergiesAndEnvironment: form.allergiesAndEnvironment || null,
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
      if (res.status === 401) {
        await onSaved?.();
        throw new Error(L('Sessão expirada (401). Faça login novamente para salvar.', 'Session expired (401). Sign in again to save.', 'Sesión expirada (401). Inicia sesión nuevamente para guardar.'));
      }
      if (!res.ok) {
        throw new Error(L(`Erro ao salvar anamnese (${res.status})`, `Error saving anamnesis (${res.status})`, `Error al guardar anamnesis (${res.status})`));
      }
      setSaveSuccess(true);
      await onSaved?.();
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      setError(err.message || L('Falha ao salvar a anamnese no banco de dados.', 'Failed to save anamnesis to the database.', 'Error al guardar anamnesis en la base de datos.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500 font-sans text-sm">
        {L('Carregando ficha de anamnese e triagem clínica...', 'Loading health intake and clinical screening...', 'Cargando ficha de anamnesis y evaluación clínica...')}
      </div>
    );
  }

  const wrapperClass = embedded
    ? 'space-y-4 sm:space-y-5 font-sans'
    : 'max-w-[1380px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 font-sans';

  const evaScore = Number(form.currentPainScoreEva || 0);
  const evaTone = evaScore >= 7 ? 'text-rose-600 dark:text-rose-400' : evaScore >= 4 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400';

  return (
    <form onSubmit={handleSave} className={wrapperClass}>
      {/* 1. Cabeçalho standalone (quando fora de Configurações) */}
      {!embedded && (
        <div className="bg-white dark:bg-[#111827] p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#111827] dark:bg-[#1E293B] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
                <Stethoscope className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                  {L('Anamnese Esportiva & Histórico Médico', 'Sports Health Intake & Medical History', 'Anamnesis Deportiva e Historial Médico')}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {L('Calibra a progressão de carga e garante segurança clínica no seu planejamento', 'Calibrates load progression and ensures clinical safety in your training plan', 'Calibra la progresión de carga y garantiza seguridad clínica en tu plan')}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] text-xs sm:text-sm py-2.5 px-5 rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? L('Salvando...', 'Saving...', 'Guardando...') : L('Salvar Anamnese', 'Save Health Intake', 'Guardar Anamnesis')}
            </button>
          </div>
        </div>
      )}

      {/* Barra superior de Status Clínico PAR-Q+ e Ação Salvar */}
      <div className={`p-4 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${safetyAssessment.containerClass}`}>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {safetyAssessment.level === 'CLEAR' ? (
              <ShieldCheck className={`w-5 h-5 shrink-0 ${safetyAssessment.iconColor}`} />
            ) : (
              <ShieldAlert className={`w-5 h-5 shrink-0 ${safetyAssessment.iconColor}`} />
            )}
            <span className="font-['Outfit'] font-bold text-sm leading-snug">
              {safetyAssessment.title}
            </span>
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${safetyAssessment.badgeClass}`}>
              {safetyAssessment.badge}
            </span>
          </div>
          <ul className="text-xs space-y-0.5 pl-7 list-disc opacity-90">
            {safetyAssessment.items.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        {embedded && (
          <button
            type="submit"
            disabled={saving}
            className="w-full lg:w-auto shrink-0 justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] text-xs py-2.5 px-5 rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
          >
            {saveSuccess ? (
              <>
                <Check className="w-4 h-4 stroke-[3]" />
                <span>{L('Salvo com Sucesso!', 'Saved Successfully!', '¡Guardado con éxito!')}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{saving ? L('Salvando...', 'Saving...', 'Guardando...') : L('Salvar Anamnese', 'Save Health Intake', 'Guardar Anamnesis')}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Alerts */}
      {error && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {saveSuccess && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{L('Anamnese salva e aplicada às recomendações do planejador!', 'Health intake saved and applied to planner recommendations!', '¡Anamnesis guardada y aplicada a las recomendaciones del planificador!')}</span>
        </div>
      )}

      {/* ==================== BLOCO 1: EXPERIÊNCIA & OBJETIVO ==================== */}
      <section className="kinetic-card bg-white dark:bg-[#111827] p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-base sm:text-lg font-bold font-['Outfit'] text-[#111827] dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#F97316] shrink-0" />
            <span>{L('Experiência Esportiva & Foco de Treino', 'Athletic Experience & Training Focus', 'Experiencia Deportiva y Enfoque')}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {L('Define o ponto de partida da progressão de carga e a prioridade fisiológica dos ciclos.', 'Sets the starting point for load progression and physiological priority of training cycles.', 'Define el punto de partida para progresión de carga y prioridad fisiológica.')}
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
            {L('Nível de Experiência Atual', 'Current Experience Level', 'Nivel de Experiencia Actual')}
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {getExperienceLevels(L).map((lvl) => {
              const active = form.experienceLevel === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setField('experienceLevel', lvl.id)}
                  className={`p-4 rounded-2xl border text-left transition cursor-pointer select-none ${
                    active
                      ? 'bg-[#111827] dark:bg-[#1E293B] text-white border-[#111827] dark:border-[#F97316] ring-2 ring-[#F97316] shadow-xs'
                      : 'bg-slate-50 dark:bg-[#1E293B]/60 hover:bg-slate-100 dark:hover:bg-[#1E293B] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-['Outfit'] font-bold text-base">{lvl.title}</span>
                    {active && <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0" />}
                  </div>
                  <p className={`text-xs mt-1 leading-relaxed ${active ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                    {lvl.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
            {L('Objetivo Principal', 'Primary Goal', 'Objetivo Principal')}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {getPrimaryGoals(L).map((g) => {
              const active = form.primaryGoalType === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setField('primaryGoalType', g.id)}
                  className={`p-3.5 rounded-2xl border text-left transition flex flex-col gap-2 cursor-pointer select-none ${
                    active
                      ? 'bg-[#F97316] text-white border-[#EA580C] shadow-xs'
                      : 'bg-slate-50 dark:bg-[#1E293B]/60 hover:bg-orange-50/50 dark:hover:bg-orange-500/15 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <GoogleIcon name={g.icon} filled={active} className={`w-5 h-5 ${active ? 'text-white' : 'text-[#F97316]'}`} />
                  <span className="font-['Outfit'] font-bold text-xs sm:text-sm leading-tight">{g.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {L('Meta de Tempo ou Foco', 'Time or Focus Goal', 'Meta de Tiempo o Enfoque')} <span className="text-slate-400 dark:text-slate-500 font-normal">({L('opcional', 'optional', 'opcional')})</span>
            </label>
            <input
              type="text"
              value={form.targetGoalTimeOrPace}
              onChange={(e) => setField('targetGoalTimeOrPace', e.target.value)}
              placeholder={L('Ex.: Baixar pace nos 10 km ou completar prova bem', 'e.g. Lower 10k pace or finish strong', 'Ej.: Bajar ritmo en 10 km o terminar fuerte')}
              className={inputBaseClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {L('Contexto / Rotina Pessoal', 'Context / Personal Routine', 'Contexto / Rutina Personal')} <span className="text-slate-400 dark:text-slate-500 font-normal">({L('opcional', 'optional', 'opcional')})</span>
            </label>
            <input
              type="text"
              value={form.mainGoalAndTimeline}
              onChange={(e) => setField('mainGoalAndTimeline', e.target.value)}
              placeholder={L('Ex.: Quero evoluir sem sobrecarga com trabalho/viagens', 'e.g. Progress without overload around work/travel', 'Ej.: Progresar sin sobrecarga con trabajo/viajes')}
              className={inputBaseClass}
            />
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
          <Info className="w-4 h-4 text-[#F97316] shrink-0" />
          <span>
            {L(
              <>Provas-alvo, distâncias e datas de competição são criadas e periodizadas diretamente pelo botão <strong>Evento + IA</strong> no topo.</>,
              <>Target races, distances and dates are created and periodized directly via the <strong>Event + AI</strong> button at the top.</>,
              <>Carreras objetivo, distancias y fechas se crean y periodizan directamente con el botón <strong>Evento + IA</strong> arriba.</>
            )}
          </span>
        </div>
      </section>

      {/* ==================== BLOCO 2: HISTÓRICO E VOLUME ATUAL ==================== */}
      <section className="kinetic-card bg-white dark:bg-[#111827] p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-base sm:text-lg font-bold font-['Outfit'] text-[#111827] dark:text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#F97316] shrink-0" />
            <span>{L('Histórico de Treino & Volume Recente', 'Training History & Recent Volume', 'Historial de Entrenamiento y Volumen Reciente')}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {L('Referência do que você já executa nas últimas 4 semanas para evitar saltos bruscos de carga.', 'Reference of what you completed in the last 4 weeks to avoid sudden load spikes.', 'Referencia de las últimas 4 semanas para evitar aumentos bruscos de carga.')}
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
            {L('Modalidades que pratica atualmente', 'Sports you currently practice', 'Modalidades que practicas actualmente')}
          </label>
          <div className="flex flex-wrap gap-2">
            {getModalitiesMulti(L).map((mod) => {
              const active = parseTags(form.practicedModalities).includes(mod.value);
              return (
                <button
                  key={mod.value}
                  type="button"
                  onClick={() => {
                    toggleTag('practicedModalities', mod.value);
                    if (!active && !form.primaryModality) setField('primaryModality', mod.value);
                  }}
                  className={`min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer select-none ${
                    active
                      ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#F97316]'
                      : 'bg-slate-50 dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {mod.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Volume nas últimas 4 semanas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-slate-50/80 dark:bg-[#1E293B] p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {L('Tempo de prática contínua', 'Continuous training history', 'Tiempo de práctica continua')}
            </label>
            <select
              value={form.practiceDuration}
              onChange={(e) => setField('practiceDuration', e.target.value)}
              className={inputBaseClass}
            >
              {getPracticeDurations(L).map((dur) => (
                <option key={dur.value} value={dur.value}>
                  {dur.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {L('Dias/semana atuais', 'Current days/week', 'Días/semana actuales')}
            </label>
            <input
              type="number"
              min="0"
              max="7"
              value={form.weeklyFrequencyDays}
              onChange={(e) => setField('weeklyFrequencyDays', e.target.value)}
              className={`${inputBaseClass} tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {L('Km médios/semana (4 sem)', 'Avg km/week (4 wks)', 'Km medios/semana (4 sem)')}
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={form.weeklyVolumeKm}
              onChange={(e) => setField('weeklyVolumeKm', e.target.value)}
              placeholder={L('Ex.: 25', 'e.g. 25', 'Ej.: 25')}
              className={`${inputBaseClass} tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {L('Horas médias/semana (4 sem)', 'Avg hours/week (4 wks)', 'Horas medias/semana (4 sem)')}
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={form.weeklyVolumeHours}
              onChange={(e) => setField('weeklyVolumeHours', e.target.value)}
              placeholder={L('Ex.: 4.5', 'e.g. 4.5', 'Ej.: 4.5')}
              className={`${inputBaseClass} tabular-nums`}
            />
          </div>
        </div>

        {/* Melhores marcas recentes de corrida */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
              {L('Melhores Marcas Recentes de Corrida', 'Recent Running PBs', 'Mejores Marcas Recientes de Carrera')} <span className="normal-case font-normal text-slate-400 dark:text-slate-500">({L('opcional', 'optional', 'opcional')})</span>
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {L(
                <>FTP, CSS e Zonas de FC são ajustados na aba <strong>Biometria, Limiares & Zonas</strong>.</>,
                <>FTP, CSS and HR Zones are configured under <strong>Biometrics, Thresholds & Zones</strong>.</>,
                <>FTP, CSS y Zonas de FC se ajustan en <strong>Biometría, Umbrales y Zonas</strong>.</>
              )}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Melhor 5 km', 'Best 5 km', 'Mejor 5 km')}</label>
              <input
                type="text"
                value={form.pr5k}
                onChange={(e) => setField('pr5k', e.target.value)}
                placeholder={L('Ex.: 22:00', 'e.g. 22:00', 'Ej.: 22:00')}
                className={`${inputBaseClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Melhor 10 km', 'Best 10 km', 'Mejor 10 km')}</label>
              <input
                type="text"
                value={form.pr10k}
                onChange={(e) => setField('pr10k', e.target.value)}
                placeholder={L('Ex.: 46:30', 'e.g. 46:30', 'Ej.: 46:30')}
                className={`${inputBaseClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Melhor 21,1 km', 'Best Half Marathon', 'Mejor 21,1 km')}</label>
              <input
                type="text"
                value={form.pr21k}
                onChange={(e) => setField('pr21k', e.target.value)}
                placeholder={L('Ex.: 1:42:00', 'e.g. 1:42:00', 'Ej.: 1:42:00')}
                className={`${inputBaseClass} tabular-nums`}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ==================== BLOCO 3: TRIAGEM CLÍNICA, LESÕES E SEGURANÇA (PAR-Q+) ==================== */}
      <section className="kinetic-card bg-white dark:bg-[#111827] p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-base sm:text-lg font-bold font-['Outfit'] text-[#111827] dark:text-white flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-rose-500 shrink-0" />
            <span>{L('Saúde, Lesões & Segurança Clínica (PAR-Q+)', 'Health, Injuries & Clinical Safety (PAR-Q+)', 'Salud, Lesiones y Seguridad Clínica (PAR-Q+)')}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {L('Protege suas articulações e sistema cardiovascular antes de liberar sessões intensas (Z4/Z5).', 'Protects your joints and cardiovascular system before unlocking intense sessions (Z4/Z5).', 'Protege tus articulaciones y sistema cardiovascular antes de habilitar sesiones intensas (Z4/Z5).')}
          </p>
        </div>

        {/* 3.1 Lesões últimos 12 meses */}
        <div className="bg-slate-50/80 dark:bg-[#1E293B] p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                {L('Lesões musculares ou articulares nos últimos 12 meses?', 'Muscle or joint injuries in the last 12 months?', '¿Lesiones musculares o articulares en los últimos 12 meses?')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {L('Ex.: joelho, canelite, fascite plantar, tendinite ou dor lombar.', 'e.g. knee, shin splints, plantar fasciitis, tendinitis, or lower back pain.', 'Ej.: rodilla, periostitis, fascitis plantar, tendinitis o dolor lumbar.')}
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
            <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-700">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddInjury}
                  className="min-h-[38px] px-3.5 py-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {L('Adicionar Lesão', 'Add Injury', 'Agregar Lesión')}
                </button>
              </div>
              {form.recentInjuries.map((inj, idx) => (
                <div key={inj.id || idx} className="bg-white dark:bg-[#0B1120] p-3 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                  <select
                    value={inj.type}
                    onChange={(e) => handleUpdateInjury(idx, 'type', e.target.value)}
                    className="sm:col-span-4 min-h-[44px] px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-xs font-semibold text-[#111827] dark:text-white"
                  >
                    {getInjuryTypes(L).map((typeOpt) => (
                      <option key={typeOpt.value} value={typeOpt.value}>
                        {typeOpt.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={inj.side}
                    onChange={(e) => handleUpdateInjury(idx, 'side', e.target.value)}
                    className="sm:col-span-3 min-h-[44px] px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-xs font-semibold text-[#111827] dark:text-white"
                  >
                    <option value="Esquerdo">{L('Lado Esquerdo', 'Left Side', 'Lado Izquierdo')}</option>
                    <option value="Direito">{L('Lado Direito', 'Right Side', 'Lado Derecho')}</option>
                    <option value="Bilateral">{L('Bilateral', 'Bilateral', 'Bilateral')}</option>
                    <option value="Central">{L('Central', 'Central', 'Central')}</option>
                  </select>
                  <select
                    value={inj.recoveryStatus}
                    onChange={(e) => handleUpdateInjury(idx, 'recoveryStatus', e.target.value)}
                    className="sm:col-span-4 min-h-[44px] px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-xs font-semibold text-[#111827] dark:text-white"
                  >
                    <option value="Recuperado">{L('Totalmente Recuperado', 'Fully Recovered', 'Totalmente Recuperado')}</option>
                    <option value="Em Reabilitação">{L('Em Reabilitação / Fisioterapia', 'In Rehab / Physical Therapy', 'En Rehabilitación / Fisioterapia')}</option>
                    <option value="Dor Ativa">{L('Com Dor Ativa', 'Active Pain', 'Con Dolor Activo')}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemoveInjury(idx)}
                    aria-label={L('Remover lesão', 'Remove injury', 'Eliminar lesión')}
                    className="sm:col-span-1 min-h-[40px] p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl justify-self-end cursor-pointer flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3.2 Dor atual + EVA */}
        <div className="bg-slate-50/80 dark:bg-[#1E293B] p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">{L('Sente alguma dor ou rigidez atualmente?', 'Currently feeling any pain or stiffness?', '¿Sientes algún dolor o rigidez actualmente?')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{L('Ao correr, pedalar, nadar ou realizar atividades diárias.', 'When running, cycling, swimming, or during daily activities.', 'Al correr, pedalear, nadar o realizar actividades diarias.')}</p>
            </div>
            <YesNoToggle value={form.hasCurrentDiscomfort} onChange={(v) => setField('hasCurrentDiscomfort', v)} />
          </div>

          {form.hasCurrentDiscomfort && (
            <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-700">
              <div className="bg-white dark:bg-[#0B1120] p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{L('Escala de dor (EVA 0–10)', 'Pain Scale (VAS 0–10)', 'Escala de dolor (EVA 0–10)')}</span>
                  <span className={`font-bold text-sm tabular-nums ${evaTone}`}>{evaScore} / 10</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={form.currentPainScoreEva}
                  onChange={(e) => setField('currentPainScoreEva', parseInt(e.target.value, 10))}
                  className="w-full accent-[#F97316] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500">
                  <span>{L('0 (Sem dor)', '0 (No pain)', '0 (Sin dolor)')}</span>
                  <span>{L('5 (Moderada)', '5 (Moderate)', '5 (Moderado)')}</span>
                  <span>{L('10 (Insuportável)', '10 (Unbearable)', '10 (Insoportable)')}</span>
                </div>
              </div>
              <textarea
                rows="2"
                value={form.currentDiscomfortDetails}
                onChange={(e) => setField('currentDiscomfortDetails', e.target.value)}
                placeholder={L('Onde dói e em qual movimento aparece...', 'Where it hurts and which movement triggers it...', 'Dónde duele y en qué movimiento aparece...')}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              />
            </div>
          )}
        </div>

        {/* 3.3 Condições Médicas & Sintomas em Esforço */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-50/80 dark:bg-[#1E293B] p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  {L('Condição cardiovascular, respiratória ou metabólica?', 'Cardiovascular, respiratory or metabolic condition?', '¿Condición cardiovascular, respiratoria o metabólica?')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{L('Ex.: pressão alta, asma, diabetes, arritmia.', 'e.g. high blood pressure, asthma, diabetes, arrhythmia.', 'Ej.: presión alta, asma, diabetes, arritmia.')}</p>
              </div>
              <YesNoToggle
                value={form.hasCardiacOrChronicCondition}
                onChange={(v) => setField('hasCardiacOrChronicCondition', v)}
                dangerOnYes
              />
            </div>

            {form.hasCardiacOrChronicCondition && (
              <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-700">
                <div className="flex flex-wrap gap-1.5">
                  {getCardiacTags(L).map((tag) => {
                    const active = parseTags(form.cardiacConditionsList).includes(tag.value);
                    return (
                      <button
                        key={tag.value}
                        type="button"
                        onClick={() => toggleTag('cardiacConditionsList', tag.value)}
                        className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={form.cardiacHistoryDetails}
                  onChange={(e) => setField('cardiacHistoryDetails', e.target.value)}
                  placeholder={L('Detalhes médicos ou restrições...', 'Medical details or restrictions...', 'Detalles médicos o restricciones...')}
                  className={inputBaseClass}
                />
              </div>
            )}
          </div>

          <div className="bg-slate-50/80 dark:bg-[#1E293B] p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  {L('Sintomas em esforço (dor no peito, tontura ou desmaio)?', 'Symptoms on exertion (chest pain, dizziness or fainting)?', '¿Síntomas en esfuerzo (dolor en pecho, mareo o desmayo)?')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{L('Triagem de segurança cardiovascular PAR-Q+.', 'PAR-Q+ cardiovascular safety screening.', 'Evaluación de seguridad cardiovascular PAR-Q+.')}</p>
              </div>
              <YesNoToggle
                value={form.hasExertionSymptoms}
                onChange={(v) => setField('hasExertionSymptoms', v)}
                dangerOnYes
              />
            </div>

            {form.hasExertionSymptoms && (
              <div className="space-y-2.5 pt-3 border-t border-rose-200 dark:border-rose-800/60">
                <div className="flex flex-wrap gap-1.5">
                  {getSymptomTags(L).map((tag) => {
                    const active = parseTags(form.exertionSymptomsList).includes(tag.value);
                    return (
                      <button
                        key={tag.value}
                        type="button"
                        onClick={() => toggleTag('exertionSymptomsList', tag.value)}
                        className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white dark:bg-[#0B1120] text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60 hover:bg-rose-50 dark:hover:bg-rose-950/50'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={form.exertionSymptomsDetails}
                  onChange={(e) => setField('exertionSymptomsDetails', e.target.value)}
                  placeholder={L('Quando ocorreu...', 'When did it happen...', 'Cuándo ocurrió...')}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white dark:bg-[#0B1120] border border-rose-300 dark:border-rose-800/70 rounded-xl text-base sm:text-sm text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            )}
          </div>
        </div>

        {/* 3.4 Histórico Familiar & Medicação / Betabloqueadores */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-50/80 dark:bg-[#1E293B] p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  {L('Histórico familiar cardíaco precoce?', 'Early family cardiac history?', '¿Antecedentes familiares cardíacos precoces?')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {L('Infarto ou morte súbita em parentes de 1º grau antes dos 50 anos.', 'Heart attack or sudden death in first-degree relatives under 50.', 'Infarto o muerte súbita en familiares de 1.er grado antes de los 50 años.')}
                </p>
              </div>
              <YesNoToggle
                value={form.hasFamilyCardiacHistory}
                onChange={(v) => setField('hasFamilyCardiacHistory', v)}
                dangerOnYes
              />
            </div>

            {form.hasFamilyCardiacHistory && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <input
                  type="text"
                  value={form.familyHistoryDetails}
                  onChange={(e) => setField('familyHistoryDetails', e.target.value)}
                  placeholder={L('Parentesco ou observações relevantes...', 'Relationship or relevant notes...', 'Parentesco u observaciones relevantes...')}
                  className={inputBaseClass}
                />
              </div>
            )}
          </div>

          <div className="bg-slate-50/80 dark:bg-[#1E293B] p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  {L('Uso contínuo de medicação ou betabloqueador?', 'Continuous medication or beta-blocker use?', '¿Uso continuo de medicación o betabloqueantes?')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {L('Betabloqueadores reduzem a FC; a IA ajusta os treinos por ritmo/watts/PSE.', 'Beta-blockers lower HR; AI adjusts workouts by pace/watts/RPE.', 'Los betabloqueantes reducen la FC; la IA ajusta por ritmo/vatios/RPE.')}
                </p>
              </div>
              <YesNoToggle
                value={form.usesContinuousMedication}
                onChange={(v) => {
                  setField('usesContinuousMedication', v);
                  if (!v) setField('usesBetaBlockers', false);
                }}
              />
            </div>

            {form.usesContinuousMedication && (
              <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {L('Inclui betabloqueador? (ex.: propranolol, atenolol, bisoprolol)', 'Includes beta-blocker? (e.g. propranolol, atenolol, bisoprolol)', '¿Incluye betabloqueante? (ej.: propranolol, atenolol, bisoprolol)')}
                  </span>
                  <YesNoToggle
                    value={form.usesBetaBlockers}
                    onChange={(v) => setField('usesBetaBlockers', v)}
                  />
                </div>
                <input
                  type="text"
                  value={form.continuousMedications}
                  onChange={(e) => setField('continuousMedications', e.target.value)}
                  placeholder={L('Nome da medicação contínua (opcional)...', 'Continuous medication name (optional)...', 'Nombre de la medicación continua (opcional)...')}
                  className={inputBaseClass}
                />
              </div>
            )}
          </div>
        </div>

        {/* 3.5 Liberação Médica + Termo de Responsabilidade */}
        <div
          ref={declarationRef}
          className="bg-orange-50/60 dark:bg-orange-950/30 p-4 rounded-2xl border border-orange-200 dark:border-orange-500/40 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">{L('Já possui liberação médica para treinos intensos?', 'Do you have medical clearance for intense workouts?', '¿Tienes autorización médica para entrenamientos intensos?')}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {L('Check-up cardiológico / liberação clínica para prática esportiva vigorosa.', 'Cardiac check-up / clinical clearance for vigorous sports.', 'Chequeo cardiológico / alta clínica para práctica deportiva vigorosa.')}
              </p>
            </div>
            <YesNoToggle
              value={form.hasMedicalClearance}
              onChange={(v) => setField('hasMedicalClearance', v)}
            />
          </div>

          <label className="flex items-start gap-2.5 pt-3 border-t border-orange-200/80 dark:border-orange-500/30 cursor-pointer">
            <input
              type="checkbox"
              checked={form.parqDeclarationAccepted}
              onChange={(e) => setField('parqDeclarationAccepted', e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[#F97316] shrink-0 cursor-pointer"
            />
            <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {L(
                <><strong>Termo de Responsabilidade & Recomendação Médica:</strong> Declaro que as informações acima são verdadeiras. Estou ciente de que é recomendada avaliação médica prévia antes de iniciar treinos intensos (Z4/Z5), especialmente se houver qualquer resposta positiva nesta triagem.</>,
                <><strong>Liability Waiver & Medical Recommendation:</strong> I declare that the information above is true. I acknowledge that prior medical evaluation is recommended before starting intense workouts (Z4/Z5), especially if any answer in this screening is affirmative.</>,
                <><strong>Término de Responsabilidad y Recomendación Médica:</strong> Declaro que la información anterior es verídica. Soy consciente de que se recomienda evaluación médica previa antes de entrenamientos intensos (Z4/Z5), especialmente ante respuestas positivas en este cuestionario.</>
              )}
            </span>
          </label>
        </div>
      </section>

      {/* Botão Salvar no rodapé (útil ao concluir preenchimento longo) */}
      <div className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] text-sm py-3 px-7 rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
        >
          <Check className="w-4 h-4 stroke-[3]" />
          <span>{saving ? L('Salvando...', 'Saving...', 'Guardando...') : L('Salvar Anamnese & Histórico Médico', 'Save Health Intake & Medical History', 'Guardar Anamnesis e Historial Médico')}</span>
        </button>
      </div>
    </form>
  );
}
