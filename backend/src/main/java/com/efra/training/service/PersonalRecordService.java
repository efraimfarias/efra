package com.efra.training.service;

import com.efra.training.model.Athlete;
import com.efra.training.model.PersonalRecord;
import com.efra.training.model.WorkoutSession;
import com.efra.training.repository.AthleteRepository;
import com.efra.training.repository.PersonalRecordRepository;
import com.efra.training.repository.WorkoutSessionRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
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
@Slf4j
public class PersonalRecordService {

    private final PersonalRecordRepository recordRepository;
    private final AthleteRepository athleteRepository;
    private final WorkoutSessionRepository workoutRepository;
    private final ObjectMapper objectMapper;

    private record RecordDef(
            String key,
            String modalityGroup,
            String subCategory,
            String title,
            String metricType,
            String unitLabel
    ) {}

    private static final List<RecordDef> CATALOG = List.of(
            // 1. CORRIDA
            new RecordDef("RUN_400M", "RUN_WALK", "SHORT_INTERVAL", "Tiro 400 m", "TIME_ASC", "tempo"),
            new RecordDef("RUN_800M", "RUN_WALK", "SHORT_INTERVAL", "Tiro 800 m", "TIME_ASC", "tempo"),
            new RecordDef("RUN_1000M", "RUN_WALK", "SHORT_INTERVAL", "Tiro 1.000 m", "TIME_ASC", "tempo"),
            new RecordDef("RUN_1K", "RUN_WALK", "CLASSIC_DISTANCE", "Melhor 1 km", "TIME_ASC", "tempo"),
            new RecordDef("RUN_3K", "RUN_WALK", "CLASSIC_DISTANCE", "Melhor 3 km", "TIME_ASC", "tempo"),
            new RecordDef("RUN_5K", "RUN_WALK", "CLASSIC_DISTANCE", "Melhor 5 km", "TIME_ASC", "tempo"),
            new RecordDef("RUN_10K", "RUN_WALK", "CLASSIC_DISTANCE", "Melhor 10 km", "TIME_ASC", "tempo"),
            new RecordDef("RUN_15K", "RUN_WALK", "CLASSIC_DISTANCE", "Melhor 15 km", "TIME_ASC", "tempo"),
            new RecordDef("RUN_21K", "RUN_WALK", "CLASSIC_DISTANCE", "Meia Maratona (21,1 km)", "TIME_ASC", "tempo"),
            new RecordDef("RUN_42K", "RUN_WALK", "CLASSIC_DISTANCE", "Maratona (42,2 km)", "TIME_ASC", "tempo"),
            new RecordDef("RUN_ULTRA_50K", "RUN_WALK", "CLASSIC_DISTANCE", "Ultramaratona (50 km)", "TIME_ASC", "tempo"),
            new RecordDef("RUN_BEST_PACE_5K", "RUN_WALK", "PACE", "Melhor Pace Médio (≥ 5 km)", "PACE_ASC", "/km"),
            new RecordDef("RUN_MAX_DIST", "RUN_WALK", "ENDURANCE", "Maior Distância (Longão)", "VALUE_DESC", "km"),
            new RecordDef("RUN_MAX_TIME", "RUN_WALK", "ENDURANCE", "Maior Tempo Correndo", "VALUE_DESC", "min"),
            new RecordDef("RUN_MAX_ELEV", "RUN_WALK", "ENDURANCE", "Maior Elevação em Corrida", "VALUE_DESC", "m"),

            // 2. CICLISMO
            new RecordDef("BIKE_MAX_DIST", "CYCLING", "ENDURANCE", "Maior Distância em 1 Dia", "VALUE_DESC", "km"),
            new RecordDef("BIKE_MAX_TIME", "CYCLING", "ENDURANCE", "Maior Tempo na Bicicleta", "VALUE_DESC", "min"),
            new RecordDef("BIKE_MAX_ELEV", "CYCLING", "ENDURANCE", "Maior Elevação Acumulada", "VALUE_DESC", "m"),
            new RecordDef("BIKE_BEST_SPD_20K", "CYCLING", "SPEED", "Melhor Vel. Média (> 20 km)", "VALUE_DESC", "km/h"),
            new RecordDef("BIKE_BEST_SPD_40K", "CYCLING", "SPEED", "Melhor Vel. Média (> 40 km)", "VALUE_DESC", "km/h"),
            new RecordDef("BIKE_PWR_5S", "CYCLING", "POWER", "Potência 5 seg (Sprint)", "VALUE_DESC", "W"),
            new RecordDef("BIKE_PWR_1M", "CYCLING", "POWER", "Potência 1 min (Anaeróbio)", "VALUE_DESC", "W"),
            new RecordDef("BIKE_PWR_5M", "CYCLING", "POWER", "Potência 5 min (VO2Max)", "VALUE_DESC", "W"),
            new RecordDef("BIKE_PWR_20M_FTP", "CYCLING", "POWER", "Potência 20 min (FTP)", "VALUE_DESC", "W"),
            new RecordDef("BIKE_PWR_60M", "CYCLING", "POWER", "Potência 60 min (Limiar)", "VALUE_DESC", "W"),

            // 3. NATAÇÃO
            new RecordDef("SWIM_50M", "SWIMMING", "SWIM_TIME", "Melhor 50 m", "TIME_ASC", "tempo"),
            new RecordDef("SWIM_100M", "SWIMMING", "SWIM_TIME", "Melhor 100 m", "TIME_ASC", "tempo"),
            new RecordDef("SWIM_200M", "SWIMMING", "SWIM_TIME", "Melhor 200 m", "TIME_ASC", "tempo"),
            new RecordDef("SWIM_400M", "SWIMMING", "SWIM_TIME", "Melhor 400 m", "TIME_ASC", "tempo"),
            new RecordDef("SWIM_800M", "SWIMMING", "SWIM_TIME", "Melhor 800 m", "TIME_ASC", "tempo"),
            new RecordDef("SWIM_1500M", "SWIMMING", "SWIM_TIME", "Melhor 1.500 m", "TIME_ASC", "tempo"),
            new RecordDef("SWIM_BEST_PACE", "SWIMMING", "PACE", "Melhor Pace Médio (/100m)", "PACE_ASC", "/100m"),
            new RecordDef("SWIM_MAX_METERS", "SWIMMING", "ENDURANCE", "Maior Metragem na Sessão", "VALUE_DESC", "m"),

            // 4. MUSCULAÇÃO / FORÇA
            new RecordDef("GYM_SQUAT_1RM", "GYM_STRENGTH", "STRENGTH_1RM", "Agachamento (Carga Máx.)", "VALUE_DESC", "kg"),
            new RecordDef("GYM_DEADLIFT_1RM", "GYM_STRENGTH", "STRENGTH_1RM", "Levantamento Terra (Máx.)", "VALUE_DESC", "kg"),
            new RecordDef("GYM_BENCH_1RM", "GYM_STRENGTH", "STRENGTH_1RM", "Supino (Carga Máx.)", "VALUE_DESC", "kg"),
            new RecordDef("GYM_OHP_1RM", "GYM_STRENGTH", "STRENGTH_1RM", "Desenvolvimento (Máx.)", "VALUE_DESC", "kg"),
            new RecordDef("GYM_ROW_1RM", "GYM_STRENGTH", "STRENGTH_1RM", "Remada (Carga Máx.)", "VALUE_DESC", "kg"),
            new RecordDef("GYM_MAX_TONNAGE", "GYM_STRENGTH", "VOLUME", "Maior Tonelagem em 1 Treino", "VALUE_DESC", "kg"),
            new RecordDef("GYM_MAX_PUSHUPS", "GYM_STRENGTH", "BODYWEIGHT_REPS", "Máximo de Flexões Seguidas", "VALUE_DESC", "reps"),
            new RecordDef("GYM_MAX_PULLUPS", "GYM_STRENGTH", "BODYWEIGHT_REPS", "Máximo de Barras Fixas", "VALUE_DESC", "reps"),
            new RecordDef("GYM_MAX_CRUNCHES", "GYM_STRENGTH", "BODYWEIGHT_REPS", "Máximo de Abdominais", "VALUE_DESC", "reps"),

            // 5. TRIATHLON / MULTIESPORTE
            new RecordDef("TRI_SPRINT", "MULTISPORT", "TRIATHLON_RACE", "Triathlon Sprint (25,75 km)", "TIME_ASC", "tempo"),
            new RecordDef("TRI_OLYMPIC", "MULTISPORT", "TRIATHLON_RACE", "Triathlon Olímpico (51,5 km)", "TIME_ASC", "tempo"),
            new RecordDef("TRI_HALF_703", "MULTISPORT", "TRIATHLON_RACE", "70.3 / Half Challenge (113 km)", "TIME_ASC", "tempo"),
            new RecordDef("TRI_IRONMAN_1406", "MULTISPORT", "TRIATHLON_RACE", "Ironman / Full Challenge (226 km)", "TIME_ASC", "tempo"),

            // 5. GERAIS & CONSISTÊNCIA
            new RecordDef("CONSISTENCY_WEEK_KM", "CONSISTENCY", "VOLUME", "Maior Volume Semanal (km)", "VALUE_DESC", "km"),
            new RecordDef("CONSISTENCY_WEEK_HOURS", "CONSISTENCY", "VOLUME", "Maior Volume Semanal (Horas)", "VALUE_DESC", "h"),
            new RecordDef("CONSISTENCY_MONTH_KM", "CONSISTENCY", "VOLUME", "Maior Volume Mensal (km)", "VALUE_DESC", "km"),
            new RecordDef("CONSISTENCY_DAY_STREAK", "CONSISTENCY", "STREAK", "Dias Seguidos Treinando", "VALUE_DESC", "dias"),
            new RecordDef("CONSISTENCY_GREEN_WEEKS_STREAK", "CONSISTENCY", "STREAK", "Semanas 100% Verdes Seguidas", "VALUE_DESC", "sem")
    );

    @Transactional
    public List<PersonalRecord> ensureAndGetRecords(Long athleteId) {
        Athlete athlete = athleteRepository.findById(athleteId).orElse(null);
        if (athlete == null) {
            return List.of();
        }
        Map<String, PersonalRecord> existingMap = new LinkedHashMap<>();
        for (PersonalRecord r : recordRepository.findByAthleteIdOrderByIdAsc(athleteId)) {
            existingMap.put(r.getRecordKey(), r);
        }

        List<PersonalRecord> toInsert = new ArrayList<>();
        for (RecordDef def : CATALOG) {
            if (!existingMap.containsKey(def.key())) {
                PersonalRecord rec = PersonalRecord.builder()
                        .athlete(athlete)
                        .recordKey(def.key())
                        .modalityGroup(def.modalityGroup())
                        .subCategory(def.subCategory())
                        .title(def.title())
                        .metricType(def.metricType())
                        .unitLabel(def.unitLabel())
                        .build();
                toInsert.add(rec);
            }
        }
        if (!toInsert.isEmpty()) {
            recordRepository.saveAll(toInsert);
        }
        return recordRepository.findByAthleteIdOrderByIdAsc(athleteId);
    }

    @Transactional
    public PersonalRecord saveManualRecord(Long athleteId, Map<String, Object> body) {
        Athlete athlete = athleteRepository.findById(athleteId)
                .orElseThrow(() -> new RuntimeException("Atleta não encontrado"));
        String key = String.valueOf(body.getOrDefault("recordKey", "")).trim();
        String rawInput = String.valueOf(body.getOrDefault("valueInput", "")).trim();
        String dateStr = body.get("achievedDate") != null ? String.valueOf(body.get("achievedDate")).trim() : "";
        String notes = body.get("notes") != null ? String.valueOf(body.get("notes")).trim() : null;

        if (key.isEmpty() || rawInput.isEmpty()) {
            throw new IllegalArgumentException("Informe o recorde e o valor obtido.");
        }

        ensureAndGetRecords(athleteId);
        PersonalRecord rec = recordRepository.findByAthleteIdAndRecordKey(athleteId, key)
                .orElseThrow(() -> new IllegalArgumentException("Chave de recorde desconhecida: " + key));

        double parsedVal = parseValueForMetric(rec.getMetricType(), rawInput);
        if (parsedVal <= 0) {
            throw new IllegalArgumentException("Valor inválido para o recorde selecionado.");
        }

        if (rec.getNumericValue() != null) {
            rec.setPreviousValue(rec.getNumericValue());
            rec.setPreviousDisplayValue(rec.getDisplayValue());
        }

        rec.setNumericValue(parsedVal);
        rec.setDisplayValue(formatDisplayValue(rec.getMetricType(), rec.getUnitLabel(), parsedVal));
        rec.setAchievedDate(!dateStr.isEmpty() ? LocalDate.parse(dateStr) : LocalDate.now());
        rec.setSourceType("MANUAL");
        rec.setWorkoutId(null);
        rec.setNotes(notes);
        return recordRepository.save(rec);
    }

    @Transactional(readOnly = true)
    public Long getRecordOwnerId(Long recordId) {
        PersonalRecord rec = recordRepository.findById(recordId)
                .orElseThrow(() -> new RuntimeException("Recorde não encontrado"));
        return rec.getAthlete() != null ? rec.getAthlete().getId() : null;
    }

    @Transactional
    public void clearRecord(Long recordId) {
        PersonalRecord rec = recordRepository.findById(recordId)
                .orElseThrow(() -> new RuntimeException("Recorde não encontrado"));
        rec.setNumericValue(null);
        rec.setDisplayValue(null);
        rec.setPreviousValue(null);
        rec.setPreviousDisplayValue(null);
        rec.setAchievedDate(null);
        rec.setWorkoutId(null);
        rec.setSourceType(null);
        rec.setNotes(null);
        recordRepository.save(rec);
    }

    @Transactional
    public void evaluateAndDetectForWorkout(WorkoutSession session) {
        if (session == null || session.getAthlete() == null) return;
        Long athleteId = session.getAthlete().getId();
        List<PersonalRecord> records = ensureAndGetRecords(athleteId);
        Map<String, PersonalRecord> byKey = new HashMap<>();
        for (PersonalRecord r : records) {
            byKey.put(r.getRecordKey(), r);
        }

        List<Map<String, Object>> brokenList = detectOnSingleWorkout(session, byKey);
        brokenList.addAll(recalculateConsistencyRecordsInternal(athleteId, byKey));

        if (!brokenList.isEmpty()) {
            try {
                session.setBrokenRecordsJson(objectMapper.writeValueAsString(brokenList));
            } catch (Exception e) {
                log.warn("Erro ao serializar brokenRecordsJson: {}", e.getMessage());
            }
        } else {
            session.setBrokenRecordsJson(null);
        }
        recordRepository.saveAll(byKey.values());
    }

    @Transactional
    public List<PersonalRecord> recalculateAllFromHistory(Long athleteId) {
        List<PersonalRecord> records = ensureAndGetRecords(athleteId);
        Map<String, PersonalRecord> byKey = new HashMap<>();

        for (PersonalRecord r : records) {
            if (!"MANUAL".equals(r.getSourceType())) {
                r.setNumericValue(null);
                r.setDisplayValue(null);
                r.setPreviousValue(null);
                r.setPreviousDisplayValue(null);
                r.setAchievedDate(null);
                r.setWorkoutId(null);
                r.setSourceType(null);
            }
            byKey.put(r.getRecordKey(), r);
        }

        List<WorkoutSession> sessions = new ArrayList<>(workoutRepository.findByAthleteId(athleteId));
        sessions.sort(Comparator.comparing(WorkoutSession::getDate, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(WorkoutSession::getId, Comparator.nullsLast(Comparator.naturalOrder())));

        for (WorkoutSession w : sessions) {
            List<Map<String, Object>> broken = detectOnSingleWorkout(w, byKey);
            if (!broken.isEmpty()) {
                try {
                    w.setBrokenRecordsJson(objectMapper.writeValueAsString(broken));
                } catch (Exception ignored) {
                }
            } else {
                w.setBrokenRecordsJson(null);
            }
        }
        workoutRepository.saveAll(sessions);

        recalculateConsistencyRecordsInternal(athleteId, byKey);
        recordRepository.saveAll(byKey.values());
        return recordRepository.findByAthleteIdOrderByIdAsc(athleteId);
    }

    private List<Map<String, Object>> detectOnSingleWorkout(WorkoutSession w, Map<String, PersonalRecord> byKey) {
        List<Map<String, Object>> broken = new ArrayList<>();
        if (!isRealizedWorkout(w)) {
            return broken;
        }

        LocalDate date = w.getDate() != null ? w.getDate() : LocalDate.now();
        String group = resolveGroup(w.getModality());
        Double distKm = w.getActualDistanceKm();
        Integer durSec = resolveDurationSeconds(w);
        Double paceSec = parsePaceSeconds(w.getActualPace());
        Double elevM = w.getActualElevationGainM();
        Double speedKmh = w.getActualAvgSpeedKmh();
        Integer powerW = w.getActualPowerWatts();

        if ("RUN_WALK".equals(group)) {
            if (distKm != null && distKm > 0) {
                tryBreak(byKey, broken, "RUN_MAX_DIST", distKm, date, w.getId());
            }
            if (durSec != null && durSec > 0) {
                tryBreak(byKey, broken, "RUN_MAX_TIME", durSec / 60.0, date, w.getId());
            }
            if (elevM != null && elevM > 0) {
                tryBreak(byKey, broken, "RUN_MAX_ELEV", elevM, date, w.getId());
            }
            if (paceSec != null && paceSec > 0 && distKm != null && distKm >= 5.0) {
                tryBreak(byKey, broken, "RUN_BEST_PACE_5K", paceSec, date, w.getId());
            }

            if (distKm != null && durSec != null && durSec > 0) {
                checkDistanceBenchmark(byKey, broken, "RUN_400M", distKm, 0.39, 0.45, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_800M", distKm, 0.78, 0.85, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_1000M", distKm, 0.98, 1.05, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_1K", distKm, 0.98, 1.08, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_3K", distKm, 2.94, 3.15, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_5K", distKm, 4.90, 5.25, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_10K", distKm, 9.85, 10.40, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_15K", distKm, 14.80, 15.50, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_21K", distKm, 20.90, 21.60, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_42K", distKm, 41.90, 43.00, durSec, date, w.getId());
                checkDistanceBenchmark(byKey, broken, "RUN_ULTRA_50K", distKm, 49.50, 53.00, durSec, date, w.getId());
            }
        } else if ("CYCLING".equals(group)) {
            if (distKm != null && distKm > 0) {
                tryBreak(byKey, broken, "BIKE_MAX_DIST", distKm, date, w.getId());
            }
            if (durSec != null && durSec > 0) {
                tryBreak(byKey, broken, "BIKE_MAX_TIME", durSec / 60.0, date, w.getId());
            }
            if (elevM != null && elevM > 0) {
                tryBreak(byKey, broken, "BIKE_MAX_ELEV", elevM, date, w.getId());
            }
            if (speedKmh != null && speedKmh > 0 && distKm != null) {
                if (distKm >= 20.0) tryBreak(byKey, broken, "BIKE_BEST_SPD_20K", speedKmh, date, w.getId());
                if (distKm >= 40.0) tryBreak(byKey, broken, "BIKE_BEST_SPD_40K", speedKmh, date, w.getId());
            }
            if (powerW != null && powerW > 0) {
                int mins = durSec != null ? durSec / 60 : 0;
                if (mins >= 55) tryBreak(byKey, broken, "BIKE_PWR_60M", powerW.doubleValue(), date, w.getId());
                if (mins >= 20) tryBreak(byKey, broken, "BIKE_PWR_20M_FTP", powerW.doubleValue(), date, w.getId());
                if (mins >= 5 && mins <= 12) tryBreak(byKey, broken, "BIKE_PWR_5M", powerW.doubleValue(), date, w.getId());
                if (mins >= 1 && mins < 5) tryBreak(byKey, broken, "BIKE_PWR_1M", powerW.doubleValue(), date, w.getId());
            }
        } else if ("SWIMMING".equals(group)) {
            if (distKm != null && distKm > 0) {
                double meters = distKm * 1000.0;
                tryBreak(byKey, broken, "SWIM_MAX_METERS", meters, date, w.getId());
                if (durSec != null && durSec > 0) {
                    checkDistanceBenchmark(byKey, broken, "SWIM_50M", meters, 48, 55, durSec, date, w.getId());
                    checkDistanceBenchmark(byKey, broken, "SWIM_100M", meters, 95, 110, durSec, date, w.getId());
                    checkDistanceBenchmark(byKey, broken, "SWIM_200M", meters, 195, 215, durSec, date, w.getId());
                    checkDistanceBenchmark(byKey, broken, "SWIM_400M", meters, 390, 420, durSec, date, w.getId());
                    checkDistanceBenchmark(byKey, broken, "SWIM_800M", meters, 780, 830, durSec, date, w.getId());
                    checkDistanceBenchmark(byKey, broken, "SWIM_1500M", meters, 1480, 1550, durSec, date, w.getId());
                }
            }
            if (paceSec != null && paceSec > 0 && (distKm == null || distKm >= 0.3)) {
                tryBreak(byKey, broken, "SWIM_BEST_PACE", paceSec, date, w.getId());
            }
        } else if ("GYM_STRENGTH".equals(group) && w.getStrengthBlocksJson() != null && !w.getStrengthBlocksJson().isBlank()) {
            try {
                List<Map<String, Object>> blocks = objectMapper.readValue(
                        w.getStrengthBlocksJson(),
                        new TypeReference<>() {}
                );
                double sessionTonnage = 0.0;
                for (Map<String, Object> blk : blocks) {
                    String name = String.valueOf(blk.getOrDefault("exerciseName", "")).toLowerCase();
                    double sets = parseFirstNumber(blk.get("sets"), 1);
                    double reps = parseFirstNumber(blk.get("reps"), 0);
                    double loadKg = parseFirstNumber(blk.get("loadKg"), 0);

                    if (loadKg > 0 && sets > 0 && reps > 0) {
                        sessionTonnage += sets * reps * loadKg;
                    }

                    if (loadKg > 0) {
                        if (name.contains("agach") || name.contains("squat")) {
                            tryBreak(byKey, broken, "GYM_SQUAT_1RM", loadKg, date, w.getId());
                        } else if (name.contains("terra") || name.contains("deadlift")) {
                            tryBreak(byKey, broken, "GYM_DEADLIFT_1RM", loadKg, date, w.getId());
                        } else if (name.contains("supino") || name.contains("bench")) {
                            tryBreak(byKey, broken, "GYM_BENCH_1RM", loadKg, date, w.getId());
                        } else if (name.contains("desenvolv") || name.contains("militar") || name.contains("press")) {
                            tryBreak(byKey, broken, "GYM_OHP_1RM", loadKg, date, w.getId());
                        } else if (name.contains("remada") || name.contains("row")) {
                            tryBreak(byKey, broken, "GYM_ROW_1RM", loadKg, date, w.getId());
                        }
                    }

                    if (reps > 0) {
                        if (name.contains("flex")) {
                            tryBreak(byKey, broken, "GYM_MAX_PUSHUPS", reps, date, w.getId());
                        } else if (name.contains("barra")) {
                            tryBreak(byKey, broken, "GYM_MAX_PULLUPS", reps, date, w.getId());
                        } else if (name.contains("abdom") || name.contains("prancha") || name.contains("crunch")) {
                            tryBreak(byKey, broken, "GYM_MAX_CRUNCHES", reps, date, w.getId());
                        }
                    }
                }
                if (sessionTonnage > 0) {
                    tryBreak(byKey, broken, "GYM_MAX_TONNAGE", sessionTonnage, date, w.getId());
                }
            } catch (Exception ignored) {
            }
        } else if ("MULTISPORT".equals(group) && distKm != null && durSec != null && durSec > 0) {
            checkDistanceBenchmark(byKey, broken, "TRI_SPRINT", distKm, 24.5, 28.0, durSec, date, w.getId());
            checkDistanceBenchmark(byKey, broken, "TRI_OLYMPIC", distKm, 49.0, 55.0, durSec, date, w.getId());
            checkDistanceBenchmark(byKey, broken, "TRI_HALF_703", distKm, 108.0, 120.0, durSec, date, w.getId());
            checkDistanceBenchmark(byKey, broken, "TRI_IRONMAN_1406", distKm, 218.0, 238.0, durSec, date, w.getId());
        }

        return broken;
    }

    private List<Map<String, Object>> recalculateConsistencyRecordsInternal(Long athleteId, Map<String, PersonalRecord> byKey) {
        List<Map<String, Object>> broken = new ArrayList<>();
        List<WorkoutSession> sessions = workoutRepository.findByAthleteId(athleteId);

        Map<LocalDate, Double> weekKm = new HashMap<>();
        Map<LocalDate, Double> weekHours = new HashMap<>();
        Map<String, Double> monthKm = new HashMap<>();
        Map<LocalDate, Boolean> weekHasPlanned = new HashMap<>();
        Map<LocalDate, Boolean> weekAllGreen = new HashMap<>();
        Set<LocalDate> trainedDays = new TreeSet<>();
        Map<LocalDate, Double> daySwimKm = new HashMap<>();
        Map<LocalDate, Double> dayBikeKm = new HashMap<>();
        Map<LocalDate, Double> dayRunKm = new HashMap<>();
        Map<LocalDate, Integer> dayTriSec = new HashMap<>();

        for (WorkoutSession s : sessions) {
            if (s.getDate() == null) continue;
            LocalDate monday = s.getDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            String ym = s.getDate().toString().substring(0, 7);

            boolean realized = isRealizedWorkout(s);
            weekHasPlanned.put(monday, true);
            if (!realized) {
                weekAllGreen.put(monday, false);
            } else {
                weekAllGreen.putIfAbsent(monday, true);
                trainedDays.add(s.getDate());
                double km = s.getActualDistanceKm() != null ? s.getActualDistanceKm() : 0.0;
                double min = s.getActualDurationMinutes() != null ? s.getActualDurationMinutes() : 0.0;
                int sec = resolveDurationSeconds(s) != null ? resolveDurationSeconds(s) : (int) Math.round(min * 60.0);
                String grp = resolveGroup(s.getModality());
                if ("SWIMMING".equals(grp)) {
                    daySwimKm.merge(s.getDate(), km, Double::sum);
                    dayTriSec.merge(s.getDate(), sec, Integer::sum);
                } else if ("CYCLING".equals(grp)) {
                    dayBikeKm.merge(s.getDate(), km, Double::sum);
                    dayTriSec.merge(s.getDate(), sec, Integer::sum);
                } else if ("RUN_WALK".equals(grp)) {
                    dayRunKm.merge(s.getDate(), km, Double::sum);
                    dayTriSec.merge(s.getDate(), sec, Integer::sum);
                }
                weekKm.merge(monday, km, Double::sum);
                weekHours.merge(monday, min / 60.0, Double::sum);
                monthKm.merge(ym, km, Double::sum);
            }
        }

        for (LocalDate d : dayTriSec.keySet()) {
            double sw = daySwimKm.getOrDefault(d, 0.0);
            double bk = dayBikeKm.getOrDefault(d, 0.0);
            double rn = dayRunKm.getOrDefault(d, 0.0);
            int totalSec = dayTriSec.getOrDefault(d, 0);
            double totalKm = sw + bk + rn;
            if (totalSec <= 0) continue;
            if (sw >= 3.5 && bk >= 172.0 && rn >= 40.0) {
                tryBreakConsistency(byKey, broken, "TRI_IRONMAN_1406", (double) totalSec, d);
            } else if (sw >= 1.7 && bk >= 85.0 && rn >= 19.5 && totalKm < 195.0) {
                tryBreakConsistency(byKey, broken, "TRI_HALF_703", (double) totalSec, d);
            } else if (sw >= 1.35 && bk >= 37.0 && rn >= 9.2 && totalKm < 95.0) {
                tryBreakConsistency(byKey, broken, "TRI_OLYMPIC", (double) totalSec, d);
            } else if (sw >= 0.65 && bk >= 18.0 && rn >= 4.5 && totalKm < 45.0) {
                tryBreakConsistency(byKey, broken, "TRI_SPRINT", (double) totalSec, d);
            }
        }

        // Longest day streak
        int maxDayStreak = 0;
        int curStreak = 0;
        LocalDate prevDay = null;
        for (LocalDate d : trainedDays) {
            if (prevDay != null && prevDay.plusDays(1).equals(d)) {
                curStreak++;
            } else {
                curStreak = 1;
            }
            if (curStreak > maxDayStreak) maxDayStreak = curStreak;
            prevDay = d;
        }

        // Longest green weeks streak
        List<LocalDate> sortedWeeks = new ArrayList<>(weekHasPlanned.keySet());
        Collections.sort(sortedWeeks);
        int maxGreenWeeks = 0;
        int curGreen = 0;
        LocalDate prevWeek = null;
        for (LocalDate wk : sortedWeeks) {
            boolean allGreen = Boolean.TRUE.equals(weekAllGreen.get(wk));
            if (allGreen && prevWeek != null && prevWeek.plusWeeks(1).equals(wk)) {
                curGreen++;
            } else if (allGreen) {
                curGreen = 1;
            } else {
                curGreen = 0;
            }
            if (curGreen > maxGreenWeeks) maxGreenWeeks = curGreen;
            prevWeek = wk;
        }

        weekKm.entrySet().stream().max(Map.Entry.comparingByValue()).ifPresent(e -> {
            if (e.getValue() > 0) tryBreakConsistency(byKey, broken, "CONSISTENCY_WEEK_KM", e.getValue(), e.getKey());
        });
        weekHours.entrySet().stream().max(Map.Entry.comparingByValue()).ifPresent(e -> {
            if (e.getValue() > 0) tryBreakConsistency(byKey, broken, "CONSISTENCY_WEEK_HOURS", e.getValue(), e.getKey());
        });
        monthKm.entrySet().stream().max(Map.Entry.comparingByValue()).ifPresent(e -> {
            if (e.getValue() > 0) {
                LocalDate monthEnd = LocalDate.parse(e.getKey() + "-01");
                tryBreakConsistency(byKey, broken, "CONSISTENCY_MONTH_KM", e.getValue(), monthEnd);
            }
        });
        if (maxDayStreak > 0) {
            tryBreakConsistency(byKey, broken, "CONSISTENCY_DAY_STREAK", (double) maxDayStreak, LocalDate.now());
        }
        if (maxGreenWeeks > 0) {
            tryBreakConsistency(byKey, broken, "CONSISTENCY_GREEN_WEEKS_STREAK", (double) maxGreenWeeks, LocalDate.now());
        }

        return broken;
    }

    private void checkDistanceBenchmark(
            Map<String, PersonalRecord> byKey,
            List<Map<String, Object>> broken,
            String key,
            double actualVal,
            double minRange,
            double maxRange,
            int durSec,
            LocalDate date,
            Long workoutId
    ) {
        if (actualVal >= minRange && actualVal <= maxRange) {
            tryBreak(byKey, broken, key, (double) durSec, date, workoutId);
        }
    }

    private void tryBreak(
            Map<String, PersonalRecord> byKey,
            List<Map<String, Object>> broken,
            String key,
            double candidateVal,
            LocalDate date,
            Long workoutId
    ) {
        PersonalRecord rec = byKey.get(key);
        if (rec == null || candidateVal <= 0) return;
        boolean isBetter = isBetterValue(rec.getMetricType(), candidateVal, rec.getNumericValue());
        if (!isBetter) return;

        if (rec.getNumericValue() != null) {
            rec.setPreviousValue(rec.getNumericValue());
            rec.setPreviousDisplayValue(rec.getDisplayValue());
        }
        rec.setNumericValue(candidateVal);
        rec.setDisplayValue(formatDisplayValue(rec.getMetricType(), rec.getUnitLabel(), candidateVal));
        rec.setAchievedDate(date);
        rec.setWorkoutId(workoutId);
        rec.setSourceType("AUTO_WORKOUT");

        Map<String, Object> badge = new LinkedHashMap<>();
        badge.put("recordKey", key);
        badge.put("title", rec.getTitle());
        badge.put("displayValue", rec.getDisplayValue());
        broken.add(badge);
    }

    private void tryBreakConsistency(
            Map<String, PersonalRecord> byKey,
            List<Map<String, Object>> broken,
            String key,
            double candidateVal,
            LocalDate date
    ) {
        PersonalRecord rec = byKey.get(key);
        if (rec == null || candidateVal <= 0) return;
        if (!isBetterValue(rec.getMetricType(), candidateVal, rec.getNumericValue())) return;

        if (rec.getNumericValue() != null) {
            rec.setPreviousValue(rec.getNumericValue());
            rec.setPreviousDisplayValue(rec.getDisplayValue());
        }
        rec.setNumericValue(candidateVal);
        rec.setDisplayValue(formatDisplayValue(rec.getMetricType(), rec.getUnitLabel(), candidateVal));
        rec.setAchievedDate(date);
        rec.setSourceType("AUTO_CONSISTENCY");

        Map<String, Object> badge = new LinkedHashMap<>();
        badge.put("recordKey", key);
        badge.put("title", rec.getTitle());
        badge.put("displayValue", rec.getDisplayValue());
        broken.add(badge);
    }

    private boolean isBetterValue(String metricType, double candidate, Double current) {
        if (current == null) return true;
        if ("TIME_ASC".equals(metricType) || "PACE_ASC".equals(metricType)) {
            return candidate < current;
        }
        return candidate > current;
    }

    private boolean isRealizedWorkout(WorkoutSession w) {
        if ("MISSED".equalsIgnoreCase(w.getStatus()) || "PLANNED".equalsIgnoreCase(w.getStatus())) {
            boolean hasPos = (w.getActualDistanceKm() != null && w.getActualDistanceKm() > 0)
                    || (w.getActualDurationMinutes() != null && w.getActualDurationMinutes() > 0)
                    || (w.getActualPowerWatts() != null && w.getActualPowerWatts() > 0);
            return hasPos;
        }
        return "COMPLETED".equalsIgnoreCase(w.getStatus()) || "PARTIAL".equalsIgnoreCase(w.getStatus());
    }

    private Integer resolveDurationSeconds(WorkoutSession w) {
        if (w.getActualDurationSeconds() != null && w.getActualDurationSeconds() > 0) {
            return w.getActualDurationSeconds();
        }
        if (w.getActualDurationMinutes() != null && w.getActualDurationMinutes() > 0) {
            return w.getActualDurationMinutes() * 60;
        }
        return null;
    }

    private String resolveGroup(String modality) {
        if (modality == null) return "RUN_WALK";
        return switch (modality.toUpperCase()) {
            case "CICLISMO", "RIDE", "VIRTUALRIDE", "MOUNTAINBIKERIDE", "GRAVELRIDE", "EBIKERIDE" -> "CYCLING";
            case "NATACAO", "POOLSWIM", "OPENWATERSWIM" -> "SWIMMING";
            case "MUSCULACAO", "WEIGHTTRAINING", "CARDIO", "HIIT", "YOGA", "PILATES", "CROSSFIT", "FORCA" -> "GYM_STRENGTH";
            default -> "RUN_WALK";
        };
    }

    private Double parsePaceSeconds(String pace) {
        if (pace == null || pace.isBlank()) return null;
        Matcher m = Pattern.compile("(\\d{1,2}):(\\d{2})").matcher(pace);
        if (m.find()) {
            return Integer.parseInt(m.group(1)) * 60.0 + Integer.parseInt(m.group(2));
        }
        return null;
    }

    private double parseValueForMetric(String metricType, String raw) {
        String s = raw.trim().toLowerCase().replace(",", ".");
        if ("TIME_ASC".equals(metricType) || "PACE_ASC".equals(metricType)) {
            String[] parts = s.replaceAll("[^0-9:]", "").split(":");
            if (parts.length == 3) {
                return Integer.parseInt(parts[0]) * 3600.0 + Integer.parseInt(parts[1]) * 60.0 + Integer.parseInt(parts[2]);
            }
            if (parts.length == 2) {
                return Integer.parseInt(parts[0]) * 60.0 + Integer.parseInt(parts[1]);
            }
            if (parts.length == 1 && !parts[0].isEmpty()) {
                return Double.parseDouble(parts[0]) * 60.0;
            }
            return -1;
        }
        return parseFirstNumber(s, -1);
    }

    private double parseFirstNumber(Object rawObj, double fallback) {
        if (rawObj == null) return fallback;
        String s = String.valueOf(rawObj).replace(",", ".");
        Matcher m = Pattern.compile("(\\d+(?:\\.\\d+)?)").matcher(s);
        if (m.find()) {
            return Double.parseDouble(m.group(1));
        }
        return fallback;
    }

    private String formatDisplayValue(String metricType, String unitLabel, double val) {
        if ("TIME_ASC".equals(metricType) || "PACE_ASC".equals(metricType)) {
            int total = (int) Math.round(val);
            int h = total / 3600;
            int m = (total % 3600) / 60;
            int s = total % 60;
            String clock = h > 0
                    ? String.format("%d:%02d:%02d", h, m, s)
                    : String.format("%02d:%02d", m, s);
            return "PACE_ASC".equals(metricType) ? clock + " " + unitLabel : clock;
        }
        if ("min".equals(unitLabel) || "W".equals(unitLabel) || "m".equals(unitLabel)
                || "reps".equals(unitLabel) || "dias".equals(unitLabel) || "sem".equals(unitLabel)) {
            return Math.round(val) + " " + unitLabel;
        }
        if (Math.abs(val - Math.rint(val)) < 0.05) {
            return Math.round(val) + " " + unitLabel;
        }
        return String.format(Locale.US, "%.1f %s", val, unitLabel);
    }
}
