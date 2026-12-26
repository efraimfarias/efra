import React, { useState, useEffect, useMemo } from 'react';
import GoogleIcon, {
  Save,
  Heart,
  HeartPulse,
  Stethoscope,
  Activity,
  Calendar,
  AlertTriangle,
  Info,
  User,
  Ruler,
  Check,
  LogOut,
  X,
  Footprints,
  Bike,
  Waves,
  Zap
} from './GoogleIcon';
import AnamnesisView from './AnamnesisView';
import YesNoToggle, { parseTags, joinTags } from './YesNoToggle';
import GarminConnectPanel from './GarminConnectPanel';
import LanguageSelector from './LanguageSelector';
import ThemeToggle from './ThemeToggle';
import { useI18n } from '../i18n/I18nContext';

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

const getTerrainLabel = (value, L) => {
  switch (value) {
    case 'Rua / Asfalto':
      return L('Rua / Asfalto', 'Road / Asphalt', 'Calle / Asfalto');
    case 'Esteira':
      return L('Esteira', 'Treadmill', 'Cinta');
    case 'Trilha / Trail':
      return L('Trilha / Trail', 'Trail', 'Sendero / Trail');
    case 'Pista de Atletismo':
      return L('Pista de Atletismo', 'Running Track', 'Pista de Atletismo');
    default:
      return value;
  }
};

const getGpsDeviceLabel = (value, L) => {
  switch (value) {
    case 'Strava no Celular':
      return L('Strava no Celular', 'Strava on Phone', 'Strava en el Móvil');
    case 'Sem relógio GPS':
      return L('Sem relógio GPS', 'No GPS watch', 'Sin reloj GPS');
    default:
      return value;
  }
};

const getScheduleDayLabels = (dayCode, L) => {
  switch (dayCode) {
    case 'SEG':
      return { short: L('SEG', 'MON', 'LUN'), full: L('Segunda', 'Monday', 'Lunes') };
    case 'TER':
      return { short: L('TER', 'TUE', 'MAR'), full: L('Terça', 'Tuesday', 'Martes') };
    case 'QUA':
      return { short: L('QUA', 'WED', 'MIÉ'), full: L('Quarta', 'Wednesday', 'Miércoles') };
    case 'QUI':
      return { short: L('QUI', 'THU', 'JUE'), full: L('Quinta', 'Thursday', 'Jueves') };
    case 'SEX':
      return { short: L('SEX', 'FRI', 'VIE'), full: L('Sexta', 'Friday', 'Viernes') };
    case 'SAB':
      return { short: L('SAB', 'SAT', 'SÁB'), full: L('Sábado', 'Saturday', 'Sábado') };
    case 'DOM':
      return { short: L('DOM', 'SUN', 'DOM'), full: L('Domingo', 'Sunday', 'Domingo') };
    default:
      return { short: dayCode, full: dayCode };
  }
};

const getGenderLabel = (value, L) => {
  switch (value) {
    case 'Masculino':
      return L('Masculino', 'Male', 'Masculino');
    case 'Feminino':
      return L('Feminino', 'Female', 'Femenino');
    case 'Outro':
      return L('Outro', 'Other', 'Otro');
    default:
      return value;
  }
};

const computeAgeFromBirthDate = (birthDateStr, fallbackAge) => {
  if (!birthDateStr) return fallbackAge ?? '';
  const parts = birthDateStr.split('-');
  if (parts.length !== 3) return fallbackAge ?? '';
  const birth = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(birth.getTime())) return fallbackAge ?? '';
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
};

const formatDateBr = (isoDate) => {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const computeBmi = (weight, height, L) => {
  const w = parseFloat(weight);
  const h = parseFloat(height);
  if (!w || !h || h <= 0) return { value: null, label: '-' };
  const bmi = w / (h * h);
  let label = L('Peso normal', 'Normal weight', 'Peso normal');
  if (bmi < 18.5) label = L('Abaixo do peso', 'Underweight', 'Bajo peso');
  else if (bmi >= 25 && bmi < 30) label = L('Sobrepeso', 'Overweight', 'Sobrepeso');
  else if (bmi >= 30) label = L('Obesidade', 'Obesity', 'Obesidad');
  return { value: bmi.toFixed(1), label };
};

const parsePaceSec = (text) => {
  if (!text) return null;
  const match = String(text).match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (!match) return null;
  const total = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
  return total >= 120 && total <= 720 ? total : null;
};

const formatPaceSec = (sec) => {
  const s = Math.max(60, Math.round(sec));
  const min = Math.floor(s / 60);
  const rem = s % 60;
  return `${min}:${String(rem).padStart(2, '0')}`;
};

const buildCyclingPowerZones = (ftpRaw, L) => {
  const ftp = parseInt(ftpRaw, 10);
  if (Number.isNaN(ftp) || ftp < 50 || ftp > 700) return [];
  return [
    { zone: 'Z1', name: L('Recuperação', 'Recovery', 'Recuperación'), range: `≤ ${Math.round(ftp * 0.55)} W`, pct: '<55%', bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-transparent dark:border-slate-700' },
    { zone: 'Z2', name: L('Base Aeróbia', 'Aerobic Base', 'Base Aeróbica'), range: `${Math.round(ftp * 0.56)}–${Math.round(ftp * 0.75)} W`, pct: '56–75%', bg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60' },
    { zone: 'Z3', name: L('Tempo', 'Tempo', 'Tempo'), range: `${Math.round(ftp * 0.76)}–${Math.round(ftp * 0.90)} W`, pct: '76–90%', bg: 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60' },
    { zone: 'Z4', name: L('Limiar (FTP)', 'Threshold (FTP)', 'Umbral (FTP)'), range: `${Math.round(ftp * 0.91)}–${Math.round(ftp * 1.05)} W`, pct: '91–105%', bg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60' },
    { zone: 'Z5', name: L('VO2 Máx', 'VO2 Max', 'VO2 Máx'), range: `> ${Math.round(ftp * 1.05)} W`, pct: '>105%', bg: 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/60' }
  ];
};

const buildRunningPaceZones = (ltPaceText, L) => {
  const lt = parsePaceSec(ltPaceText);
  if (!lt) return [];
  return [
    { zone: 'Z1', name: L('Regenerativo', 'Recovery', 'Regenerativo'), range: `> ${formatPaceSec(lt + 70)} /km`, bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-transparent dark:border-slate-700' },
    { zone: 'Z2', name: L('Base Aeróbia', 'Aerobic Base', 'Base Aeróbica'), range: `${formatPaceSec(lt + 35)}–${formatPaceSec(lt + 69)} /km`, bg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60' },
    { zone: 'Z3', name: L('Ritmo / Tempo', 'Tempo', 'Ritmo / Tempo'), range: `${formatPaceSec(lt + 12)}–${formatPaceSec(lt + 34)} /km`, bg: 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60' },
    { zone: 'Z4', name: L('Limiar', 'Threshold', 'Umbral'), range: `${formatPaceSec(lt - 3)}–${formatPaceSec(lt + 11)} /km`, bg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60' },
    { zone: 'Z5', name: L('Tiros / VO2', 'Intervals / VO2', 'Series / VO2'), range: `≤ ${formatPaceSec(lt - 4)} /km`, bg: 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/60' }
  ];
};

export default function AthleteSettingsView({ athleteId = 1, athleteData = null, onAthleteUpdated, onWorkoutsSynced, onLogout, initialTab = 'profile' }) {
  const { t, L } = useI18n();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState('');
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [avatarDraft, setAvatarDraft] = useState('');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [zonesCalcNote, setZonesCalcNote] = useState('');

  const [athleteForm, setAthleteForm] = useState({
    name: '',
    email: '',
    role: 'ATLETA PRO - ONLINE',
    birthDate: '',
    age: '',
    gender: 'Masculino',
    height: '1.80',
    weight: '68.0',
    targetWeightKg: '',
    phone: '',
    city: '',
    state: '',
    country: 'Brasil',
    dominantSide: 'Destro',
    uniformSize: 'M',
    category: '',
    licenseNumber: '',
    qualificationTag: '',
    club: '',
    coachName: '',
    stravaUrl: '',
    bio: '',
    avatarUrl: ''
  });

  const [bioForm, setBioForm] = useState({
    vo2Max: '58.4',
    vo2MaxClassification: 'Elite Amador (Percentil 95 Faixa Etária)',
    restingHeartRate: '46',
    maxHeartRate: '188',
    hrClinicalNotes: 'Bradicardia sinusal atlética fisiológica',
    lactateThresholdPace: '3:55 min/km',
    lactateThresholdWatts: '310',
    lactateThresholdHr: '172',
    ftpCycling: '265',
    cssSwimPace: '1:38 / 100m',
    bodyFatPercentage: '8.4',
    muscleMassKg: '36.2',
    z1MaxBpm: '129',
    z2MinBpm: '130',
    z2MaxBpm: '144',
    z3MinBpm: '145',
    z3MaxBpm: '159',
    z4MinBpm: '160',
    z4MaxBpm: '171',
    z5MinBpm: '172',
    z5MaxBpm: '188'
  });

  useEffect(() => {
    const a = athleteData?.athlete;
    if (a) {
      setAthleteForm({
        name: a.name || '',
        email: a.email || '',
        role: a.role || 'ATLETA PRO - ONLINE',
        birthDate: a.birthDate || '',
        age: a.age != null ? String(a.age) : '',
        gender: a.gender || 'Masculino',
        height: a.height != null ? String(a.height) : '',
        weight: a.weight != null ? String(a.weight) : '',
        targetWeightKg: a.targetWeightKg != null ? String(a.targetWeightKg) : '',
        phone: a.phone || '',
        city: a.city || '',
        state: a.state || '',
        country: a.country || 'Brasil',
        dominantSide: a.dominantSide || 'Destro',
        uniformSize: a.uniformSize || 'M',
        category: a.category || '',
        licenseNumber: a.licenseNumber || '',
        qualificationTag: a.qualificationTag || '',
        club: a.club || '',
        coachName: a.coachName || '',
        stravaUrl: a.stravaUrl || '',
        bio: a.bio || '',
        avatarUrl: a.avatarUrl || ''
      });
    }

    const b = athleteData?.biometrics;
    if (b) {
      setBioForm({
        vo2Max: b.vo2Max != null ? String(b.vo2Max) : '',
        vo2MaxClassification: b.vo2MaxClassification || '',
        restingHeartRate: b.restingHeartRate != null ? String(b.restingHeartRate) : '',
        maxHeartRate: b.maxHeartRate != null ? String(b.maxHeartRate) : '',
        hrClinicalNotes: b.hrClinicalNotes || '',
        lactateThresholdPace: b.lactateThresholdPace || '',
        lactateThresholdWatts: b.lactateThresholdWatts != null ? String(b.lactateThresholdWatts) : '',
        lactateThresholdHr: b.lactateThresholdHr != null ? String(b.lactateThresholdHr) : '',
        ftpCycling: b.ftpCycling != null ? String(b.ftpCycling) : '',
        cssSwimPace: b.cssSwimPace || '',
        bodyFatPercentage: b.bodyFatPercentage != null ? String(b.bodyFatPercentage) : '',
        muscleMassKg: b.muscleMassKg != null ? String(b.muscleMassKg) : '',
        z1MaxBpm: b.z1MaxBpm != null ? String(b.z1MaxBpm) : '129',
        z2MinBpm: b.z2MinBpm != null ? String(b.z2MinBpm) : '130',
        z2MaxBpm: b.z2MaxBpm != null ? String(b.z2MaxBpm) : '144',
        z3MinBpm: b.z3MinBpm != null ? String(b.z3MinBpm) : '145',
        z3MaxBpm: b.z3MaxBpm != null ? String(b.z3MaxBpm) : '159',
        z4MinBpm: b.z4MinBpm != null ? String(b.z4MinBpm) : '160',
        z4MaxBpm: b.z4MaxBpm != null ? String(b.z4MaxBpm) : '171',
        z5MinBpm: b.z5MinBpm != null ? String(b.z5MinBpm) : '172',
        z5MaxBpm: b.z5MaxBpm != null ? String(b.z5MaxBpm) : '188'
      });
    }
  }, [athleteData]);

  const [routineLoaded, setRoutineLoaded] = useState(false);
  const [routineForm, setRoutineForm] = useState({
    weeklySchedule: DEFAULT_WEEKLY_SCHEDULE,
    runTerrains: 'Rua / Asfalto',
    hasPoolAccess: true,
    hasGymAccess: true,
    hasBikeOrTrainer: true,
    gpsDeviceBrand: 'Garmin',
    avgSleepHours: 7.5,
    dailyStressLevel: 'Moderado'
  });

  useEffect(() => {
    let active = true;
    setRoutineLoaded(false);
    fetch(`/api/athletes/${athleteId}/anamnesis`, { credentials: 'include' })
      .then((res) => {
        if (res.status === 401) {
          onAthleteUpdated?.();
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (!active || !data) return;
        let parsedSchedule = DEFAULT_WEEKLY_SCHEDULE;
        try {
          if (data.weeklyScheduleJson) {
            const arr = JSON.parse(data.weeklyScheduleJson);
            if (Array.isArray(arr) && arr.length === 7) parsedSchedule = arr;
          }
        } catch {
          parsedSchedule = DEFAULT_WEEKLY_SCHEDULE;
        }
        setRoutineForm({
          weeklySchedule: parsedSchedule,
          runTerrains: data.runTerrains || 'Rua / Asfalto',
          hasPoolAccess: data.hasPoolAccess ?? true,
          hasGymAccess: data.hasGymAccess ?? true,
          hasBikeOrTrainer: data.hasBikeOrTrainer ?? true,
          gpsDeviceBrand: data.gpsDeviceBrand || 'Garmin',
          avgSleepHours: data.avgSleepHours ?? 7.5,
          dailyStressLevel: data.dailyStressLevel || 'Moderado'
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setRoutineLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [athleteId]);

  const setField = (key, val) => {
    setAthleteForm(prev => ({ ...prev, [key]: val }));
  };

  const setBioField = (key, val) => {
    setBioForm(prev => ({ ...prev, [key]: val }));
  };

  const setRoutineField = (key, val) => {
    setRoutineForm(prev => ({ ...prev, [key]: val }));
  };

  const toggleRoutineTerrain = (terrain) => {
    const current = parseTags(routineForm.runTerrains);
    const next = current.includes(terrain)
      ? current.filter((item) => item !== terrain)
      : [...current, terrain];
    setRoutineField('runTerrains', joinTags(next));
  };

  const handleToggleDaySchedule = (idx) => {
    setRoutineForm(prev => ({
      ...prev,
      weeklySchedule: prev.weeklySchedule.map((d, i) => (i === idx ? { ...d, available: !d.available } : d))
    }));
  };

  const handleChangeDayMinutes = (idx, mins) => {
    setRoutineForm(prev => ({
      ...prev,
      weeklySchedule: prev.weeklySchedule.map((d, i) => (i === idx ? { ...d, minutes: Number(mins) } : d))
    }));
  };

  const scheduleSummary = useMemo(() => {
    const avail = routineForm.weeklySchedule.filter((d) => d.available);
    const totalMin = avail.reduce((sum, d) => sum + Number(d.minutes || 0), 0);
    return {
      daysCount: avail.length,
      totalHours: (totalMin / 60).toFixed(1)
    };
  }, [routineForm.weeklySchedule]);

  const calculatedAge = useMemo(
    () => computeAgeFromBirthDate(athleteForm.birthDate, athleteForm.age),
    [athleteForm.birthDate, athleteForm.age]
  );

  const bmi = useMemo(
    () => computeBmi(athleteForm.weight, athleteForm.height, L),
    [athleteForm.weight, athleteForm.height, L]
  );

  const wattsPerKg = useMemo(() => {
    const ftp = parseFloat(bioForm.ftpCycling);
    const w = parseFloat(athleteForm.weight);
    if (!ftp || !w || w <= 0) return null;
    return (ftp / w).toFixed(2);
  }, [bioForm.ftpCycling, athleteForm.weight]);

  const hrReserve = useMemo(() => {
    const maxHr = parseInt(bioForm.maxHeartRate, 10);
    const restHr = parseInt(bioForm.restingHeartRate, 10);
    if (Number.isNaN(maxHr) || Number.isNaN(restHr) || maxHr <= restHr + 20) return null;
    return maxHr - restHr;
  }, [bioForm.maxHeartRate, bioForm.restingHeartRate]);

  const ftpZones = useMemo(() => buildCyclingPowerZones(bioForm.ftpCycling, L), [bioForm.ftpCycling, L]);
  const runPaceZones = useMemo(() => buildRunningPaceZones(bioForm.lactateThresholdPace, L), [bioForm.lactateThresholdPace, L]);

  const hrZoneIssue = useMemo(() => {
    const nums = [
      bioForm.z1MaxBpm,
      bioForm.z2MinBpm,
      bioForm.z2MaxBpm,
      bioForm.z3MinBpm,
      bioForm.z3MaxBpm,
      bioForm.z4MinBpm,
      bioForm.z4MaxBpm,
      bioForm.z5MinBpm,
      bioForm.z5MaxBpm
    ].map((v) => parseInt(v, 10));
    if (nums.some((n) => Number.isNaN(n))) return false;
    const [z1Max, z2Min, z2Max, z3Min, z3Max, z4Min, z4Max, z5Min, z5Max] = nums;
    if (z2Min >= z2Max || z3Min >= z3Max || z4Min >= z4Max || z5Min >= z5Max) {
      return L(
        'O limite mínimo de alguma zona está maior ou igual ao máximo.',
        'The minimum limit of a zone is greater than or equal to the maximum.',
        'El límite mínimo de alguna zona es mayor o igual al máximo.'
      );
    }
    if (z2Min <= z1Max || z3Min <= z2Max || z4Min <= z3Max || z5Min <= z4Max) {
      return L(
        'Há sobreposição entre faixas de FC. Ajuste os limites ou clique em "Calcular pelas FCs".',
        'There is overlap between HR zones. Adjust limits or click "Calculate from HR".',
        'Hay superposición entre zonas de FC. Ajusta los límites o haz clic en "Calcular por FC".'
      );
    }
    if (z2Min > z1Max + 2 || z3Min > z2Max + 2 || z4Min > z3Max + 2 || z5Min > z4Max + 2) {
      return L(
        'Há uma lacuna de bpm entre algumas zonas consecutivas.',
        'There is a bpm gap between some consecutive zones.',
        'Hay una brecha de bpm entre algunas zonas consecutivas.'
      );
    }
    return false;
  }, [
    L,
    bioForm.z1MaxBpm,
    bioForm.z2MinBpm,
    bioForm.z2MaxBpm,
    bioForm.z3MinBpm,
    bioForm.z3MaxBpm,
    bioForm.z4MinBpm,
    bioForm.z4MaxBpm,
    bioForm.z5MinBpm,
    bioForm.z5MaxBpm
  ]);

  const handleCalculateHrZones = () => {
    const maxHr = parseInt(bioForm.maxHeartRate, 10);
    const restHr = parseInt(bioForm.restingHeartRate, 10);
    if (Number.isNaN(maxHr) || maxHr < 100 || maxHr > 240) {
      setZonesCalcNote(
        L(
          'Informe sua FC Máxima (100 a 240 bpm) para calcular as zonas.',
          'Enter your Max HR (100 to 240 bpm) to calculate zones.',
          'Ingresa tu FC Máxima (100 a 240 bpm) para calcular las zonas.'
        )
      );
      return;
    }

    const useKarvonen = !Number.isNaN(restHr) && restHr >= 30 && restHr < maxHr - 30;
    const pctBpm = (pct) =>
      useKarvonen ? Math.round(restHr + pct * (maxHr - restHr)) : Math.round(pct * maxHr);

    const z1Max = pctBpm(useKarvonen ? 0.6 : 0.68);
    const z2Max = pctBpm(useKarvonen ? 0.7 : 0.77);
    const z3Max = pctBpm(useKarvonen ? 0.8 : 0.85);
    const z4Max = pctBpm(useKarvonen ? 0.9 : 0.92);

    setBioForm((prev) => ({
      ...prev,
      z1MaxBpm: String(z1Max),
      z2MinBpm: String(z1Max + 1),
      z2MaxBpm: String(z2Max),
      z3MinBpm: String(z2Max + 1),
      z3MaxBpm: String(z3Max),
      z4MinBpm: String(z3Max + 1),
      z4MaxBpm: String(z4Max),
      z5MinBpm: String(z4Max + 1),
      z5MaxBpm: String(maxHr)
    }));
    setZonesCalcNote(
      useKarvonen
        ? L(
            `Zonas calculadas por Karvonen (FC Repouso ${restHr} + FC Máx ${maxHr}). Clique em Salvar para gravar.`,
            `Zones calculated via Karvonen (Resting HR ${restHr} + Max HR ${maxHr}). Click Save to apply.`,
            `Zonas calculadas por Karvonen (FC Reposo ${restHr} + FC Máx ${maxHr}). Haz clic en Guardar.`
          )
        : L(
            `Zonas calculadas por % da FC Máxima (${maxHr} bpm). Clique em Salvar para gravar.`,
            `Zones calculated by % of Max HR (${maxHr} bpm). Click Save to apply.`,
            `Zonas calculadas por % de FC Máxima (${maxHr} bpm). Haz clic en Guardar.`
          )
    );
  };

  const buildAthletePayload = (avatarOverride) => ({
    name: athleteForm.name,
    email: athleteForm.email,
    role: athleteForm.role,
    birthDate: athleteForm.birthDate || null,
    age: calculatedAge !== '' ? Number(calculatedAge) : null,
    gender: athleteForm.gender || null,
    height: athleteForm.height !== '' ? parseFloat(athleteForm.height) : null,
    weight: athleteForm.weight !== '' ? parseFloat(athleteForm.weight) : null,
    targetWeightKg: athleteForm.targetWeightKg !== '' ? parseFloat(athleteForm.targetWeightKg) : null,
    phone: athleteForm.phone || null,
    city: athleteForm.city || null,
    state: athleteForm.state || null,
    country: athleteForm.country || null,
    dominantSide: athleteForm.dominantSide || null,
    uniformSize: athleteForm.uniformSize || null,
    category: athleteForm.category || null,
    licenseNumber: athleteForm.licenseNumber || null,
    qualificationTag: athleteForm.qualificationTag || null,
    club: athleteForm.club || null,
    coachName: athleteForm.coachName || null,
    stravaUrl: athleteForm.stravaUrl || null,
    bio: athleteForm.bio || null,
    avatarUrl: (avatarOverride !== undefined ? avatarOverride : athleteForm.avatarUrl) || null
  });

  const handleOpenAvatarModal = () => {
    setAvatarDraft(athleteForm.avatarUrl || '');
    setAvatarModalOpen(true);
  };

  const handleSaveAvatar = async (nextUrl) => {
    const cleanUrl = (nextUrl ?? avatarDraft).trim();
    setSavingAvatar(true);
    setError('');
    try {
      const res = await fetch(`/api/athletes/${athleteId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(buildAthletePayload(cleanUrl))
      });
      if (res.status === 401) {
        await onAthleteUpdated?.();
        throw new Error(L('Sessão expirada (401). Faça login novamente para salvar.', 'Session expired (401). Sign in again to save.', 'Sesión expirada (401). Inicia sesión nuevamente para guardar.'));
      }
      if (!res.ok) {
        throw new Error(L(`Erro ao atualizar foto (${res.status})`, `Error updating photo (${res.status})`, `Error al actualizar la foto (${res.status})`));
      }
      setField('avatarUrl', cleanUrl);
      setAvatarModalOpen(false);
      await onAthleteUpdated?.();
    } catch (err) {
      setError(err.message || L('Falha ao atualizar foto do perfil.', 'Failed to update profile photo.', 'Error al actualizar la foto de perfil.'));
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSavedSuccess(false);

    const athletePayload = buildAthletePayload();

    const bioPayload = {
      vo2Max: bioForm.vo2Max !== '' ? parseFloat(bioForm.vo2Max) : null,
      vo2MaxClassification: bioForm.vo2MaxClassification || null,
      restingHeartRate: bioForm.restingHeartRate !== '' ? parseInt(bioForm.restingHeartRate, 10) : null,
      maxHeartRate: bioForm.maxHeartRate !== '' ? parseInt(bioForm.maxHeartRate, 10) : null,
      hrClinicalNotes: bioForm.hrClinicalNotes || null,
      lactateThresholdPace: bioForm.lactateThresholdPace || null,
      lactateThresholdWatts: bioForm.lactateThresholdWatts !== '' ? parseInt(bioForm.lactateThresholdWatts, 10) : null,
      lactateThresholdHr: bioForm.lactateThresholdHr !== '' ? parseInt(bioForm.lactateThresholdHr, 10) : null,
      ftpCycling: bioForm.ftpCycling !== '' ? parseInt(bioForm.ftpCycling, 10) : null,
      ftpWattsPerKg: wattsPerKg ? parseFloat(wattsPerKg) : null,
      cssSwimPace: bioForm.cssSwimPace || null,
      bodyFatPercentage: bioForm.bodyFatPercentage !== '' ? parseFloat(bioForm.bodyFatPercentage) : null,
      muscleMassKg: bioForm.muscleMassKg !== '' ? parseFloat(bioForm.muscleMassKg) : null,
      z1MaxBpm: bioForm.z1MaxBpm !== '' ? parseInt(bioForm.z1MaxBpm, 10) : null,
      z2MinBpm: bioForm.z2MinBpm !== '' ? parseInt(bioForm.z2MinBpm, 10) : null,
      z2MaxBpm: bioForm.z2MaxBpm !== '' ? parseInt(bioForm.z2MaxBpm, 10) : null,
      z3MinBpm: bioForm.z3MinBpm !== '' ? parseInt(bioForm.z3MinBpm, 10) : null,
      z3MaxBpm: bioForm.z3MaxBpm !== '' ? parseInt(bioForm.z3MaxBpm, 10) : null,
      z4MinBpm: bioForm.z4MinBpm !== '' ? parseInt(bioForm.z4MinBpm, 10) : null,
      z4MaxBpm: bioForm.z4MaxBpm !== '' ? parseInt(bioForm.z4MaxBpm, 10) : null,
      z5MinBpm: bioForm.z5MinBpm !== '' ? parseInt(bioForm.z5MinBpm, 10) : null,
      z5MaxBpm: bioForm.z5MaxBpm !== '' ? parseInt(bioForm.z5MaxBpm, 10) : null
    };

    const routinePayload = {
      weeklyScheduleJson: JSON.stringify(routineForm.weeklySchedule),
      runTerrains: routineForm.runTerrains || null,
      hasPoolAccess: Boolean(routineForm.hasPoolAccess),
      hasGymAccess: Boolean(routineForm.hasGymAccess),
      hasBikeOrTrainer: Boolean(routineForm.hasBikeOrTrainer),
      gpsDeviceBrand: routineForm.gpsDeviceBrand || null,
      avgSleepHours: routineForm.avgSleepHours !== '' ? parseFloat(routineForm.avgSleepHours) : null,
      dailyStressLevel: routineForm.dailyStressLevel || null
    };

    try {
      const requests = [
        fetch(`/api/athletes/${athleteId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(athletePayload)
        }),
        fetch(`/api/athletes/${athleteId}/biometrics`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(bioPayload)
        })
      ];

      if (routineLoaded || activeTab === 'availability') {
        requests.push(
          fetch(`/api/athletes/${athleteId}/routine`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(routinePayload)
          })
        );
      }

      const [athRes, bioRes, routineRes] = await Promise.all(requests);

      if ([athRes, bioRes, routineRes].some((res) => res && res.status === 401)) {
        await onAthleteUpdated?.();
        throw new Error(L('Sessão expirada (401). Faça login novamente para salvar.', 'Session expired (401). Sign in again to save.', 'Sesión expirada (401). Inicia sesión nuevamente para guardar.'));
      }
      if (!athRes.ok) {
        throw new Error(L(`Erro ao salvar perfil (${athRes.status})`, `Error saving profile (${athRes.status})`, `Error al guardar el perfil (${athRes.status})`));
      }
      if (!bioRes.ok) {
        throw new Error(L(`Erro ao salvar biometria (${bioRes.status})`, `Error saving biometrics (${bioRes.status})`, `Error al guardar biometría (${bioRes.status})`));
      }
      if (routineRes && !routineRes.ok) {
        throw new Error(L(`Erro ao salvar rotina e disponibilidade (${routineRes.status})`, `Error saving routine and availability (${routineRes.status})`, `Error al guardar rutina y disponibilidad (${routineRes.status})`));
      }

      setSavedSuccess(true);
      await onAthleteUpdated?.();
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setError(err.message || L('Falha ao salvar dados do atleta.', 'Failed to save athlete data.', 'Error al guardar los datos del atleta.'));
    } finally {
      setSaving(false);
    }
  };

  const availabilityList = athleteData?.availability || [];

  const primaryHeaderItems = [
    athleteForm.gender?.trim() ? <span key="gender">{getGenderLabel(athleteForm.gender.trim(), L)}</span> : null,
    calculatedAge !== '' ? (
      <span key="age">
        {calculatedAge} {L('anos', 'yrs', 'años')}
        {athleteForm.birthDate ? ` (${formatDateBr(athleteForm.birthDate)})` : ''}
      </span>
    ) : null,
    athleteForm.height ? <span key="height">{`${Number(athleteForm.height).toFixed(2)}m`}</span> : null,
    athleteForm.weight ? <span key="weight">{`${Number(athleteForm.weight).toFixed(1)} kg`}</span> : null,
    bmi.value ? (
      <span key="bmi" className="text-[#C2410C] dark:text-orange-400 font-bold">
        {L('IMC', 'BMI', 'IMC')}: {bmi.value} ({bmi.label})
      </span>
    ) : null
  ].filter(Boolean);

  const cityState = [athleteForm.city?.trim(), athleteForm.state?.trim()].filter(Boolean).join('/');
  const country = athleteForm.country?.trim();
  const locationLabel = cityState
    ? (country ? `${cityState} (${country})` : cityState)
    : country;

  const secondaryHeaderItems = [
    locationLabel ? <span key="location">{locationLabel}</span> : null
  ].filter(Boolean);

  const renderDotSeparated = (items) =>
    items.map((item, idx) => (
      <React.Fragment key={item.key || idx}>
        {idx > 0 && <span>•</span>}
        {item}
      </React.Fragment>
    ));

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-3 sm:py-5 space-y-3.5 sm:space-y-5 font-sans">

      {/* 1. Athlete Header Banner */}
      <div className="kinetic-card p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 sm:gap-6">
        <div className="flex items-start sm:items-center gap-3 sm:gap-4 w-full lg:w-auto">
          <button
            type="button"
            onClick={handleOpenAvatarModal}
            className="relative shrink-0 group cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-[#F97316]"
            title={L('Alterar foto de perfil', 'Change profile photo', 'Cambiar foto de perfil')}
            aria-label={L('Alterar foto de perfil', 'Change profile photo', 'Cambiar foto de perfil')}
          >
            <img
              src={athleteForm.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=140&q=80'}
              alt={athleteForm.name || L('Atleta', 'Athlete', 'Atleta')}
              className="w-14 h-14 sm:w-18 sm:h-18 rounded-full object-cover border-2 border-[#F97316] group-hover:opacity-90 transition"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 bg-[#111827] dark:bg-[#1E293B] group-hover:bg-[#F97316] text-white rounded-full ring-2 ring-white dark:ring-[#111827] flex items-center justify-center shadow-sm transition">
              <GoogleIcon name="photo_camera" className="w-3.5 h-3.5" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {athleteForm.name || L('Atleta EFRA', 'EFRA Athlete', 'Atleta EFRA')}
              </h1>
            </div>

            {primaryHeaderItems.length > 0 && (
              <div className="text-xs text-slate-500 dark:text-slate-400 font-sans tabular-nums mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {renderDotSeparated(primaryHeaderItems)}
              </div>
            )}

            {secondaryHeaderItems.length > 0 && (
              <div className="text-xs text-slate-600 dark:text-slate-300 font-sans tabular-nums mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {renderDotSeparated(secondaryHeaderItems)}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
          {/* Preferência de Tema, Idioma & Sair da Conta (acessíveis no mobile) */}
          <div className="flex items-center justify-between sm:justify-start gap-2 md:hidden bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5">
            <div className="flex items-center gap-2">
              <LanguageSelector variant="light" />
              <ThemeToggle variant="surface" showLabel />
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 active:bg-rose-100 flex items-center gap-1.5 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('nav.logout')}</span>
              </button>
            )}
          </div>

          {activeTab !== 'medical' && activeTab !== 'sensors' && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="w-full lg:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] text-xs py-2.5 px-5 rounded-xl transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <span className="animate-spin">⟳</span>
                  <span>{L('Salvando...', 'Saving...', 'Guardando...')}</span>
                </>
              ) : savedSuccess ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>{L('Salvo com Sucesso!', 'Saved Successfully!', '¡Guardado con éxito!')}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{L('Salvar Alterações', 'Save Changes', 'Guardar Cambios')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Sub-tab Navigation (Mobile: 5 abas visíveis com ícone + rótulo curto; Desktop: barra horizontal completa) */}
      {(() => {
        const tabs = [
          {
            id: 'profile',
            label: t('settings.tabProfile'),
            shortLabel: L('Perfil', 'Profile', 'Perfil'),
            icon: <User className="w-4 h-4 shrink-0" />
          },
          {
            id: 'biometrics',
            label: t('settings.tabBiometrics'),
            shortLabel: L('Zonas', 'Zones', 'Zonas'),
            icon: <HeartPulse className="w-4 h-4 shrink-0" />
          },
          {
            id: 'medical',
            label: t('settings.tabMedical'),
            shortLabel: L('Saúde', 'Health', 'Salud'),
            icon: <Stethoscope className="w-4 h-4 shrink-0" />
          },
          {
            id: 'availability',
            label: t('settings.tabAvailability'),
            shortLabel: L('Agenda', 'Schedule', 'Agenda'),
            icon: <Calendar className="w-4 h-4 shrink-0" />
          },
          {
            id: 'sensors',
            label: t('settings.tabDevices'),
            shortLabel: 'Garmin',
            icon: <GoogleIcon name="watch" className="w-4 h-4 shrink-0" />
          }
        ];

        return (
          <>
            {/* Mobile (< 768px): 5 abas distribuídas igualmente, 100% visíveis sem corte */}
            <div
              className="md:hidden grid grid-cols-5 gap-1 bg-white dark:bg-[#111827] p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs select-none"
              style={{ WebkitTapHighlightColor: 'transparent' }}
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[52px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                      isActive
                        ? 'bg-[#111827] dark:bg-[#F97316] text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className={isActive ? 'text-[#F97316] dark:text-white' : 'text-slate-400 dark:text-slate-500'}>
                      {tab.icon}
                    </span>
                    <span className="text-[11px] font-sans font-semibold leading-none truncate max-w-full">
                      {tab.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Desktop (>= 768px) */}
            <div className="hidden md:flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 text-xs font-sans font-semibold">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2.5 rounded-xl transition whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#111827] dark:bg-[#1E293B] text-[#F97316] shadow-sm border border-transparent dark:border-[#F97316]/40'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        );
      })()}

      {/* 3. Tab Contents */}
      {activeTab === 'medical' ? (
        <AnamnesisView athleteId={athleteId} athleteData={athleteData} onSaved={onAthleteUpdated} embedded={true} />
      ) : activeTab === 'profile' ? (
        <div className="space-y-4 sm:space-y-6">
            {/* Preferência de Aparência (Tema Claro / Escuro) */}
            <div className="kinetic-card p-4 sm:p-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-[#F97316] flex items-center justify-center shrink-0">
                  <GoogleIcon name="contrast" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base font-['Outfit'] text-[#111827] dark:text-white">
                    {L('Aparência & Tema da Interface', 'Appearance & Interface Theme', 'Apariencia y Tema de Interfaz')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {L('Alterne entre o modo claro e o Dark Slate moderno a qualquer momento.', 'Switch between Light mode and modern Dark Slate anytime.', 'Alterna entre modo claro y Dark Slate moderno en cualquier momento.')}
                  </p>
                </div>
              </div>
              <ThemeToggle variant="surface" showLabel />
            </div>

            {/* Card A: Dados Pessoais & Contato */}
            <div className="kinetic-card p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="w-5 h-5 text-[#F97316] shrink-0" />
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827] dark:text-white truncate">
                    {L('Dados Pessoais & Contato', 'Personal Data & Contact', 'Datos Personales y Contacto')}
                  </h3>
                </div>
                <span className="hidden sm:inline text-[11px] font-sans font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                  {L('Identificação Civil', 'Personal Info', 'Identificación')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 font-sans">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Nome Completo *', 'Full Name *', 'Nombre Completo *')}</label>
                  <input
                    type="text"
                    value={athleteForm.name}
                    onChange={(e) => setField('name', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Sexo / Gênero', 'Gender', 'Sexo / Género')}</label>
                  <select
                    value={athleteForm.gender}
                    onChange={(e) => setField('gender', e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  >
                    <option value="Masculino">{L('Masculino', 'Male', 'Masculino')}</option>
                    <option value="Feminino">{L('Feminino', 'Female', 'Femenino')}</option>
                    <option value="Outro">{L('Outro / Prefiro não informar', 'Other / Prefer not to say', 'Otro / Prefiero no decir')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Data de Nascimento', 'Date of Birth', 'Fecha de Nacimiento')}</label>
                  <input
                    type="date"
                    value={athleteForm.birthDate}
                    onChange={(e) => setField('birthDate', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Idade (Calculada)', 'Age (Calculated)', 'Edad (Calculada)')}</label>
                  <input
                    type="text"
                    readOnly
                    value={calculatedAge !== '' ? `${calculatedAge} ${L('anos', 'yrs', 'años')}` : '-'}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-slate-600 dark:text-slate-300"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Telefone / WhatsApp', 'Phone / WhatsApp', 'Teléfono / WhatsApp')}</label>
                  <input
                    type="text"
                    value={athleteForm.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    placeholder="(45) 99999-0000"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('E-mail', 'Email', 'Correo electrónico')}</label>
                  <input
                    type="email"
                    value={athleteForm.email}
                    onChange={(e) => setField('email', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Cidade', 'City', 'Ciudad')}</label>
                  <input
                    type="text"
                    value={athleteForm.city}
                    onChange={(e) => setField('city', e.target.value)}
                    placeholder="Cascavel"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Estado / UF', 'State / Province', 'Estado / Provincia')}</label>
                  <input
                    type="text"
                    value={athleteForm.state}
                    onChange={(e) => setField('state', e.target.value)}
                    placeholder="PR"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('País', 'Country', 'País')}</label>
                  <input
                    type="text"
                    value={athleteForm.country}
                    onChange={(e) => setField('country', e.target.value)}
                    placeholder={L('Brasil', 'Brazil', 'Brasil')}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>
              </div>
            </div>

            {/* Card B: Antropometria & Medidas Físicas */}
            <div className="kinetic-card p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Ruler className="w-5 h-5 text-[#06B6D4] shrink-0" />
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827] dark:text-white">
                    {L('Antropometria & Medidas Físicas', 'Anthropometry & Body Measurements', 'Antropometría y Medidas Físicas')}
                  </h3>
                </div>
                {bmi.value && (
                  <span className="bg-orange-100 dark:bg-orange-500/20 text-[#C2410C] dark:text-orange-300 border border-orange-200 dark:border-orange-500/40 text-xs font-sans tabular-nums font-semibold px-2.5 py-0.5 rounded-lg">
                    {L('IMC', 'BMI', 'IMC')}: {bmi.value} • {bmi.label}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 font-sans">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Altura (m)', 'Height (m)', 'Altura (m)')}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1.0"
                    max="2.5"
                    value={athleteForm.height}
                    onChange={(e) => setField('height', e.target.value)}
                    placeholder="1.80"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Peso Atual (kg)', 'Current Weight (kg)', 'Peso Actual (kg)')}</label>
                  <input
                    type="number"
                    step="0.1"
                    min="30"
                    max="250"
                    value={athleteForm.weight}
                    onChange={(e) => setField('weight', e.target.value)}
                    placeholder="68.0"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Peso Meta (kg)', 'Target Weight (kg)', 'Peso Objetivo (kg)')}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={athleteForm.targetWeightKg}
                    onChange={(e) => setField('targetWeightKg', e.target.value)}
                    placeholder="67.0"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#C2410C] dark:text-orange-400 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Lateralidade', 'Dominant Side', 'Lateralidad')}</label>
                  <select
                    value={athleteForm.dominantSide}
                    onChange={(e) => setField('dominantSide', e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  >
                    <option value="Destro">{L('Destro', 'Right-handed', 'Diestro')}</option>
                    <option value="Canhoto">{L('Canhoto', 'Left-handed', 'Zurdo')}</option>
                    <option value="Ambidestro">{L('Ambidestro', 'Ambidextrous', 'Ambidiestro')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Tamanho Uniforme', 'Apparel Size', 'Talla de Ropa')}</label>
                  <select
                    value={athleteForm.uniformSize}
                    onChange={(e) => setField('uniformSize', e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  >
                    <option value="PP">{L('PP', 'XS', 'XS')}</option>
                    <option value="P">{L('P', 'S', 'S')}</option>
                    <option value="M">M</option>
                    <option value="G">{L('G', 'L', 'L')}</option>
                    <option value="GG">{L('GG', 'XL', 'XL')}</option>
                  </select>
                </div>
              </div>
            </div>
        </div>
      ) : activeTab === 'biometrics' ? (
        <div className="space-y-4 sm:space-y-5 font-sans">
          {/* Bloco 1: Fisiologia & Composição */}
          <section className="kinetic-card p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#F97316] shrink-0" />
                <div>
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827] dark:text-white">
                    {L('Fisiologia & Limiares por Modalidade', 'Physiology & Sport Thresholds', 'Fisiología y Umbrales por Modalidad')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {L('Parâmetros usados para calcular zonas, carga (TSS) e ritmos do seu planejamento.', 'Parameters used to calculate training zones, TSS load, and target paces.', 'Parámetros usados para calcular zonas, carga (TSS) y ritmos de tu plan.')}
                  </p>
                </div>
              </div>
              {wattsPerKg && (
                <span className="text-xs font-semibold tabular-nums text-cyan-800 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800/60 px-3 py-1 rounded-xl">
                  {L('Potência relativa', 'Power-to-weight', 'Relación peso/potencia')}: {wattsPerKg} W/kg
                </span>
              )}
            </div>

            {/* Linha 1: Cardiopulmonar & Composição Corporal */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {L('Cardiopulmonar & Composição', 'Cardiopulmonary & Body Composition', 'Cardiopulmonar y Composición')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div className="bg-slate-50/80 dark:bg-[#1E293B] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <span>{L('Frequência Cardíaca (bpm)', 'Heart Rate (bpm)', 'Frecuencia Cardíaca (bpm)')}</span>
                    </label>
                    {hrReserve && (
                      <span className="text-[11px] font-semibold tabular-nums text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 px-2 py-0.5 rounded-md">
                        {L('Reserva', 'Reserve', 'Reserva')} {hrReserve}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">{L('Repouso', 'Resting', 'Reposo')}</span>
                      <input
                        type="number"
                        value={bioForm.restingHeartRate}
                        onChange={(e) => setBioField('restingHeartRate', e.target.value)}
                        placeholder="55"
                        className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">{L('Máxima', 'Max', 'Máxima')}</span>
                      <input
                        type="number"
                        value={bioForm.maxHeartRate}
                        onChange={(e) => setBioField('maxHeartRate', e.target.value)}
                        placeholder="185"
                        className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {L('Base para cálculo de carga (TSS) e zonas cardíacas.', 'Baseline for training load (TSS) and HR zones.', 'Base para el cálculo de carga (TSS) y zonas cardíacas.')}
                  </p>
                </div>

                <div className="bg-slate-50/80 dark:bg-[#1E293B] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700 flex flex-col justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                    <span>{L('VO2 Máximo (ml/kg/min)', 'VO2 Max (ml/kg/min)', 'VO2 Máximo (ml/kg/min)')}</span>
                  </label>
                  <div>
                    <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">{L('Estimado / Laboratório', 'Estimated / Lab', 'Estimado / Laboratorio')}</span>
                    <input
                      type="number"
                      step="0.1"
                      value={bioForm.vo2Max}
                      onChange={(e) => setBioField('vo2Max', e.target.value)}
                      placeholder={L('Ex.: 52.0', 'e.g. 52.0', 'Ej.: 52.0')}
                      className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {L('Capacidade aeróbia máxima (consulte seu relógio GPS ou exame).', 'Peak aerobic capacity (check your GPS watch or lab test).', 'Capacidad aeróbica máxima (consulta tu reloj GPS o prueba).')}
                  </p>
                </div>

                <div className="bg-slate-50/80 dark:bg-[#1E293B] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700 sm:col-span-2 lg:col-span-1 flex flex-col justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>{L('Composição Corporal', 'Body Composition', 'Composición Corporal')}</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">{L('% Gordura', 'Body Fat %', '% Grasa')}</span>
                      <input
                        type="number"
                        step="0.1"
                        value={bioForm.bodyFatPercentage}
                        onChange={(e) => setBioField('bodyFatPercentage', e.target.value)}
                        placeholder="14.5"
                        className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">{L('Massa Musc. (kg)', 'Muscle Mass (kg)', 'Masa Musc. (kg)')}</span>
                      <input
                        type="number"
                        step="0.1"
                        value={bioForm.muscleMassKg}
                        onChange={(e) => setBioField('muscleMassKg', e.target.value)}
                        placeholder="34.0"
                        className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {L('Opcional para acompanhar sua evolução física.', 'Optional to track physical progression.', 'Opcional para seguir tu evolución física.')}
                  </p>
                </div>
              </div>
            </div>

            {/* Linha 2: Limiares por Modalidade (alinhamento uniforme) */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {L('Limiares de Desempenho por Modalidade', 'Performance Thresholds by Sport', 'Umbrales de Rendimiento por Modalidad')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="bg-slate-50/80 dark:bg-[#1E293B] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700 flex flex-col justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Footprints className="w-4 h-4 text-[#F97316] shrink-0" />
                    <span>{L('Corrida • Limiar de Lactato', 'Running • Lactate Threshold', 'Carrera • Umbral de Lactato')}</span>
                  </label>
                  <input
                    type="text"
                    value={bioForm.lactateThresholdPace}
                    onChange={(e) => setBioField('lactateThresholdPace', e.target.value)}
                    placeholder={L('Ex.: 4:30 min/km', 'e.g. 4:30 min/km', 'Ej.: 4:30 min/km')}
                    className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {L('Ritmo firme que você sustenta por ~1h. Define suas zonas de pace.', 'Steady pace sustainable for ~1h. Sets your pace zones.', 'Ritmo firme sostenible por ~1h. Define tus zonas de ritmo.')}
                  </p>
                </div>

                <div className="bg-slate-50/80 dark:bg-[#1E293B] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Bike className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{L('Ciclismo • FTP (Watts)', 'Cycling • FTP (Watts)', 'Ciclismo • FTP (Vatios)')}</span>
                    </label>
                    {wattsPerKg && (
                      <span className="text-[11px] font-semibold tabular-nums text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 rounded-md">
                        {wattsPerKg} W/kg
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    value={bioForm.ftpCycling}
                    onChange={(e) => setBioField('ftpCycling', e.target.value)}
                    placeholder={L('Ex.: 220', 'e.g. 220', 'Ej.: 220')}
                    className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {L('Potência média sustentada por ~1h. Define suas zonas de watts.', 'Average power sustainable for ~1h. Sets your wattage zones.', 'Potencia media sostenible por ~1h. Define tus zonas de vatios.')}
                  </p>
                </div>

                <div className="bg-slate-50/80 dark:bg-[#1E293B] p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700 flex flex-col justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Waves className="w-4 h-4 text-[#0891B2] dark:text-cyan-400 shrink-0" />
                    <span>{L('Natação • CSS (/100m)', 'Swimming • CSS (/100m)', 'Natación • CSS (/100m)')}</span>
                  </label>
                  <input
                    type="text"
                    value={bioForm.cssSwimPace}
                    onChange={(e) => setBioField('cssSwimPace', e.target.value)}
                    placeholder={L('Ex.: 1:50 / 100m', 'e.g. 1:50 / 100m', 'Ej.: 1:50 / 100m')}
                    className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {L('Velocidade Crítica de Nado (referência para séries aeróbias na piscina).', 'Critical Swim Speed (baseline for aerobic pool sets).', 'Velocidad Crítica de Nado (referencia para series aeróbicas en piscina).')}
                  </p>
                </div>
              </div>
            </div>

            {/* Zonas Cardíacas Editáveis */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white flex items-center gap-1.5">
                    <HeartPulse className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>{L('Zonas de Frequência Cardíaca (bpm)', 'Heart Rate Zones (bpm)', 'Zonas de Frecuencia Cardíaca (bpm)')}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {L('Usadas nos treinos prescritos e na leitura automática dos arquivos do Garmin.', 'Used in prescribed workouts and automatic Garmin file parsing.', 'Usadas en entrenamientos prescritos y lectura automática de archivos Garmin.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCalculateHrZones}
                  className="min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-[#F97316] hover:bg-slate-800 dark:hover:bg-[#EA580C] text-white text-xs font-semibold transition cursor-pointer shrink-0 flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 text-[#F97316] dark:text-white" />
                  <span>{L('Calcular pelas FCs', 'Calculate from HR', 'Calcular por FC')}</span>
                </button>
              </div>

              {zonesCalcNote && (
                <div className="rounded-xl border border-orange-200 dark:border-orange-500/40 bg-orange-50/80 dark:bg-orange-950/40 px-3 py-2 text-xs text-orange-900 dark:text-orange-200">
                  {zonesCalcNote}
                </div>
              )}

              {hrZoneIssue && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>{hrZoneIssue}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <div className="bg-slate-100 dark:bg-[#1E293B] text-slate-800 dark:text-slate-100 border border-transparent dark:border-slate-700 p-3 rounded-xl flex sm:flex-col items-center sm:items-stretch justify-between gap-2">
                  <div className="sm:text-center">
                    <div className="text-xs font-bold">{L('Z1 (≤ máx)', 'Z1 (≤ max)', 'Z1 (≤ máx)')}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{L('Recuperação', 'Recovery', 'Recuperación')}</div>
                  </div>
                  <input
                    type="number"
                    aria-label={L('Z1 máximo bpm', 'Z1 max bpm', 'Z1 máximo bpm')}
                    value={bioForm.z1MaxBpm}
                    onChange={(e) => setBioField('z1MaxBpm', e.target.value)}
                    className="min-h-[44px] sm:min-h-[36px] w-24 sm:w-full text-center bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-base sm:text-sm font-bold tabular-nums text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                {[
                  { label: L('Z2 Base', 'Z2 Base', 'Z2 Base'), sub: L('Aeróbio leve', 'Easy aerobic', 'Aeróbico suave'), bg: 'bg-emerald-100/75 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-200 border border-transparent dark:border-emerald-800/60', subClass: 'text-emerald-700 dark:text-emerald-400', minKey: 'z2MinBpm', maxKey: 'z2MaxBpm' },
                  { label: L('Z3 Tempo', 'Z3 Tempo', 'Z3 Tempo'), sub: L('Ritmo moderado', 'Moderate pace', 'Ritmo moderado'), bg: 'bg-blue-100/75 dark:bg-blue-950/50 text-blue-950 dark:text-blue-200 border border-transparent dark:border-blue-800/60', subClass: 'text-blue-700 dark:text-blue-400', minKey: 'z3MinBpm', maxKey: 'z3MaxBpm' },
                  { label: L('Z4 Limiar', 'Z4 Threshold', 'Z4 Umbral'), sub: L('Esforço firme', 'Hard effort', 'Esfuerzo firme'), bg: 'bg-amber-100/75 dark:bg-amber-950/50 text-amber-950 dark:text-amber-200 border border-transparent dark:border-amber-800/60', subClass: 'text-amber-700 dark:text-amber-400', minKey: 'z4MinBpm', maxKey: 'z4MaxBpm' },
                  { label: L('Z5 VO2 Max', 'Z5 VO2 Max', 'Z5 VO2 Max'), sub: L('Intensidade alta', 'High intensity', 'Alta intensidad'), bg: 'bg-rose-100/75 dark:bg-rose-950/50 text-rose-950 dark:text-rose-200 border border-transparent dark:border-rose-800/60', subClass: 'text-rose-700 dark:text-rose-400', minKey: 'z5MinBpm', maxKey: 'z5MaxBpm' }
                ].map((z) => (
                  <div key={z.minKey} className={`${z.bg} p-3 rounded-xl flex sm:flex-col items-center sm:items-stretch justify-between gap-2`}>
                    <div className="sm:text-center shrink-0">
                      <div className="text-xs font-bold">{z.label}</div>
                      <div className={`text-[10px] ${z.subClass}`}>{z.sub}</div>
                    </div>
                    <div className="flex items-center gap-1.5 sm:w-full">
                      <input
                        type="number"
                        aria-label={`${z.label} min bpm`}
                        value={bioForm[z.minKey]}
                        onChange={(e) => setBioField(z.minKey, e.target.value)}
                        className="min-h-[44px] sm:min-h-[36px] w-20 sm:w-full text-center bg-white dark:bg-[#0B1120] border border-black/10 dark:border-slate-700 rounded-lg px-1.5 py-1 text-base sm:text-sm font-bold tabular-nums text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                      <span className="text-xs font-bold opacity-60">–</span>
                      <input
                        type="number"
                        aria-label={`${z.label} max bpm`}
                        value={bioForm[z.maxKey]}
                        onChange={(e) => setBioField(z.maxKey, e.target.value)}
                        className="min-h-[44px] sm:min-h-[36px] w-20 sm:w-full text-center bg-white dark:bg-[#0B1120] border border-black/10 dark:border-slate-700 rounded-lg px-1.5 py-1 text-base sm:text-sm font-bold tabular-nums text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Bloco 2: Zonas Calculadas ao Vivo (Watts Bike + Pace Corrida) */}
          {(ftpZones.length > 0 || runPaceZones.length > 0) && (
            <section className="kinetic-card p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h4 className="font-bold text-sm sm:text-base font-['Outfit'] text-[#111827] dark:text-white">
                    {L('Zonas de Referência Derivadas dos seus Limiares', 'Reference Zones Derived from Your Thresholds', 'Zonas de Referencia Derivadas de tus Umbrales')}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {L('Atualizadas em tempo real conforme você ajusta seu FTP ou Limiar de Lactato acima.', 'Updated in real time as you adjust FTP or Lactate Threshold above.', 'Actualizadas en tiempo real según ajustas tu FTP o Umbral de Lactato arriba.')}
                  </p>
                </div>
              </div>

              <div className={`grid grid-cols-1 ${ftpZones.length > 0 && runPaceZones.length > 0 ? 'lg:grid-cols-2' : ''} gap-4`}>
                {ftpZones.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                      <span className="flex items-center gap-1.5">
                        <Bike className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>{L('Ciclismo • Zonas de Potência', 'Cycling • Power Zones', 'Ciclismo • Zonas de Potencia')}</span>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-semibold tabular-nums">FTP {bioForm.ftpCycling} W</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {ftpZones.map((pz) => (
                        <div key={pz.zone} className={`${pz.bg} rounded-xl p-2.5 text-center space-y-0.5`}>
                          <div className="text-[11px] font-bold">{pz.zone} • {pz.pct}</div>
                          <div className="text-xs font-bold tabular-nums">{pz.range}</div>
                          <div className="text-[10px] opacity-75">{pz.name}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {runPaceZones.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                      <span className="flex items-center gap-1.5">
                        <Footprints className="w-4 h-4 text-[#F97316]" />
                        <span>{L('Corrida • Zonas de Ritmo', 'Running • Pace Zones', 'Carrera • Zonas de Ritmo')}</span>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-semibold tabular-nums">{L('Limiar', 'Threshold', 'Umbral')} {bioForm.lactateThresholdPace}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {runPaceZones.map((rz) => (
                        <div key={rz.zone} className={`${rz.bg} rounded-xl p-2.5 text-center space-y-0.5`}>
                          <div className="text-[11px] font-bold">{rz.zone}</div>
                          <div className="text-xs font-bold tabular-nums">{rz.range}</div>
                          <div className="text-[10px] opacity-75">{rz.name}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      ) : activeTab === 'availability' ? (
        <div className="space-y-4 sm:space-y-6 font-sans">
          <section className="kinetic-card p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base sm:text-lg font-['Outfit'] text-[#111827] dark:text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#F97316] shrink-0" />
                  <span>{L('Rotina, Disponibilidade e Equipamentos', 'Routine, Availability & Gear', 'Rutina, Disponibilidad y Equipamiento')}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {L('Toque no dia para ativar ou liberar folga e defina o tempo disponível. Vale para novos eventos ou ao reajustar o ciclo.', 'Tap a day to toggle training or rest day and set available time. Applies to new events or schedule recalculations.', 'Toca un día para activar o marcar descanso y define tu tiempo disponible. Aplica a nuevos eventos o recálculos.')}
                </p>
              </div>
              <div className="bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/40 px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums text-[#EA580C] dark:text-orange-300">
                {scheduleSummary.daysCount} {L('dias', 'days', 'días')} • {scheduleSummary.totalHours}h {L('disponíveis/sem', 'available/wk', 'disponibles/sem')}
              </div>
            </div>

            {/* 7-Day Schedule + Free Minutes (Mobile: lista compacta; Desktop: 7 colunas) */}
            <div className="grid grid-cols-1 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {routineForm.weeklySchedule.map((item, idx) => {
                const dayLabels = getScheduleDayLabels(item.day, L);
                return (
                <div
                  key={item.day}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleToggleDaySchedule(idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleDaySchedule(idx);
                    }
                  }}
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                  className={`p-3 rounded-2xl border transition cursor-pointer select-none flex sm:flex-col items-center sm:items-stretch justify-between gap-3 sm:gap-2 ${
                    item.available
                      ? 'bg-[#111827] dark:bg-[#1E293B] text-white border-[#111827] dark:border-[#F97316]/60 shadow-xs hover:bg-slate-900 dark:hover:bg-slate-800'
                      : 'bg-slate-50 dark:bg-[#0B1120] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex sm:block items-center gap-2.5 min-w-0 sm:w-full">
                    <div className="flex items-center justify-between gap-2 sm:w-full">
                      <div className="flex items-center sm:block gap-2">
                        <span className="text-xs font-bold tracking-wide">{dayLabels.short}</span>
                        <span className="text-xs sm:hidden opacity-80 font-medium">{dayLabels.full}</span>
                      </div>
                      <span
                        className={`w-5 h-5 sm:w-4 sm:h-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                          item.available ? 'bg-[#F97316] text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {item.available ? '✓' : ''}
                      </span>
                    </div>
                    <div className="hidden sm:block text-[11px] opacity-75 mt-0.5">{dayLabels.full}</div>
                  </div>

                  {item.available ? (
                    <div onClick={(e) => e.stopPropagation()} className="shrink-0 sm:w-full">
                      <select
                        value={item.minutes}
                        onChange={(e) => handleChangeDayMinutes(idx, e.target.value)}
                        aria-label={`${L('Tempo disponível em', 'Available time on', 'Tiempo disponible el')} ${dayLabels.full}`}
                        className="min-h-[44px] sm:min-h-[36px] w-28 sm:w-full px-2.5 py-1.5 rounded-xl sm:rounded-lg bg-slate-800 dark:bg-[#0B1120] border border-slate-700 text-white text-base sm:text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F97316] cursor-pointer"
                      >
                        <option value={30}>30 min</option>
                        <option value={45}>45 min</option>
                        <option value={60}>1h 00m</option>
                        <option value={75}>1h 15m</option>
                        <option value={90}>1h 30m</option>
                        <option value={105}>1h 45m</option>
                        <option value={120}>2h 00m</option>
                        <option value={150}>2h 30m</option>
                        <option value={180}>3h+</option>
                      </select>
                    </div>
                  ) : (
                    <div className="text-xs sm:text-[11px] py-1 sm:py-1.5 sm:text-center text-slate-400 dark:text-slate-500 font-medium shrink-0">
                      {L('Dia livre / off', 'Rest / off day', 'Día libre / off')}
                    </div>
                  )}
                </div>
                );
              })}
            </div>

            {/* Local e Equipamentos */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                    {L('Onde costuma correr?', 'Where do you usually run?', '¿Dónde sueles correr?')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {RUN_TERRAINS.map((ter) => {
                      const active = parseTags(routineForm.runTerrains).includes(ter);
                      return (
                        <button
                          key={ter}
                          type="button"
                          onClick={() => toggleRoutineTerrain(ter)}
                          className={`min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer select-none ${
                            active
                              ? 'bg-[#F97316] text-white border-[#EA580C]'
                              : 'bg-slate-50 dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {getTerrainLabel(ter, L)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                    {L('Relógio GPS / Frequencímetro', 'GPS Watch / Heart Rate Monitor', 'Reloj GPS / Pulsómetro')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {GPS_DEVICES.map((dev) => {
                      const active = routineForm.gpsDeviceBrand === dev;
                      return (
                        <button
                          key={dev}
                          type="button"
                          onClick={() => setRoutineField('gpsDeviceBrand', dev)}
                          className={`min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer select-none ${
                            active
                              ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#F97316]'
                              : 'bg-slate-50 dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {getGpsDeviceLabel(dev, L)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-3 bg-slate-50/80 dark:bg-[#1E293B] p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                  {L('Acesso a Estrutura & Recuperação', 'Facility Access & Recovery', 'Acceso a Instalaciones y Recuperación')}
                </div>

                <div className="flex items-center justify-between gap-3 py-1">
                  <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">{L('Tem acesso à piscina?', 'Do you have pool access?', '¿Tienes acceso a piscina?')}</span>
                  <YesNoToggle value={routineForm.hasPoolAccess} onChange={(v) => setRoutineField('hasPoolAccess', v)} />
                </div>

                <div className="flex items-center justify-between gap-3 py-1 border-t border-slate-200/70 dark:border-slate-700">
                  <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">{L('Tem acesso à academia / musculação?', 'Do you have gym / strength access?', '¿Tienes acceso a gimnasio / fuerza?')}</span>
                  <YesNoToggle value={routineForm.hasGymAccess} onChange={(v) => setRoutineField('hasGymAccess', v)} />
                </div>

                <div className="flex items-center justify-between gap-3 py-1 border-t border-slate-200/70 dark:border-slate-700">
                  <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">{L('Possui bicicleta / rolo de treino?', 'Do you own a bike / indoor trainer?', '¿Tienes bicicleta / rodillo?')}</span>
                  <YesNoToggle value={routineForm.hasBikeOrTrainer} onChange={(v) => setRoutineField('hasBikeOrTrainer', v)} />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-700">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Sono médio (h/noite)', 'Avg sleep (h/night)', 'Sueño medio (h/noche)')}</label>
                    <input
                      type="number"
                      step="0.5"
                      min="3"
                      max="14"
                      value={routineForm.avgSleepHours}
                      onChange={(e) => setRoutineField('avgSleepHours', e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold tabular-nums text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{L('Estresse Diário', 'Daily Stress', 'Estrés Diario')}</label>
                    <select
                      value={routineForm.dailyStressLevel}
                      onChange={(e) => setRoutineField('dailyStressLevel', e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm font-semibold text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    >
                      <option value="Baixo">{L('Baixo', 'Low', 'Bajo')}</option>
                      <option value="Moderado">{L('Moderado', 'Moderate', 'Moderado')}</option>
                      <option value="Alto">{L('Alto', 'High', 'Alto')}</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {availabilityList.length > 0 && (
            <div className="kinetic-card p-4 sm:p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#06B6D4]" />
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827] dark:text-white">
                    {L('Matriz de Disponibilidade Semanal', 'Weekly Availability Matrix', 'Matriz de Disponibilidad Semanal')}
                  </h3>
                </div>
                <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-lg">
                  {availabilityList.length} {L('janelas configuradas', 'configured windows', 'franjas configuradas')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {availabilityList.map((slot, idx) => (
                  <div key={slot.id || idx} className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 font-semibold mb-1">
                      <span>{slot.dayOfWeek}</span>
                      <span className="text-[#C2410C] dark:text-orange-400 tabular-nums">{slot.timeSlot}</span>
                    </div>
                    <div className="font-bold text-[#111827] dark:text-white">{slot.modality}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {slot.durationMinutes} min • {slot.notes}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <GarminConnectPanel
          athleteId={athleteId}
          configuredDeviceBrand={routineForm.gpsDeviceBrand}
          onWorkoutsSynced={onWorkoutsSynced}
        />
      )}

      {/* 4. Bottom Footer Bar */}
      {activeTab !== 'medical' && activeTab !== 'sensors' && (
        <div className="kinetic-card p-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#F97316] shrink-0" />
            <span>{L('Configurações salvas diretamente no banco de dados da sua conta (LGPD aplicado).', 'Settings saved directly to your account database (GDPR/LGPD compliant).', 'Configuración guardada directamente en la base de datos de tu cuenta.')}</span>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="md:hidden w-full justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] py-2.5 px-5 rounded-xl transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? L('Salvando...', 'Saving...', 'Guardando...') : savedSuccess ? L('Salvo!', 'Saved!', '¡Guardado!') : L('Salvar Configurações', 'Save Settings', 'Guardar Configuración')}
          </button>
        </div>
      )}

      {/* Modal / Bottom Sheet para alterar foto de perfil */}
      {avatarModalOpen && (
        <div
          onClick={() => !savingAvatar && setAvatarModalOpen(false)}
          className="fixed inset-0 z-[110] bg-slate-900/50 dark:bg-black/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={L('Alterar foto de perfil', 'Change profile photo', 'Cambiar foto de perfil')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white dark:bg-[#111827] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 font-sans space-y-4"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto sm:hidden" />

            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {L('Foto de Perfil', 'Profile Photo', 'Foto de Perfil')}
              </h3>
              <button
                type="button"
                onClick={() => setAvatarModalOpen(false)}
                disabled={savingAvatar}
                aria-label={L('Fechar', 'Close', 'Cerrar')}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={avatarDraft.trim() || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=140&q=80'}
                alt={athleteForm.name || 'Preview'}
                className="w-16 h-16 rounded-full object-cover border-2 border-[#F97316] shrink-0 bg-slate-100 dark:bg-slate-800"
              />
              <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {L('Cole o link de uma foto pública ou remova para voltar ao avatar padrão.', 'Paste a public image URL or remove it to restore the default avatar.', 'Pega el enlace de una foto pública o elimínalo para volver al avatar predeterminado.')}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {L('URL da Foto', 'Photo URL', 'URL de la Foto')}
              </label>
              <input
                type="url"
                value={avatarDraft}
                onChange={(e) => setAvatarDraft(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-sm text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleSaveAvatar('')}
                disabled={savingAvatar || !athleteForm.avatarUrl}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer"
              >
                {L('Usar padrão', 'Use default', 'Usar predeterminada')}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(false)}
                  disabled={savingAvatar}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  {L('Cancelar', 'Cancel', 'Cancelar')}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAvatar(avatarDraft)}
                  disabled={savingAvatar}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                >
                  {savingAvatar ? L('Salvando...', 'Saving...', 'Guardando...') : L('Salvar Foto', 'Save Photo', 'Guardar Foto')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
