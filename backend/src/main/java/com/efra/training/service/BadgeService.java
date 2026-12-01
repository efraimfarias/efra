package com.efra.training.service;

import com.efra.training.model.*;
import com.efra.training.repository.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class BadgeService {

    private final AthleteBadgeRepository badgeRepository;
    private final AthleteRepository athleteRepository;
    private final WorkoutSessionRepository workoutRepository;
    private final PersonalRecordRepository recordRepository;
    private final PersonalRecordService personalRecordService;
    private final TargetGoalRepository goalRepository;
    private final ObjectMapper objectMapper;

    private record BadgeDef(
            String key,
            String title,
            String category,
            String tier,
            int xp,
            String icon,
            String objectiveText,
            double targetValue,
            String unit,
            String recordKey,
            boolean supportsManualRecord
    ) {}

    /**
     * Unified non-duplicated catalog combining all achievement Badges and all 46 Personal Record marks.
     */
    private static final List<BadgeDef> CATALOG = List.of(
            // 1. INÍCIO & ADESÃO (START)
            new BadgeDef("FIRST_WORKOUT", "Primeiro Passo", "START", "BRONZE", 50, "flag",
                    "Conclua seu 1º treino realizado na planilha.", 1, "treino", null, false),
            new BadgeDef("TEN_SESSIONS", "Ritmo Engrenado", "START", "BRONZE", 100, "bolt",
                    "Complete 10 treinos registrados como realizados.", 10, "treinos", null, false),
            new BadgeDef("FIFTY_SESSIONS", "Atleta Consistente", "START", "OURO", 400, "military_tech",
                    "Complete 50 treinos realizados no sistema.", 50, "treinos", null, false),
            new BadgeDef("CENTURY_SESSIONS", "Centurião EFRA", "START", "LENDARIO", 800, "workspace_premium",
                    "Complete 100 treinos realizados.", 100, "treinos", null, false),
            new BadgeDef("EVENT_PLANNER", "Foco no Alvo", "START", "BRONZE", 100, "target",
                    "Cadastre pelo menos 1 Evento Esportivo no calendário.", 1, "evento", null, false),

            // 2. CORRIDA (RUN_WALK) — Tiros, Distâncias Clássicas, Pace & Longões (Zero Duplicatas)
            new BadgeDef("RUN_400M", "Tiro 400 m", "RUN_WALK", "BRONZE", 60, "sprint",
                    "Complete ou registre sua melhor marca nos 400 m.", 1, "marca", "RUN_400M", true),
            new BadgeDef("RUN_800M", "Tiro 800 m", "RUN_WALK", "BRONZE", 70, "sprint",
                    "Complete ou registre sua melhor marca nos 800 m.", 1, "marca", "RUN_800M", true),
            new BadgeDef("RUN_1000M", "Tiro 1.000 m", "RUN_WALK", "BRONZE", 80, "sprint",
                    "Complete ou registre sua melhor marca nos 1.000 m.", 1, "marca", "RUN_1000M", true),
            new BadgeDef("RUN_1K", "Melhor 1 km", "RUN_WALK", "BRONZE", 80, "timer",
                    "Complete 1 km contínuo e registre seu menor tempo.", 1, "km", "RUN_1K", true),
            new BadgeDef("RUN_3K", "Desafio 3 km", "RUN_WALK", "BRONZE", 100, "directions_run",
                    "Complete uma corrida de pelo menos 3 km.", 3, "km", "RUN_3K", true),
            new BadgeDef("RUN_5K", "Primeiros 5 km", "RUN_WALK", "BRONZE", 120, "directions_run",
                    "Complete 5 km em uma sessão e registre sua melhor marca.", 5, "km", "RUN_5K", true),
            new BadgeDef("RUN_10K", "Corredor 10 km", "RUN_WALK", "PRATA", 220, "directions_run",
                    "Complete 10 km em uma sessão e acompanhe seu recorde.", 10, "km", "RUN_10K", true),
            new BadgeDef("RUN_15K", "Resistência 15 km", "RUN_WALK", "PRATA", 300, "directions_run",
                    "Complete 15 km em uma sessão e registre seu tempo.", 15, "km", "RUN_15K", true),
            new BadgeDef("RUN_21K", "Meia Maratonista (21,1 km)", "RUN_WALK", "OURO", 450, "emoji_events",
                    "Complete a Meia Maratona (21,1 km) e salve sua marca.", 21.1, "km", "RUN_21K", true),
            new BadgeDef("RUN_42K", "Maratonista (42,2 km)", "RUN_WALK", "LENDARIO", 1000, "trophy",
                    "Complete a Maratona (42,2 km) e registre seu tempo histórico.", 42.2, "km", "RUN_42K", true),
            new BadgeDef("RUN_BEST_PACE_5K", "Melhor Pace (≥ 5 km)", "RUN_WALK", "OURO", 350, "speed",
                    "Registre seu melhor pace médio em corridas de 5 km ou mais.", 1, "marca", "RUN_BEST_PACE_5K", true),
            new BadgeDef("RUN_MAX_DIST", "Maior Distância (Longão)", "RUN_WALK", "PRATA", 200, "straighten",
                    "Superar seu recorde de distância máxima em uma corrida.", 1, "marca", "RUN_MAX_DIST", true),
            new BadgeDef("RUN_MAX_TIME", "Maior Tempo Correndo", "RUN_WALK", "PRATA", 180, "schedule",
                    "Registre a maior duração contínua em um treino de corrida.", 1, "marca", "RUN_MAX_TIME", true),
            new BadgeDef("RUN_MAX_ELEV", "Maior Elevação em Corrida", "RUN_WALK", "PRATA", 220, "terrain",
                    "Conquiste seu maior ganho de elevação em uma única corrida.", 1, "marca", "RUN_MAX_ELEV", true),
            new BadgeDef("RUN_100K_MONTH", "Centena no Asfalto", "RUN_WALK", "OURO", 350, "route",
                    "Acumule 100 km de corrida dentro de um único mês.", 100, "km", null, false),

            // 3. CICLISMO (CYCLING) — Distâncias, Elevação, Velocidade & Potência
            new BadgeDef("BIKE_40K", "Pelotão 40K", "CYCLING", "BRONZE", 100, "directions_bike",
                    "Pedale pelo menos 40 km em uma única sessão.", 40, "km", null, false),
            new BadgeDef("BIKE_100K", "Gran Fondo 100K", "CYCLING", "OURO", 450, "directions_bike",
                    "Conclua um pedal de 100 km ou mais no mesmo dia.", 100, "km", null, false),
            new BadgeDef("BIKE_MAX_DIST", "Maior Distância em 1 Dia", "CYCLING", "PRATA", 220, "route",
                    "Registre sua maior distância percorrida em um único pedal.", 1, "marca", "BIKE_MAX_DIST", true),
            new BadgeDef("BIKE_MAX_TIME", "Maior Tempo na Bicicleta", "CYCLING", "PRATA", 200, "schedule",
                    "Registre seu treino de ciclismo com maior duração.", 1, "marca", "BIKE_MAX_TIME", true),
            new BadgeDef("BIKE_MAX_ELEV", "Rei da Montanha (Elevação)", "CYCLING", "OURO", 350, "landscape",
                    "Alcance seu maior ganho de elevação acumulada no ciclismo.", 1, "marca", "BIKE_MAX_ELEV", true),
            new BadgeDef("BIKE_BEST_SPD_20K", "Vel. Média (> 20 km)", "CYCLING", "BRONZE", 140, "speed",
                    "Registre sua maior velocidade média em pedais acima de 20 km.", 1, "marca", "BIKE_BEST_SPD_20K", true),
            new BadgeDef("BIKE_BEST_SPD_40K", "Vel. Média (> 40 km)", "CYCLING", "OURO", 320, "speed",
                    "Registre sua maior velocidade média em pedais acima de 40 km.", 1, "marca", "BIKE_BEST_SPD_40K", true),
            new BadgeDef("BIKE_PWR_5S", "Potência 5 seg (Sprint)", "CYCLING", "BRONZE", 140, "bolt",
                    "Registre seu pico máximo de potência de sprint (5 s).", 1, "marca", "BIKE_PWR_5S", true),
            new BadgeDef("BIKE_PWR_1M", "Potência 1 min (Anaeróbio)", "CYCLING", "PRATA", 200, "bolt",
                    "Registre sua melhor potência anaeróbia sustentada em 1 min.", 1, "marca", "BIKE_PWR_1M", true),
            new BadgeDef("BIKE_PWR_5M", "Potência 5 min (VO2Max)", "CYCLING", "PRATA", 260, "bolt",
                    "Registre sua melhor potência aeróbia máxima em 5 min.", 1, "marca", "BIKE_PWR_5M", true),
            new BadgeDef("BIKE_PWR_20M_FTP", "Motor FTP (20 min)", "CYCLING", "OURO", 400, "electric_bolt",
                    "Registre sua maior potência média de 20 min / FTP no ciclismo.", 1, "marca", "BIKE_PWR_20M_FTP", true),
            new BadgeDef("BIKE_PWR_60M", "Potência 60 min (Limiar)", "CYCLING", "LENDARIO", 600, "electric_bolt",
                    "Registre sua melhor potência sustentada por 60 minutos.", 1, "marca", "BIKE_PWR_60M", true),

            // 4. NATAÇÃO (SWIMMING) — Provas Clássicas, Pace & Metragem
            new BadgeDef("SWIM_50M", "Velocidade 50 m", "SWIMMING", "BRONZE", 80, "pool",
                    "Registre seu melhor tempo nos 50 m de natação.", 1, "marca", "SWIM_50M", true),
            new BadgeDef("SWIM_100M", "Série 100 m", "SWIMMING", "BRONZE", 100, "pool",
                    "Registre seu melhor tempo nos 100 m de natação.", 1, "marca", "SWIM_100M", true),
            new BadgeDef("SWIM_200M", "Série 200 m", "SWIMMING", "BRONZE", 120, "pool",
                    "Registre seu melhor tempo nos 200 m de natação.", 1, "marca", "SWIM_200M", true),
            new BadgeDef("SWIM_400M", "Prova 400 m", "SWIMMING", "PRATA", 180, "pool",
                    "Nade 400 m ou mais e registre sua melhor marca.", 400, "m", "SWIM_400M", true),
            new BadgeDef("SWIM_800M", "Fundo 800 m", "SWIMMING", "PRATA", 220, "pool",
                    "Nade 800 m ou mais e registre seu melhor tempo.", 800, "m", "SWIM_800M", true),
            new BadgeDef("SWIM_1500M", "Águas Profundas (1.500 m)", "SWIMMING", "OURO", 320, "pool",
                    "Nade pelo menos 1.500 m em uma sessão e registre sua marca.", 1500, "m", "SWIM_1500M", true),
            new BadgeDef("SWIM_3000M", "Travessia 3.000 m", "SWIMMING", "LENDARIO", 500, "waves",
                    "Nade 3.000 m ou mais em uma única sessão.", 3000, "m", null, false),
            new BadgeDef("SWIM_BEST_PACE", "Melhor Pace (/100m)", "SWIMMING", "PRATA", 250, "speed",
                    "Mantenha seu ritmo mais rápido por 100 m em ≥ 300 m nadados.", 1, "marca", "SWIM_BEST_PACE", true),
            new BadgeDef("SWIM_MAX_METERS", "Maior Metragem na Sessão", "SWIMMING", "PRATA", 200, "waves",
                    "Registre seu recorde de volume máximo em uma sessão na água.", 1, "marca", "SWIM_MAX_METERS", true),

            // 5. MUSCULAÇÃO & MULTIESPORTE (GYM_MULTI)
            new BadgeDef("GYM_5_SESSIONS", "Base Blindada", "GYM_MULTI", "BRONZE", 120, "fitness_center",
                    "Conclua 5 treinos de Musculação / Força.", 5, "sess", null, false),
            new BadgeDef("TRI_BRICK", "Espírito Multiesporte", "GYM_MULTI", "PRATA", 250, "sync_alt",
                    "Realize pelo menos 1 treino de Triathlon / Multiesporte.", 1, "sess", null, false),
            new BadgeDef("GYM_MAX_TONNAGE", "Titã de Aço (Tonelagem)", "GYM_MULTI", "OURO", 350, "fitness_center",
                    "Registre sua maior tonelagem acumulada em um treino de força.", 1, "marca", "GYM_MAX_TONNAGE", true),
            new BadgeDef("GYM_SQUAT_1RM", "Agachamento (Carga Máx.)", "GYM_MULTI", "PRATA", 200, "exercise",
                    "Registre sua carga máxima (1RM ou série máxima) no Agachamento.", 1, "marca", "GYM_SQUAT_1RM", true),
            new BadgeDef("GYM_DEADLIFT_1RM", "Levantamento Terra (Máx.)", "GYM_MULTI", "OURO", 250, "exercise",
                    "Registre sua carga máxima no Levantamento Terra.", 1, "marca", "GYM_DEADLIFT_1RM", true),
            new BadgeDef("GYM_BENCH_1RM", "Supino (Carga Máx.)", "GYM_MULTI", "PRATA", 200, "exercise",
                    "Registre sua carga máxima no Supino.", 1, "marca", "GYM_BENCH_1RM", true),
            new BadgeDef("GYM_OHP_1RM", "Desenvolvimento (Máx.)", "GYM_MULTI", "BRONZE", 150, "exercise",
                    "Registre sua carga máxima no Desenvolvimento de ombros.", 1, "marca", "GYM_OHP_1RM", true),
            new BadgeDef("GYM_ROW_1RM", "Remada (Carga Máx.)", "GYM_MULTI", "BRONZE", 150, "exercise",
                    "Registre sua carga máxima na Remada.", 1, "marca", "GYM_ROW_1RM", true),
            new BadgeDef("GYM_MAX_PUSHUPS", "Máximo de Flexões Seguidas", "GYM_MULTI", "BRONZE", 120, "accessibility_new",
                    "Registre seu recorde de repetições seguidas na Flexão de braço.", 1, "marca", "GYM_MAX_PUSHUPS", true),
            new BadgeDef("GYM_MAX_PULLUPS", "Máximo de Barras Fixas", "GYM_MULTI", "PRATA", 220, "accessibility_new",
                    "Registre seu recorde de repetições seguidas na Barra Fixa.", 1, "marca", "GYM_MAX_PULLUPS", true),
            new BadgeDef("GYM_MAX_CRUNCHES", "Máximo de Abdominais", "GYM_MULTI", "BRONZE", 120, "accessibility_new",
                    "Registre seu recorde máximo de repetições de Abdominais.", 1, "marca", "GYM_MAX_CRUNCHES", true),

            // 6. CONSISTÊNCIA & VOLUME (CONSISTENCY)
            new BadgeDef("WEEK_WARRIOR", "Semana 100% Verde", "CONSISTENCY", "PRATA", 180, "verified",
                    "Feche semanas inteiras cumprindo todos os treinos planejados.", 1, "sem", "CONSISTENCY_GREEN_WEEKS_STREAK", false),
            new BadgeDef("CONSISTENCY_WEEK_KM", "Maior Volume Semanal (km)", "CONSISTENCY", "PRATA", 220, "calendar_view_week",
                    "Acumule sua maior quilometragem somada dentro de uma semana.", 1, "marca", "CONSISTENCY_WEEK_KM", false),
            new BadgeDef("CONSISTENCY_WEEK_HOURS", "Maior Volume Semanal (Horas)", "CONSISTENCY", "PRATA", 220, "hourglass_top",
                    "Acumule seu maior total de horas treinadas em uma semana.", 1, "marca", "CONSISTENCY_WEEK_HOURS", false),
            new BadgeDef("CONSISTENCY_MONTH_KM", "Maior Volume Mensal (km)", "CONSISTENCY", "OURO", 350, "calendar_month",
                    "Alcance sua maior quilometragem total dentro de um mês.", 1, "marca", "CONSISTENCY_MONTH_KM", false),
            new BadgeDef("CONSISTENCY_DAY_STREAK", "Sequência Máxima de Dias", "CONSISTENCY", "BRONZE", 120, "local_fire_department",
                    "Registre sua maior sequência consecutiva de dias treinando.", 1, "dias", "CONSISTENCY_DAY_STREAK", false),
            new BadgeDef("STREAK_7D", "Semana Imparável (7 dias)", "CONSISTENCY", "PRATA", 300, "local_fire_department",
                    "Treine 7 dias seguidos mantendo consistência máxima.", 7, "dias", null, false),
            new BadgeDef("STREAK_30D", "Hábito Inquebrável (30 dias)", "CONSISTENCY", "LENDARIO", 1000, "whatshot",
                    "Alcance uma sequência de 30 dias seguidos treinando.", 30, "dias", null, false)
    );

    @Transactional
    public Map<String, Object> evaluateAndGetBadges(Long athleteId) {
        return evaluateAndGetBadges(athleteId, false);
    }

    @Transactional
    public Map<String, Object> evaluateAndGetBadges(Long athleteId, boolean recalculateRecordsFromHistory) {
        Athlete athlete = athleteRepository.findById(athleteId).orElse(null);
        List<PersonalRecord> prs = recalculateRecordsFromHistory
                ? personalRecordService.recalculateAllFromHistory(athleteId)
                : personalRecordService.ensureAndGetRecords(athleteId);

        Map<String, PersonalRecord> recordMap = new HashMap<>();
        for (PersonalRecord pr : prs) {
            recordMap.put(pr.getRecordKey(), pr);
        }

        List<WorkoutSession> sessions = workoutRepository.findByAthleteId(athleteId);
        List<TargetGoal> goals = goalRepository.findByAthleteId(athleteId);

        Map<String, AthleteBadge> persistedMap = new HashMap<>();
        for (AthleteBadge b : badgeRepository.findByAthleteId(athleteId)) {
            persistedMap.put(b.getBadgeKey(), b);
        }

        int realizedCount = 0;
        double maxRunDist = 0;
        Map<String, Double> runMonthKm = new HashMap<>();

        double maxBikeDist = 0;
        double maxSwimMeters = 0;

        int gymSessionsCount = 0;
        int multiSessionsCount = 0;

        Set<LocalDate> trainedDays = new TreeSet<>();
        Map<LocalDate, Boolean> weekHasWorkouts = new HashMap<>();
        Map<LocalDate, Boolean> weekAllRealized = new HashMap<>();

        Map<String, LocalDate> unlockDateHint = new HashMap<>();
        Map<String, Long> unlockWorkoutHint = new HashMap<>();

        List<WorkoutSession> sorted = new ArrayList<>(sessions);
        sorted.sort(Comparator.comparing(WorkoutSession::getDate, Comparator.nullsLast(Comparator.naturalOrder())));

        for (WorkoutSession s : sorted) {
            boolean realized = isRealized(s);
            if (s.getDate() != null) {
                LocalDate monday = s.getDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                weekHasWorkouts.put(monday, true);
                if (!realized) {
                    weekAllRealized.put(monday, false);
                } else {
                    weekAllRealized.putIfAbsent(monday, true);
                }
            }

            if (!realized) continue;

            realizedCount++;
            if (s.getDate() != null) trainedDays.add(s.getDate());
            LocalDate wDate = s.getDate() != null ? s.getDate() : LocalDate.now();

            String grp = resolveGroup(s.getModality());
            double dist = s.getActualDistanceKm() != null ? s.getActualDistanceKm() : 0.0;

            if ("RUN_WALK".equals(grp)) {
                if (dist > maxRunDist) maxRunDist = dist;
                if (s.getDate() != null) {
                    String ym = s.getDate().toString().substring(0, 7);
                    runMonthKm.merge(ym, dist, Double::sum);
                }
                if (dist >= 3.0) { unlockDateHint.putIfAbsent("RUN_3K", wDate); unlockWorkoutHint.putIfAbsent("RUN_3K", s.getId()); }
                if (dist >= 5.0) { unlockDateHint.putIfAbsent("RUN_5K", wDate); unlockWorkoutHint.putIfAbsent("RUN_5K", s.getId()); }
                if (dist >= 10.0) { unlockDateHint.putIfAbsent("RUN_10K", wDate); unlockWorkoutHint.putIfAbsent("RUN_10K", s.getId()); }
                if (dist >= 15.0) { unlockDateHint.putIfAbsent("RUN_15K", wDate); unlockWorkoutHint.putIfAbsent("RUN_15K", s.getId()); }
                if (dist >= 21.1) { unlockDateHint.putIfAbsent("RUN_21K", wDate); unlockWorkoutHint.putIfAbsent("RUN_21K", s.getId()); }
                if (dist >= 42.2) { unlockDateHint.putIfAbsent("RUN_42K", wDate); unlockWorkoutHint.putIfAbsent("RUN_42K", s.getId()); }
            } else if ("CYCLING".equals(grp)) {
                if (dist > maxBikeDist) maxBikeDist = dist;
                if (dist >= 40.0) { unlockDateHint.putIfAbsent("BIKE_40K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_40K", s.getId()); }
                if (dist >= 100.0) { unlockDateHint.putIfAbsent("BIKE_100K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_100K", s.getId()); }
            } else if ("SWIMMING".equals(grp)) {
                double meters = dist * 1000.0;
                if (meters > maxSwimMeters) maxSwimMeters = meters;
                if (meters >= 400.0) { unlockDateHint.putIfAbsent("SWIM_400M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_400M", s.getId()); }
                if (meters >= 800.0) { unlockDateHint.putIfAbsent("SWIM_800M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_800M", s.getId()); }
                if (meters >= 1500.0) { unlockDateHint.putIfAbsent("SWIM_1500M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_1500M", s.getId()); }
                if (meters >= 3000.0) { unlockDateHint.putIfAbsent("SWIM_3000M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_3000M", s.getId()); }
            } else if ("GYM_STRENGTH".equals(grp)) {
                gymSessionsCount++;
            } else if ("MULTISPORT".equals(grp)) {
                multiSessionsCount++;
                unlockDateHint.putIfAbsent("TRI_BRICK", wDate);
                unlockWorkoutHint.putIfAbsent("TRI_BRICK", s.getId());
            }

            if (realizedCount == 1) { unlockDateHint.putIfAbsent("FIRST_WORKOUT", wDate); unlockWorkoutHint.putIfAbsent("FIRST_WORKOUT", s.getId()); }
            if (realizedCount == 10) { unlockDateHint.putIfAbsent("TEN_SESSIONS", wDate); unlockWorkoutHint.putIfAbsent("TEN_SESSIONS", s.getId()); }
            if (realizedCount == 50) { unlockDateHint.putIfAbsent("FIFTY_SESSIONS", wDate); unlockWorkoutHint.putIfAbsent("FIFTY_SESSIONS", s.getId()); }
            if (realizedCount == 100) { unlockDateHint.putIfAbsent("CENTURY_SESSIONS", wDate); unlockWorkoutHint.putIfAbsent("CENTURY_SESSIONS", s.getId()); }
        }

        double maxRunMonthKm = runMonthKm.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);

        int greenWeeks = 0;
        for (LocalDate wk : weekHasWorkouts.keySet()) {
            if (Boolean.TRUE.equals(weekAllRealized.get(wk))) {
                greenWeeks++;
                unlockDateHint.putIfAbsent("WEEK_WARRIOR", wk);
            }
        }

        int maxDayStreak = 0;
        int cur = 0;
        LocalDate prev = null;
        for (LocalDate d : trainedDays) {
            if (prev != null && prev.plusDays(1).equals(d)) cur++;
            else cur = 1;
            if (cur > maxDayStreak) maxDayStreak = cur;
            prev = d;
        }

        int eventsCount = goals.size();

        List<Map<String, Object>> badgeDtos = new ArrayList<>();
        List<AthleteBadge> newlyUnlocked = new ArrayList<>();
        int unlockedCount = 0;
        int xpTotal = 0;

        for (BadgeDef def : CATALOG) {
            PersonalRecord pr = def.recordKey() != null ? recordMap.get(def.recordKey()) : null;
            boolean prHasValue = pr != null && pr.getNumericValue() != null;

            double currentVal = switch (def.key()) {
                case "FIRST_WORKOUT", "TEN_SESSIONS", "FIFTY_SESSIONS", "CENTURY_SESSIONS" -> realizedCount;
                case "EVENT_PLANNER" -> eventsCount > 0 ? 1 : 0;
                case "RUN_3K", "RUN_5K", "RUN_10K", "RUN_15K", "RUN_21K", "RUN_42K" ->
                        prHasValue ? def.targetValue() : maxRunDist;
                case "RUN_100K_MONTH" -> maxRunMonthKm;
                case "BIKE_40K", "BIKE_100K" -> maxBikeDist;
                case "SWIM_400M", "SWIM_800M", "SWIM_1500M" ->
                        prHasValue ? def.targetValue() : maxSwimMeters;
                case "SWIM_3000M" -> maxSwimMeters;
                case "GYM_5_SESSIONS" -> gymSessionsCount;
                case "TRI_BRICK" -> multiSessionsCount;
                case "WEEK_WARRIOR" -> prHasValue ? Math.max(greenWeeks, pr.getNumericValue()) : greenWeeks;
                case "CONSISTENCY_DAY_STREAK" -> prHasValue ? Math.max(maxDayStreak, pr.getNumericValue()) : maxDayStreak;
                case "STREAK_7D", "STREAK_30D" -> maxDayStreak;
                default -> prHasValue ? 1.0 : 0.0;
            };

            boolean unlockedNow = (currentVal >= def.targetValue()) || prHasValue;
            AthleteBadge persisted = persistedMap.get(def.key());

            LocalDate bestDateHint = prHasValue && pr.getAchievedDate() != null
                    ? pr.getAchievedDate()
                    : unlockDateHint.getOrDefault(def.key(), LocalDate.now());
            Long bestWorkoutHint = prHasValue && pr.getWorkoutId() != null
                    ? pr.getWorkoutId()
                    : unlockWorkoutHint.get(def.key());

            if (unlockedNow && persisted == null && athlete != null) {
                persisted = AthleteBadge.builder()
                        .athlete(athlete)
                        .badgeKey(def.key())
                        .unlockedDate(bestDateHint)
                        .workoutId(bestWorkoutHint)
                        .build();
                newlyUnlocked.add(persisted);
                persistedMap.put(def.key(), persisted);
            }

            boolean isUnlocked = unlockedNow || persisted != null;
            if (isUnlocked) {
                unlockedCount++;
                xpTotal += def.xp();
            }

            double clampedCur = Math.min(def.targetValue(), currentVal);
            int pct = isUnlocked ? 100 : (int) Math.min(99, Math.round((clampedCur / def.targetValue()) * 100));

            String resolvedDate = null;
            if (prHasValue && pr.getAchievedDate() != null) {
                resolvedDate = pr.getAchievedDate().toString();
            } else if (persisted != null && persisted.getUnlockedDate() != null) {
                resolvedDate = persisted.getUnlockedDate().toString();
            }

            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("badgeKey", def.key());
            dto.put("title", def.title());
            dto.put("category", def.category());
            dto.put("tier", def.tier());
            dto.put("xp", def.xp());
            dto.put("icon", def.icon());
            dto.put("objectiveText", def.objectiveText());
            dto.put("targetValue", def.targetValue());
            dto.put("currentValue", Math.round(currentVal * 10.0) / 10.0);
            dto.put("unit", def.unit());
            dto.put("progressPct", pct);
            dto.put("progressLabel", formatProgressLabel(clampedCur, def.targetValue(), def.unit(), isUnlocked, pr));
            dto.put("unlocked", isUnlocked);
            dto.put("unlockedDate", resolvedDate);

            // Unified Personal Record telemetry directly on the Badge
            dto.put("hasRecord", def.recordKey() != null);
            dto.put("recordKey", def.recordKey());
            dto.put("recordId", pr != null ? pr.getId() : null);
            dto.put("metricType", pr != null ? pr.getMetricType() : null);
            dto.put("unitLabel", pr != null ? pr.getUnitLabel() : null);
            dto.put("bestMarkDisplay", prHasValue ? pr.getDisplayValue() : null);
            dto.put("previousMarkDisplay", pr != null ? pr.getPreviousDisplayValue() : null);
            dto.put("manualEntry", pr != null && "MANUAL".equalsIgnoreCase(pr.getSourceType()));
            dto.put("supportsManualRecord", def.supportsManualRecord());

            badgeDtos.add(dto);
        }

        if (!newlyUnlocked.isEmpty()) {
            badgeRepository.saveAll(newlyUnlocked);
        }

        int level = Math.max(1, (xpTotal / 500) + 1);
        String levelName = level >= 6 ? "Lenda EFRA" : level >= 4 ? "Atleta Elite" : level >= 2 ? "Competidor" : "Iniciante";
        int nextLevelXp = level * 500;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("athleteId", athleteId);
        result.put("xpTotal", xpTotal);
        result.put("level", level);
        result.put("levelName", levelName);
        result.put("nextLevelXp", nextLevelXp);
        result.put("unlockedCount", unlockedCount);
        result.put("totalCount", CATALOG.size());
        result.put("badges", badgeDtos);
        return result;
    }

    @Transactional
    public Map<String, Object> saveManualMarkAndGetBadges(Long athleteId, Map<String, Object> body) {
        personalRecordService.saveManualRecord(athleteId, body);
        return evaluateAndGetBadges(athleteId, false);
    }

    @Transactional
    public Map<String, Object> clearManualMarkAndGetBadges(Long athleteId, Long recordId) {
        PersonalRecord target = recordRepository.findById(recordId).orElse(null);
        String clearedRecordKey = target != null ? target.getRecordKey() : null;
        personalRecordService.clearRecord(recordId);

        if (clearedRecordKey != null) {
            CATALOG.stream()
                    .filter(d -> clearedRecordKey.equals(d.recordKey()))
                    .findFirst()
                    .ifPresent(def -> badgeRepository.findByAthleteId(athleteId).stream()
                            .filter(b -> def.key().equals(b.getBadgeKey()))
                            .forEach(badgeRepository::delete));
        }
        return evaluateAndGetBadges(athleteId, false);
    }

    private String formatProgressLabel(double cur, double target, String unit, boolean unlocked, PersonalRecord pr) {
        if (unlocked && pr != null && pr.getDisplayValue() != null) {
            return "Marca atual: " + pr.getDisplayValue();
        }
        if (unlocked) {
            String t = (Math.abs(target - Math.rint(target)) < 0.05) ? String.valueOf(Math.round(target)) : String.format(Locale.US, "%.1f", target);
            if ("marca".equals(unit)) return "Conquista desbloqueada";
            return "Objetivo concluído (" + t + " " + unit + ")";
        }
        if ("marca".equals(unit)) {
            return "Sem marca registrada ainda";
        }
        String c = (Math.abs(cur - Math.rint(cur)) < 0.05) ? String.valueOf(Math.round(cur)) : String.format(Locale.US, "%.1f", cur);
        String t = (Math.abs(target - Math.rint(target)) < 0.05) ? String.valueOf(Math.round(target)) : String.format(Locale.US, "%.1f", target);
        return c + " / " + t + " " + unit;
    }

    private boolean isRealized(WorkoutSession w) {
        if ("MISSED".equalsIgnoreCase(w.getStatus()) || "PLANNED".equalsIgnoreCase(w.getStatus())) {
            return (w.getActualDistanceKm() != null && w.getActualDistanceKm() > 0)
                    || (w.getActualDurationMinutes() != null && w.getActualDurationMinutes() > 0)
                    || (w.getActualPowerWatts() != null && w.getActualPowerWatts() > 0);
        }
        return "COMPLETED".equalsIgnoreCase(w.getStatus()) || "PARTIAL".equalsIgnoreCase(w.getStatus());
    }

    private String resolveGroup(String modality) {
        if (modality == null) return "RUN_WALK";
        return switch (modality.toUpperCase()) {
            case "CICLISMO", "RIDE", "VIRTUALRIDE", "MOUNTAINBIKERIDE", "GRAVELRIDE", "EBIKERIDE" -> "CYCLING";
            case "NATACAO", "POOLSWIM", "OPENWATERSWIM" -> "SWIMMING";
            case "MUSCULACAO", "WEIGHTTRAINING", "CARDIO", "HIIT", "YOGA", "PILATES", "CROSSFIT", "FORCA" -> "GYM_STRENGTH";
            case "TRIATHLON", "MULTISPORT", "TRANSICAO" -> "MULTISPORT";
            default -> "RUN_WALK";
        };
    }
}
