import React, { useState, useEffect, useMemo } from 'react';
import GoogleIcon, {
  Save,
  Heart,
  HeartPulse,
  Stethoscope,
  Activity,
  Calendar,
  Bell,
  AlertTriangle,
  Info,
  User,
  Ruler,
  Award,
  Check,
  LogOut
} from './GoogleIcon';
import AnamnesisView from './AnamnesisView';
import YesNoToggle, { parseTags, joinTags } from './YesNoToggle';
import GarminConnectPanel from './GarminConnectPanel';
import LanguageSelector from './LanguageSelector';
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

const computeBmi = (weight, height) => {
  const w = parseFloat(weight);
  const h = parseFloat(height);
  if (!w || !h || h <= 0) return { value: null, label: '-' };
  const bmi = w / (h * h);
  let label = 'Peso normal';
  if (bmi < 18.5) label = 'Abaixo do peso';
  else if (bmi >= 25 && bmi < 30) label = 'Sobrepeso';
  else if (bmi >= 30) label = 'Obesidade';
  return { value: bmi.toFixed(1), label };
};

export default function AthleteSettingsView({ athleteId = 1, athleteData = null, onAthleteUpdated, onWorkoutsSynced, onLogout, initialTab = 'profile' }) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState('');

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
    () => computeBmi(athleteForm.weight, athleteForm.height),
    [athleteForm.weight, athleteForm.height]
  );

  const wattsPerKg = useMemo(() => {
    const ftp = parseFloat(bioForm.ftpCycling);
    const w = parseFloat(athleteForm.weight);
    if (!ftp || !w || w <= 0) return null;
    return (ftp / w).toFixed(2);
  }, [bioForm.ftpCycling, athleteForm.weight]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSavedSuccess(false);

    const athletePayload = {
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
      avatarUrl: athleteForm.avatarUrl || null
    };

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
        throw new Error('Sessão expirada (401). Faça login novamente para salvar.');
      }
      if (!athRes.ok) {
        throw new Error(`Erro ao salvar perfil (${athRes.status})`);
      }
      if (!bioRes.ok) {
        throw new Error(`Erro ao salvar biometria (${bioRes.status})`);
      }
      if (routineRes && !routineRes.ok) {
        throw new Error(`Erro ao salvar rotina e disponibilidade (${routineRes.status})`);
      }

      setSavedSuccess(true);
      await onAthleteUpdated?.();
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setError(err.message || 'Falha ao salvar dados do atleta.');
    } finally {
      setSaving(false);
    }
  };

  const availabilityList = athleteData?.availability || [];

  const primaryHeaderItems = [
    athleteForm.gender?.trim() ? <span key="gender">{athleteForm.gender.trim()}</span> : null,
    calculatedAge !== '' ? (
      <span key="age">
        {calculatedAge} anos
        {athleteForm.birthDate ? ` (${formatDateBr(athleteForm.birthDate)})` : ''}
      </span>
    ) : null,
    athleteForm.height ? <span key="height">{`${Number(athleteForm.height).toFixed(2)}m`}</span> : null,
    athleteForm.weight ? <span key="weight">{`${Number(athleteForm.weight).toFixed(1)} kg`}</span> : null,
    bmi.value ? (
      <span key="bmi" className="text-[#C2410C] font-bold">
        IMC: {bmi.value} ({bmi.label})
      </span>
    ) : null
  ].filter(Boolean);

  const cityState = [athleteForm.city?.trim(), athleteForm.state?.trim()].filter(Boolean).join('/');
  const country = athleteForm.country?.trim();
  const locationLabel = cityState
    ? (country ? `${cityState} (${country})` : cityState)
    : country;

  const secondaryHeaderItems = [
    locationLabel ? <span key="location">{locationLabel}</span> : null,
    athleteForm.club?.trim() ? (
      <span key="club">
        Clube: <strong>{athleteForm.club.trim()}</strong>
      </span>
    ) : null,
    athleteForm.coachName?.trim() ? (
      <span key="coach">
        Coach: <strong>{athleteForm.coachName.trim()}</strong>
      </span>
    ) : null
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
      <div className="kinetic-card p-4 sm:p-6 bg-white border border-slate-200 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 sm:gap-6">
        <div className="flex items-start sm:items-center gap-3 sm:gap-4 w-full lg:w-auto">
          <div className="relative shrink-0">
            <img
              src={athleteForm.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=140&q=80'}
              alt={athleteForm.name || 'Atleta'}
              className="w-14 h-14 sm:w-18 sm:h-18 rounded-full object-cover border-2 border-[#F97316]"
            />
            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-[#F97316] rounded-full ring-2 ring-white"></span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#111827]">
                {athleteForm.name || 'Atleta EFRA'}
              </h1>
              {athleteForm.category && (
                <span className="bg-[#F97316] text-white font-semibold text-xs font-sans px-2 py-0.5 rounded-md">
                  {athleteForm.category}
                </span>
              )}
              {athleteForm.licenseNumber && (
                <span className="bg-slate-100 text-slate-700 text-xs font-sans tabular-nums font-semibold px-2 py-0.5 rounded-md">
                  ID: {athleteForm.licenseNumber}
                </span>
              )}
              {athleteForm.qualificationTag && (
                <span className="bg-cyan-100 text-cyan-800 text-xs font-sans font-semibold px-2 py-0.5 rounded-md">
                  {athleteForm.qualificationTag}
                </span>
              )}
            </div>

            {primaryHeaderItems.length > 0 && (
              <div className="text-xs text-slate-500 font-sans tabular-nums mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {renderDotSeparated(primaryHeaderItems)}
              </div>
            )}

            {secondaryHeaderItems.length > 0 && (
              <div className="text-xs text-slate-600 font-sans tabular-nums mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {renderDotSeparated(secondaryHeaderItems)}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
          {/* Preferência de Idioma & Sair da Conta (acessíveis na aba Perfil no mobile) */}
          <div className="flex items-center justify-between sm:justify-start gap-2 md:hidden bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Idioma</span>
              <LanguageSelector variant="light" />
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 active:bg-rose-100 flex items-center gap-1.5 transition cursor-pointer"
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
                  <span>Salvando...</span>
                </>
              ) : savedSuccess ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Salvo com Sucesso!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Salvar Alterações</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Sub-tab Navigation (Mobile: 5 abas visíveis com ícone + rótulo curto; Desktop: barra horizontal completa) */}
      {(() => {
        const tabs = [
          {
            id: 'profile',
            label: t('settings.tabProfile'),
            shortLabel: 'Perfil',
            icon: <User className="w-4 h-4 shrink-0" />
          },
          {
            id: 'biometrics',
            label: t('settings.tabBiometrics'),
            shortLabel: 'Zonas',
            icon: <HeartPulse className="w-4 h-4 shrink-0" />
          },
          {
            id: 'medical',
            label: t('settings.tabMedical'),
            shortLabel: 'Saúde',
            icon: <Stethoscope className="w-4 h-4 shrink-0" />
          },
          {
            id: 'availability',
            label: t('settings.tabAvailability'),
            shortLabel: 'Agenda',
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
              className="md:hidden grid grid-cols-5 gap-1 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs select-none"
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
                        ? 'bg-[#111827] text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <span className={isActive ? 'text-[#F97316]' : 'text-slate-400'}>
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
            <div className="hidden md:flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-sans font-semibold">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2.5 rounded-xl transition whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#111827] text-[#F97316] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          {/* Left Column (Cols 1-8): Personal, Anthropometry & Sport Identity */}
          <div className="lg:col-span-8 space-y-4 sm:space-y-6">
            {/* Card A: Dados Pessoais & Contato */}
            <div className="kinetic-card p-4 sm:p-6 bg-white border border-slate-200 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="w-5 h-5 text-[#F97316] shrink-0" />
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827] truncate">
                    Dados Pessoais &amp; Contato
                  </h3>
                </div>
                <span className="hidden sm:inline text-[11px] font-sans font-semibold text-slate-400 shrink-0">
                  Identificação Civil
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 font-sans">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nome Completo *</label>
                  <input
                    type="text"
                    value={athleteForm.name}
                    onChange={(e) => setField('name', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-sm font-semibold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Sexo / Gênero</label>
                  <select
                    value={athleteForm.gender}
                    onChange={(e) => setField('gender', e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-sm font-semibold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  >
                    <option value="Masculino">Masculino</option>
                    <option value="Feminino">Feminino</option>
                    <option value="Outro">Outro / Prefiro não informar</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Data de Nascimento</label>
                  <input
                    type="date"
                    value={athleteForm.birthDate}
                    onChange={(e) => setField('birthDate', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Idade (Calculada)</label>
                  <input
                    type="text"
                    readOnly
                    value={calculatedAge !== '' ? `${calculatedAge} anos` : '-'}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Telefone / WhatsApp</label>
                  <input
                    type="text"
                    value={athleteForm.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    placeholder="(45) 99999-0000"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">E-mail</label>
                  <input
                    type="email"
                    value={athleteForm.email}
                    onChange={(e) => setField('email', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-[#111827] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Cidade</label>
                  <input
                    type="text"
                    value={athleteForm.city}
                    onChange={(e) => setField('city', e.target.value)}
                    placeholder="Cascavel"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Estado / UF</label>
                  <input
                    type="text"
                    value={athleteForm.state}
                    onChange={(e) => setField('state', e.target.value)}
                    placeholder="PR"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">País</label>
                  <input
                    type="text"
                    value={athleteForm.country}
                    onChange={(e) => setField('country', e.target.value)}
                    placeholder="Brasil"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                  />
                </div>
              </div>
            </div>

            {/* Card B: Antropometria & Medidas Físicas */}
            <div className="kinetic-card p-6 bg-white border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Ruler className="w-5 h-5 text-[#06B6D4]" />
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827]">
                    Antropometria & Medidas Físicas
                  </h3>
                </div>
                {bmi.value && (
                  <span className="bg-orange-100 text-[#C2410C] border border-orange-300 text-[11px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded">
                    IMC: {bmi.value} • {bmi.label}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 font-['IBM_Plex_Mono']">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Altura (m)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1.0"
                    max="2.5"
                    value={athleteForm.height}
                    onChange={(e) => setField('height', e.target.value)}
                    placeholder="1.80"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-bold text-[#111827]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Peso Atual (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="30"
                    max="250"
                    value={athleteForm.weight}
                    onChange={(e) => setField('weight', e.target.value)}
                    placeholder="68.0"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-bold text-[#111827]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Peso Meta (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={athleteForm.targetWeightKg}
                    onChange={(e) => setField('targetWeightKg', e.target.value)}
                    placeholder="67.0"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-bold text-[#C2410C]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Lateralidade</label>
                  <select
                    value={athleteForm.dominantSide}
                    onChange={(e) => setField('dominantSide', e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                  >
                    <option value="Destro">Destro</option>
                    <option value="Canhoto">Canhoto</option>
                    <option value="Ambidestro">Ambidestro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Tamanho Uniforme</label>
                  <select
                    value={athleteForm.uniformSize}
                    onChange={(e) => setField('uniformSize', e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                  >
                    <option value="PP">PP</option>
                    <option value="P">P</option>
                    <option value="M">M</option>
                    <option value="G">G</option>
                    <option value="GG">GG</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Card C: Identificação Esportiva & Clube */}
            <div className="kinetic-card p-6 bg-white border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#F97316]" />
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827]">
                    Identificação Esportiva, Clube & Perfil
                  </h3>
                </div>
                <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500">
                  FEDERAÇÃO & EQUIPE
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 font-['IBM_Plex_Mono']">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Categoria / Perfil</label>
                  <input
                    type="text"
                    value={athleteForm.category}
                    onChange={(e) => setField('category', e.target.value)}
                    placeholder="TRIATLETA ELITE"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Clube / Assessoria</label>
                  <input
                    type="text"
                    value={athleteForm.club}
                    onChange={(e) => setField('club', e.target.value)}
                    placeholder="Cascavel Triatlo"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Treinador (Coach)</label>
                  <input
                    type="text"
                    value={athleteForm.coachName}
                    onChange={(e) => setField('coachName', e.target.value)}
                    placeholder="Yuri Wolff"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Nº Registro / Licença</label>
                  <input
                    type="text"
                    value={athleteForm.licenseNumber}
                    onChange={(e) => setField('licenseNumber', e.target.value)}
                    placeholder="AT-75899"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Tag de Qualificação</label>
                  <input
                    type="text"
                    value={athleteForm.qualificationTag}
                    onChange={(e) => setField('qualificationTag', e.target.value)}
                    placeholder="SUB 3 PRO QM"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Perfil Strava / Link</label>
                  <input
                    type="text"
                    value={athleteForm.stravaUrl}
                    onChange={(e) => setField('stravaUrl', e.target.value)}
                    placeholder="https://strava.com/athletes/..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">URL da Foto / Avatar</label>
                  <input
                    type="text"
                    value={athleteForm.avatarUrl}
                    onChange={(e) => setField('avatarUrl', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Bio / Resumo Esportivo</label>
                  <textarea
                    rows="2"
                    value={athleteForm.bio}
                    onChange={(e) => setField('bio', e.target.value)}
                    placeholder="Objetivos da temporada, provas favoritas, disponibilidade e observações do perfil..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-['Inter']"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (Cols 9-12): Alert Preferences */}
          <div className="lg:col-span-4 space-y-6">
            <div className="kinetic-card p-5 bg-white border border-slate-200 space-y-3">
              <h4 className="font-bold text-sm text-[#111827] font-['Outfit'] flex items-center gap-2 border-b border-slate-100 pb-2">
                <Bell className="w-4 h-4 text-slate-600" />
                Preferências de Alerta
              </h4>

              <div className="space-y-2 text-xs text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded accent-[#F97316]" />
                  <span>Alerta automático de FC acima da Z5</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded accent-[#F97316]" />
                  <span>Aviso de umidade do ar crítica (&lt;25%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="rounded accent-[#F97316]" />
                  <span>Notificação semanal para o treinador</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'biometrics' ? (
        <div className="space-y-6">
          <div className="space-y-6">
            <div className="kinetic-card p-6 bg-white border border-slate-200 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#F97316]" />
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827]">
                    Fisiologia & Limiares Cardiopulmonares (Editável)
                  </h3>
                </div>
                {wattsPerKg && (
                  <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 px-2.5 py-0.5 rounded">
                    RELAÇÃO PESO/POTÊNCIA: {wattsPerKg} W/kg
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 font-['IBM_Plex_Mono']">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <label className="block text-[10px] text-slate-500 font-bold mb-1">VO2 MÁXIMO (ml/kg/min)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={bioForm.vo2Max}
                    onChange={(e) => setBioField('vo2Max', e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-lg font-bold text-[#111827]"
                  />
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <label className="block text-[10px] text-slate-500 font-bold mb-1">FC REPOUSO / FC MÁXIMA (bpm)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={bioForm.restingHeartRate}
                      onChange={(e) => setBioField('restingHeartRate', e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-bold text-rose-600"
                    />
                    <span className="text-slate-400">/</span>
                    <input
                      type="number"
                      value={bioForm.maxHeartRate}
                      onChange={(e) => setBioField('maxHeartRate', e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-bold text-rose-600"
                    />
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <label className="block text-[10px] text-slate-500 font-bold mb-1">LIMIAR LACTATO (Pace)</label>
                  <input
                    type="text"
                    value={bioForm.lactateThresholdPace}
                    onChange={(e) => setBioField('lactateThresholdPace', e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-base font-bold text-[#06B6D4]"
                  />
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <label className="block text-[10px] text-slate-500 font-bold mb-1">FTP CICLISMO (Watts)</label>
                  <input
                    type="number"
                    value={bioForm.ftpCycling}
                    onChange={(e) => setBioField('ftpCycling', e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-lg font-bold text-[#111827]"
                  />
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <label className="block text-[10px] text-slate-500 font-bold mb-1">CSS NATAÇÃO (/100m)</label>
                  <input
                    type="text"
                    value={bioForm.cssSwimPace}
                    onChange={(e) => setBioField('cssSwimPace', e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-base font-bold text-[#06B6D4]"
                  />
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <label className="block text-[10px] text-slate-500 font-bold mb-1">% GORDURA / MASSA MUSC. (kg)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.1"
                      value={bioForm.bodyFatPercentage}
                      onChange={(e) => setBioField('bodyFatPercentage', e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-bold text-[#F97316]"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={bioForm.muscleMassKg}
                      onChange={(e) => setBioField('muscleMassKg', e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-sm font-bold text-[#111827]"
                    />
                  </div>
                </div>
              </div>

              {/* Zonas Cardíacas Editáveis */}
              <div className="space-y-2 pt-3 border-t border-slate-100 font-['IBM_Plex_Mono']">
                <div className="text-xs font-bold text-slate-700">
                  Espectro de Intensidade Cardíaca (Z1 a Z5 em bpm)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 text-center text-[10px] gap-2 font-bold">
                  <div className="bg-slate-100 text-slate-700 p-2 rounded">
                    <div>Z1 (&lt;= max)</div>
                    <input
                      type="number"
                      value={bioForm.z1MaxBpm}
                      onChange={(e) => setBioField('z1MaxBpm', e.target.value)}
                      className="w-16 mt-1 text-center bg-white border border-slate-300 rounded py-0.5"
                    />
                  </div>
                  <div className="bg-emerald-100 text-emerald-800 p-2 rounded">
                    <div>Z2 Base</div>
                    <div className="flex gap-1 justify-center mt-1">
                      <input type="number" value={bioForm.z2MinBpm} onChange={(e) => setBioField('z2MinBpm', e.target.value)} className="w-12 text-center bg-white rounded py-0.5" />
                      <input type="number" value={bioForm.z2MaxBpm} onChange={(e) => setBioField('z2MaxBpm', e.target.value)} className="w-12 text-center bg-white rounded py-0.5" />
                    </div>
                  </div>
                  <div className="bg-blue-100 text-blue-800 p-2 rounded">
                    <div>Z3 Tempo</div>
                    <div className="flex gap-1 justify-center mt-1">
                      <input type="number" value={bioForm.z3MinBpm} onChange={(e) => setBioField('z3MinBpm', e.target.value)} className="w-12 text-center bg-white rounded py-0.5" />
                      <input type="number" value={bioForm.z3MaxBpm} onChange={(e) => setBioField('z3MaxBpm', e.target.value)} className="w-12 text-center bg-white rounded py-0.5" />
                    </div>
                  </div>
                  <div className="bg-amber-100 text-amber-800 p-2 rounded">
                    <div>Z4 Limiar</div>
                    <div className="flex gap-1 justify-center mt-1">
                      <input type="number" value={bioForm.z4MinBpm} onChange={(e) => setBioField('z4MinBpm', e.target.value)} className="w-12 text-center bg-white rounded py-0.5" />
                      <input type="number" value={bioForm.z4MaxBpm} onChange={(e) => setBioField('z4MaxBpm', e.target.value)} className="w-12 text-center bg-white rounded py-0.5" />
                    </div>
                  </div>
                  <div className="bg-rose-100 text-rose-800 p-2 rounded">
                    <div>Z5 VO2 Max</div>
                    <div className="flex gap-1 justify-center mt-1">
                      <input type="number" value={bioForm.z5MinBpm} onChange={(e) => setBioField('z5MinBpm', e.target.value)} className="w-12 text-center bg-white rounded py-0.5" />
                      <input type="number" value={bioForm.z5MaxBpm} onChange={(e) => setBioField('z5MaxBpm', e.target.value)} className="w-12 text-center bg-white rounded py-0.5" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'availability' ? (
        <div className="space-y-6">
          <section className="kinetic-card p-6 bg-white border border-slate-200 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-lg font-['Outfit'] text-[#111827] flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#F97316]" />
                  <span>Rotina, Disponibilidade e Equipamentos</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Selecione exatamente quais dias pode treinar e quanto tempo livre tem em cada dia.
                </p>
              </div>
              <div className="bg-orange-50 border border-orange-200 px-3 py-1.5 rounded-xl font-['IBM_Plex_Mono'] text-xs font-bold text-[#EA580C]">
                {scheduleSummary.daysCount} dias • {scheduleSummary.totalHours}h disponíveis/sem
              </div>
            </div>

            {/* 7-Day Schedule + Free Minutes */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 font-['IBM_Plex_Mono']">
              {routineForm.weeklySchedule.map((item, idx) => (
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
                    const active = parseTags(routineForm.runTerrains).includes(ter);
                    return (
                      <button
                        key={ter}
                        type="button"
                        onClick={() => toggleRoutineTerrain(ter)}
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
                    const active = routineForm.gpsDeviceBrand === dev;
                    return (
                      <button
                        key={dev}
                        type="button"
                        onClick={() => setRoutineField('gpsDeviceBrand', dev)}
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
                  <YesNoToggle value={routineForm.hasPoolAccess} onChange={(v) => setRoutineField('hasPoolAccess', v)} />
                </div>

                <div className="flex items-center justify-between gap-3 py-1 border-t border-slate-200/70">
                  <span className="text-xs font-semibold text-slate-700">Tem acesso à academia / musculação?</span>
                  <YesNoToggle value={routineForm.hasGymAccess} onChange={(v) => setRoutineField('hasGymAccess', v)} />
                </div>

                <div className="flex items-center justify-between gap-3 py-1 border-t border-slate-200/70">
                  <span className="text-xs font-semibold text-slate-700">Possui bicicleta / rolo de treino?</span>
                  <YesNoToggle value={routineForm.hasBikeOrTrainer} onChange={(v) => setRoutineField('hasBikeOrTrainer', v)} />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 font-['IBM_Plex_Mono']">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Sono médio (h/noite)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={routineForm.avgSleepHours}
                      onChange={(e) => setRoutineField('avgSleepHours', e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-[#111827]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Estresse Diário</label>
                    <select
                      value={routineForm.dailyStressLevel}
                      onChange={(e) => setRoutineField('dailyStressLevel', e.target.value)}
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

          {availabilityList.length > 0 && (
            <div className="kinetic-card p-6 bg-white border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#06B6D4]" />
                  <h3 className="font-bold text-base font-['Outfit'] text-[#111827]">
                    Matriz de Disponibilidade Semanal
                  </h3>
                </div>
                <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded">
                  {availabilityList.length} janelas configuradas
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-['IBM_Plex_Mono']">
                {availabilityList.map((slot, idx) => (
                  <div key={slot.id || idx} className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                    <div className="flex justify-between text-[10px] text-slate-500 font-bold mb-1">
                      <span>{slot.dayOfWeek}</span>
                      <span className="text-[#C2410C]">{slot.timeSlot}</span>
                    </div>
                    <div className="font-bold text-[#111827]">{slot.modality}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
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
        <div className="kinetic-card p-4 bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#F97316]" />
            <span>Dados pessoais, antropometria e limiares salvos diretamente no PostgreSQL (LGPD aplicado).</span>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-2.5 px-5 rounded-xl transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : savedSuccess ? 'Salvo!' : 'Salvar Configurações'}
          </button>
        </div>
      )}
    </div>
  );
}
