import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 6000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Mock fallback data mirroring Stitch screens
export const mockData = {
  athlete: {
    id: 1,
    name: "Efraim Farias",
    email: "efraim.farias@email.com",
    role: "ATLETA PRO - ONLINE",
    age: 35,
    height: 1.80,
    weight: 68.0,
    birthDate: "1988-04-12",
    category: "TRIATLETA ELITE - FEDERAÇÃO PARASPORTO",
    licenseNumber: "AT-75899",
    qualificationTag: "SUB 3 PRO QM",
    club: "Cascavel Triatlo",
    coachName: "Yuri Wolff (Clube Wolfpack)",
    city: "Cascavel/PR",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80"
  },
  biometrics: {
    vo2Max: 58.4,
    vo2MaxClassification: "Elite Amador (Percentil 95 Faixa Etária)",
    restingHeartRate: 46,
    maxHeartRate: 188,
    hrClinicalNotes: "Bradicardia sinusal atlética fisiológica",
    lactateThresholdPace: "3:55 min/km",
    lactateThresholdWatts: 310,
    lactateThresholdHr: 172,
    ftpCycling: 265,
    ftpWattsPerKg: 3.90,
    lastFtpTest: "Ramp Test 12/08",
    cssSwimPace: "1:38 / 100m",
    cssTestDetails: "Teste 400m + 200m • Piscina 25m",
    bodyFatPercentage: 8.4,
    muscleMassKg: 36.2,
    bodyCompositionProtocol: "Dobra: Jackson-Pollock 7",
    z1MaxBpm: 129,
    z2MinBpm: 130,
    z2MaxBpm: 144,
    z3MinBpm: 145,
    z3MaxBpm: 159,
    z4MinBpm: 160,
    z4MaxBpm: 171,
    z5MinBpm: 172,
    z5MaxBpm: 188,
    pacing703MinBpm: 154,
    pacing703MaxBpm: 162
  },
  medicalRecord: {
    primaryConditionTitle: "Asma Induzida por Esforço Físico (AIE) + Rinite Alérgica Sazonal",
    primaryConditionStatus: "ATENÇÃO MÉDICA",
    primaryConditionDetails: "Episódios de broncoespasmo leve registrados em treinos ao ar livre com umidade relativa do ar < 30% ou temperaturas abaixo de 14°C.",
    primaryContingencyProtocol: "Aquecimento progressivo estendido (mínimo 20 min), broncodilatador de resgate no cinto de hidratação.",
    secondaryConditionTitle: "Tendinopatia de Aquiles Esquerda (Histórico 2021)",
    secondaryConditionStatus: "RECUPERADO / COMPENSADO",
    secondaryConditionDetails: "Quadro de sobrecarga por transição brusca de drop de tênis. Concluídas 16 semanas de fisioterapia cinética e protocolo Alfredson. Atualmente sem dor (EVA 0/10). Manter trabalho preventivo de panturrilha e liberação miofascial semanal.",
    recommendedShoeDrop: "8mm a 10mm",
    regularMedications: "Sulfato de Salbutamol (Aerolin) 100mcg - 2 puffs inalatórios 15min pré-treino intenso; Furoato de Mometasona Spray 50mcg nasal diário matinal pré-estação seca.",
    tueCertificateNumber: "ABCD-TUE-2024-0391",
    tueValid: true,
    tueExpiryDate: "2026-12-31",
    tueAuthority: "ABCD / WADA"
  },
  weeklyAvailability: [
    { dayOfWeek: "SEGUNDA", timeSlot: "MANHA", modality: "Natação", durationMinutes: 60, notes: "Foco técnica" },
    { dayOfWeek: "SEGUNDA", timeSlot: "NOITE", modality: "Corrida Z1", durationMinutes: 45, notes: "Regenerativo" },
    { dayOfWeek: "TERÇA", timeSlot: "MANHA", modality: "Bike R1", durationMinutes: 90, notes: "Intervalado" },
    { dayOfWeek: "TERÇA", timeSlot: "ALMOCO", modality: "Musculação", durationMinutes: 60, notes: "Força membro inferior" },
    { dayOfWeek: "QUARTA", timeSlot: "MANHA", modality: "Natação", durationMinutes: 60, notes: "Fartlek" },
    { dayOfWeek: "QUARTA", timeSlot: "NOITE", modality: "Tiro Solo", durationMinutes: 60, notes: "Limiar Z5" },
    { dayOfWeek: "QUINTA", timeSlot: "MANHA", modality: "Bike R2", durationMinutes: 90, notes: "Cadência" },
    { dayOfWeek: "QUINTA", timeSlot: "ALMOCO", modality: "Musculação", durationMinutes: 60, notes: "Estabilidade Core" },
    { dayOfWeek: "SEXTA", timeSlot: "MANHA", modality: "Natação", durationMinutes: 60, notes: "Fundo aeróbio" },
    { dayOfWeek: "SEXTA", timeSlot: "NOITE", modality: "Mobilidade", durationMinutes: 45, notes: "Miofascial / Yoga" },
    { dayOfWeek: "SÁBADO", timeSlot: "MANHA", modality: "Longão Ciclismo", durationMinutes: 200, notes: "Treino de Estrada T1" },
    { dayOfWeek: "SÁBADO", timeSlot: "NOITE", modality: "Recuperação", durationMinutes: 30, notes: "Crioterapia / Descanso" },
    { dayOfWeek: "DOMINGO", timeSlot: "MANHA", modality: "Longão Run", durationMinutes: 140, notes: "Simulado ritmo 70.3" },
    { dayOfWeek: "DOMINGO", timeSlot: "NOITE", modality: "Descanso", durationMinutes: 0, notes: "Sono anabólico" }
  ],
  goal: {
    title: "Ironman 70.3 Cascavel",
    subtitle: "Triatlo de Média Distância",
    targetDate: "2018-10-18",
    daysRemaining: 42,
    weeksRemaining: 6,
    currentPhase: "Fase Específica • Bloco 2",
    priority: "A",
    cyclingTargetKm: 350.0,
    cyclingDoneKm: 280.0,
    runningTargetKm: 160.0,
    runningDoneKm: 140.0,
    swimmingTargetKm: 40.0,
    swimmingDoneKm: 32.0,
    strengthTargetSessions: 10,
    strengthDoneSessions: 8
  },
  weeklyDiagnosis: {
    weekNumber: 36,
    year: 2018,
    totalDistanceKm: 215.0,
    totalDurationFormatted: "12h 45m",
    compliancePercentage: 84,
    executedHours: 51.6,
    plannedHours: 63.5,
    executedTss: 1350,
    plannedTss: 1650,
    swimCompliance: 95,
    swimDoneDistanceKm: 3.8,
    swimTargetDistanceKm: 4.0,
    swimTimeFormatted: "1h 35m / 1h 40m",
    bikeCompliance: 89,
    bikeDoneDistanceKm: 47.0,
    bikeTargetDistanceKm: 122.0,
    bikeTimeFormatted: "1h 30m / 4h 15m",
    runCompliance: 0,
    runMissedCount: 1,
    runDoneDistanceKm: 0.0,
    runTargetDistanceKm: 60.0,
    runTimeFormatted: "0h 00m / 4h 45m",
    strengthCompliance: 80,
    strengthDoneSessions: 1,
    strengthTargetSessions: 2,
    strengthTimeFormatted: "0h 30m / 1h 30m",
    coachDiagnosisNotes: "Atenção ao broncoespasmo de quarta-feira. Reduzimos a intensidade do tiro para evitar gatilho asmático. Foco na cadência de bike e hidratação nos 28km de domingo."
  },
  workouts: [
    {
      id: 1,
      title: "Natação Fartlek",
      date: "2018-09-03",
      dayOfWeek: "SEGUNDA",
      weekNumber: 36,
      modality: "NATACAO",
      sessionType: "FARTLEK",
      status: "COMPLETED",
      borderIndicatorColor: "CYAN",
      plannedDistanceKm: 2.0,
      actualDistanceKm: 2.0,
      plannedDurationMinutes: 50,
      actualDurationMinutes: 45,
      plannedPace: "1:45",
      actualPace: "1:42",
      actualHeartRateAvg: 142,
      actualRpe: 22,
      actualTss: 38
    },
    {
      id: 2,
      title: "Fortalecimento",
      date: "2018-09-03",
      dayOfWeek: "SEGUNDA",
      weekNumber: 36,
      modality: "MUSCULACAO",
      sessionType: "CORE",
      status: "PARTIAL",
      borderIndicatorColor: "AMBER",
      plannedDurationMinutes: 50,
      actualDurationMinutes: 45,
      actualRpe: 7,
      stage1Title: "Membros Superiores & Ombros",
      stage1Desc: "5 séries de exercícios de estabilidade escapular."
    },
    {
      id: 3,
      title: "Bike Regenerativo",
      date: "2018-09-03",
      dayOfWeek: "SEGUNDA",
      weekNumber: 36,
      modality: "CICLISMO",
      sessionType: "REGENERATIVO",
      status: "COMPLETED",
      borderIndicatorColor: "LIME",
      plannedDistanceKm: 20.0,
      actualDistanceKm: 20.5,
      plannedDurationMinutes: 45,
      actualDurationMinutes: 43,
      actualCadence: 92,
      actualHeartRateAvg: 115,
      actualTss: 28
    },
    {
      id: 4,
      title: "Bike Intervalos",
      date: "2018-09-04",
      dayOfWeek: "TERÇA",
      weekNumber: 36,
      modality: "CICLISMO",
      sessionType: "INTERVALADO_Z5",
      status: "COMPLETED",
      borderIndicatorColor: "LIME",
      plannedDistanceKm: 45.0,
      actualDistanceKm: 47.0,
      plannedDurationMinutes: 90,
      actualDurationMinutes: 92,
      actualHeartRateAvg: 158,
      actualCadence: 94,
      actualTss: 88,
      actualRpe: 24
    },
    {
      id: 5,
      title: "Corrida Tiros Z5",
      date: "2018-09-05",
      dayOfWeek: "QUARTA",
      weekNumber: 36,
      modality: "CORRIDA",
      sessionType: "INTERVALADO_Z5",
      status: "PARTIAL",
      borderIndicatorColor: "CORAL",
      plannedDistanceKm: 12.0,
      plannedDurationMinutes: 60,
      plannedPace: "03:45 /km",
      plannedHeartRateZone: "ZONA 5",
      plannedHeartRateBpm: 172,
      plannedCadence: 184,
      plannedTss: 84,
      plannedBorgScale: 8,
      plannedBorgLabel: "MUITO DIFÍCIL",
      actualDistanceKm: 8.50,
      actualDurationMinutes: 44,
      actualDurationSeconds: 28,
      actualPace: "03:48 /km",
      actualBestKmPace: "03:22",
      actualHeartRateAvg: 168,
      actualHeartRateMax: 181,
      actualCadence: 182,
      actualTss: 63,
      actualRpe: 9,
      actualRpeLabel: "Exaustão / Fadiga Extrema",
      stage1Title: "Etapa 1: Aquecimento Gradual (3.0 Km)",
      stage1Desc: "3.0 km em 15 min (pace 5:00/km) + 4 retas dinâmicas de 60m para ativação neuromuscular.",
      stage2Title: "Etapa 2: Bloco Principal de 800m Tiros X6",
      stage2Desc: "6 séries de 800m no ritmo alvo (03:30/km previsto por volta), intervalos de 1min de trote ativo leve entre repetições.",
      stage3Title: "Etapa 3: Desaquecimento Regenerativo (1.5 Km)",
      stage3Desc: "1.5km trote leve Z1 (5:10/km) + 10 min de descompressão muscular na grama.",
      athleteFeedbackNotes: "Interrupção Preventiva no 5º Tiro. Senti um leve desconforto no posterior da coxa direita logo na transição do 5º para o 6º tiro. Os primeiros 5 saíram muito fortes (médio 3:34), mas a musculatura pesou subitamente. Preferi não forçar os últimos 2 tiros e fechar o treino em trote leve para segurança.",
      athleteFeedbackTime: "05/09 às 21:05",
      preventionFlag: true,
      syncSource: "Garmin Connect 07:42",
      deviceName: "Garmin Forerunner 955",
      z5SecondsPlanned: 840,
      z5SecondsActual: 1050,
      z4SecondsPlanned: 720,
      z4SecondsActual: 825,
      z3SecondsPlanned: 240,
      z3SecondsActual: 312,
      z2SecondsPlanned: 1080,
      z2SecondsActual: 490,
      z1SecondsPlanned: 600,
      z1SecondsActual: 240,
      systemDiagnosis: "Detectamos interrupção precoce no 6º tiro por fadiga/desconforto. O algoritmo recalibrou automaticamente o treino de amanhã para Natação Regenerativa Z1 + liberação miofascial. Cadência e ritmo nos primeiros 5 tiros mantiveram-se dentro da meta.",
      autoAdjustSuggested: true,
      autoAdjustApplied: true,
      aiEngineVersion: "Motor IA v2.4"
    },
    {
      id: 6,
      title: "Ciclismo Cadência",
      date: "2018-09-05",
      dayOfWeek: "QUARTA",
      weekNumber: 36,
      modality: "CICLISMO",
      sessionType: "TEMPO_RUN",
      status: "COMPLETED",
      borderIndicatorColor: "CYAN",
      plannedDistanceKm: 35.0,
      actualDistanceKm: 35.0,
      plannedDurationMinutes: 75,
      actualDurationMinutes: 72,
      actualHeartRateAvg: 132,
      actualCadence: 96,
      actualTss: 55
    },
    {
      id: 7,
      title: "Core & Lombar",
      date: "2018-09-05",
      dayOfWeek: "QUARTA",
      weekNumber: 36,
      modality: "MUSCULACAO",
      sessionType: "CORE",
      status: "COMPLETED",
      borderIndicatorColor: "LIME",
      plannedDurationMinutes: 30,
      actualDurationMinutes: 30,
      actualRpe: 6,
      stage1Title: "Estabilidade Lombar",
      stage1Desc: "4 séries de pranchas e pontes com controle respiratório."
    },
    {
      id: 8,
      title: "Natação Educativos",
      date: "2018-09-06",
      dayOfWeek: "QUINTA",
      weekNumber: 36,
      modality: "NATACAO",
      sessionType: "FARTLEK",
      status: "COMPLETED",
      borderIndicatorColor: "CYAN",
      plannedDistanceKm: 1.8,
      actualDistanceKm: 1.8,
      plannedDurationMinutes: 45,
      actualDurationMinutes: 45,
      plannedPace: "1:50",
      actualPace: "1:48",
      actualHeartRateAvg: 138,
      actualRpe: 22,
      actualTss: 34
    },
    {
      id: 9,
      title: "Tempo Run",
      date: "2018-09-07",
      dayOfWeek: "SEXTA",
      weekNumber: 36,
      modality: "CORRIDA",
      sessionType: "TEMPO_RUN",
      status: "PLANNED",
      borderIndicatorColor: "SLATE",
      plannedDistanceKm: 14.0,
      plannedDurationMinutes: 65,
      plannedPace: "4:15",
      plannedHeartRateBpm: 158
    },
    {
      id: 10,
      title: "Natação Fundo Z2",
      date: "2018-09-07",
      dayOfWeek: "SEXTA",
      weekNumber: 36,
      modality: "NATACAO",
      sessionType: "LONGO",
      status: "PLANNED",
      borderIndicatorColor: "SLATE",
      plannedDistanceKm: 3.0,
      plannedDurationMinutes: 50,
      plannedPace: "1:40",
      plannedHeartRateBpm: 135
    },
    {
      id: 11,
      title: "Miofascial & Mobilidade",
      date: "2018-09-07",
      dayOfWeek: "SEXTA",
      weekNumber: 36,
      modality: "MOBILIDADE",
      sessionType: "REGENERATIVO",
      status: "PLANNED",
      borderIndicatorColor: "SLATE",
      plannedDurationMinutes: 40
    },
    {
      id: 12,
      title: "Ciclismo Rodagem",
      date: "2018-09-08",
      dayOfWeek: "SÁBADO",
      weekNumber: 36,
      modality: "CICLISMO",
      sessionType: "LONGO",
      status: "PLANNED",
      borderIndicatorColor: "SLATE",
      plannedDistanceKm: 95.0,
      plannedDurationMinutes: 195,
      plannedCadence: 90,
      plannedHeartRateBpm: 135
    },
    {
      id: 13,
      title: "Corrida Transição T2",
      date: "2018-09-08",
      dayOfWeek: "SÁBADO",
      weekNumber: 36,
      modality: "TRANSICAO",
      sessionType: "TEMPO_RUN",
      status: "PLANNED",
      borderIndicatorColor: "SLATE",
      plannedDistanceKm: 6.0,
      plannedDurationMinutes: 30,
      plannedPace: "4:20",
      plannedHeartRateBpm: 160
    },
    {
      id: 14,
      title: "Long Run 28k",
      date: "2018-09-09",
      dayOfWeek: "DOMINGO",
      weekNumber: 36,
      modality: "CORRIDA",
      sessionType: "LONGO",
      status: "PLANNED",
      borderIndicatorColor: "SLATE",
      plannedDistanceKm: 28.0,
      plannedDurationMinutes: 140,
      plannedPace: "4:45",
      plannedHeartRateBpm: 152
    }
  ]
};

export const api = {
  getSessionUser: async () => {
    const res = await apiClient.get('/auth/me');
    return res.data;
  },
  login: async (email, password) => {
    const res = await apiClient.post('/auth/login', { email, password });
    return res.data;
  },
  getWeeklyCalendar: async (athleteId, week = 36, year = 2018) => {
    if (!athleteId) {
      return { weekNumber: week, year, workouts: [], weeklyDiagnosis: null };
    }
    try {
      const res = await apiClient.get('/calendar/weekly', { params: { athleteId, week, year } });
      return res.data;
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) throw err;
      return { weekNumber: week, year, workouts: [], weeklyDiagnosis: null };
    }
  },
  getMonthlyCalendar: async (athleteId, month = 9, year = 2018) => {
    if (!athleteId) {
      return { month, year, workouts: [], targetGoals: [], totalVolumeKm: 0, totalTss: 0, monthlyTargetKm: 0, monthlyTargetTss: 0 };
    }
    try {
      const res = await apiClient.get('/calendar/monthly', { params: { athleteId, month, year } });
      return res.data;
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) throw err;
      return {
        month,
        year,
        workouts: [],
        targetGoals: [],
        totalVolumeKm: 0,
        totalTss: 0,
        monthlyTargetKm: 0,
        monthlyTargetTss: 0,
        fatigueAtl: 0,
        formTsb: 0
      };
    }
  },
  getAthleteDetails: async (athleteId) => {
    const targetId = athleteId || 'me';
    const athRes = await apiClient.get(`/athletes/${targetId}`);
    const resolvedId = athRes.data?.id || athleteId;
    const [bioRes, medRes, avlRes, goalRes] = await Promise.all([
      apiClient.get(`/athletes/${resolvedId}/biometrics`).catch(() => ({ data: {} })),
      apiClient.get(`/athletes/${resolvedId}/medical-record`).catch(() => ({ data: {} })),
      apiClient.get(`/athletes/${resolvedId}/availability`).catch(() => ({ data: [] })),
      apiClient.get(`/athletes/${resolvedId}/goals`).catch(() => ({ data: [] }))
    ]);
    return {
      athlete: athRes.data,
      biometrics: bioRes.data || {},
      medicalRecord: medRes.data || {},
      availability: avlRes.data || [],
      goals: goalRes.data || []
    };
  },
  updateWorkout: async (id, data) => {
    const res = await apiClient.put(`/workouts/${id}`, data);
    return res.data;
  },
  applyAutoAdjust: async (id) => {
    const res = await apiClient.post(`/workouts/${id}/auto-adjust`);
    return res.data;
  },
  getWorkoutTelemetry: async (id) => {
    const res = await apiClient.get(`/workouts/${id}/telemetry`, { timeout: 30000 });
    return res.data;
  },
  getGarminStatus: async (athleteId) => {
    const res = await apiClient.get('/garmin/status', { params: { athleteId }, timeout: 20000 });
    return res.data;
  },
  connectGarmin: async (athleteId, apiKey) => {
    const res = await apiClient.post('/garmin/connect', { athleteId, apiKey }, { timeout: 25000 });
    return res.data;
  },
  syncGarminActivities: async (athleteId, daysBack = 0, limit = 30) => {
    const res = await apiClient.post('/garmin/sync', { athleteId, daysBack, limit }, { timeout: 60000 });
    return res.data;
  },
  disconnectGarmin: async (athleteId) => {
    const res = await apiClient.delete('/garmin/disconnect', { params: { athleteId }, timeout: 15000 });
    return res.data;
  }
};
