package com.efra.training.service;

import com.efra.training.model.*;
import com.efra.training.repository.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.IsoFields;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class SmartCoachPlannerService {

    private final AthleteRepository athleteRepository;
    private final AthleteBiometricsRepository biometricsRepository;
    private final AthleteAnamnesisRepository anamnesisRepository;
    private final TargetGoalRepository goalRepository;
    private final WorkoutSessionRepository workoutRepository;
    private final ObjectMapper objectMapper;

    @Value("${gemini.api-key:}")
    private String configuredGeminiKey;

    private static final String[] PT_DAYS = {
        "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"
    };

    public Map<String, Object> generateEventPlanPreview(Map<String, Object> req) {
        Long athleteId = req.get("athleteId") != null ? Long.valueOf(String.valueOf(req.get("athleteId"))) : 1L;
        String eventName = String.valueOf(req.getOrDefault("eventName", "")).trim();
        String targetDateStr = String.valueOf(req.getOrDefault("targetDate", "")).trim();
        int weeklyFreq = req.get("weeklyFrequencyDays") != null
                ? Math.max(1, Math.min(7, Integer.parseInt(String.valueOf(req.get("weeklyFrequencyDays")))))
                : 4;
        String modality = String.valueOf(req.getOrDefault("modality", "Run")).trim();
        String targetDistanceLabel = req.get("targetDistanceLabel") != null
                ? String.valueOf(req.get("targetDistanceLabel")).trim()
                : "";
        Double eventDistanceKm = resolveEventDistanceKm(req.get("eventDistanceKm"), targetDistanceLabel, modality);
        String goalMetricType = String.valueOf(req.getOrDefault("goalMetricType", "TIME")).trim();
        String goalTargetValue = req.get("goalTargetValue") != null ? String.valueOf(req.get("goalTargetValue")).trim() : "";
        String currentBaselineValue = req.get("currentBaselineValue") != null ? String.valueOf(req.get("currentBaselineValue")).trim() : "";
        String coachPromptNotes = req.get("coachPromptNotes") != null ? String.valueOf(req.get("coachPromptNotes")).trim() : "";
        String priority = String.valueOf(req.getOrDefault("priority", "A")).trim();
        String requestedModel = req.get("periodizationModel") != null ? String.valueOf(req.get("periodizationModel")).trim() : "AUTO";
        int transitionWeeks = req.get("transitionWeeks") != null
                ? Math.max(0, Math.min(2, Integer.parseInt(String.valueOf(req.get("transitionWeeks")))))
                : 1;
        String requestGeminiKey = req.get("geminiApiKey") != null ? String.valueOf(req.get("geminiApiKey")).trim() : "";

        if (eventName.isEmpty()) {
            throw new IllegalArgumentException("O nome do evento é obrigatório.");
        }
        if (targetDateStr.isEmpty()) {
            throw new IllegalArgumentException("A data do evento é obrigatória.");
        }

        LocalDate today = LocalDate.now();
        LocalDate targetDate = LocalDate.parse(targetDateStr);
        if (targetDate.isBefore(today)) {
            throw new IllegalArgumentException("A data do evento deve ser hoje ou futura.");
        }

        Athlete athlete = athleteRepository.findById(athleteId)
                .orElseThrow(() -> new RuntimeException("Atleta não encontrado"));
        AthleteBiometrics biometrics = biometricsRepository.findByAthleteId(athleteId).orElse(null);
        AthleteAnamnesis anamnesis = anamnesisRepository.findByAthleteId(athleteId).orElse(null);

        SafetyContext safety = evaluateSafetyContext(anamnesis);
        GoalAnalysis goalAnalysis = analyzeGoal(
                modality, eventDistanceKm, goalMetricType, goalTargetValue, currentBaselineValue, biometrics, anamnesis
        );
        DosingPlan dosingPlan = computeOptimalWeeklyDose(weeklyFreq, modality, anamnesis, safety, goalAnalysis);

        String apiKey = !requestGeminiKey.isEmpty() ? requestGeminiKey
                : (configuredGeminiKey != null && !configuredGeminiKey.isBlank() ? configuredGeminiKey
                : Optional.ofNullable(System.getenv("GEMINI_API_KEY")).orElse(""));

        long daysRemaining = Math.max(0, ChronoUnit.DAYS.between(today, targetDate));
        int weeksRemaining = (int) Math.max(1, Math.ceil(daysRemaining / 7.0));
        String resolvedModel = PeriodizationSupport.resolveModel(
                requestedModel,
                modality,
                eventDistanceKm,
                priority,
                anamnesis != null ? anamnesis.getExperienceLevel() : null
        );
        Map<String, Object> macrocycleTimeline = PeriodizationSupport.buildMacrocycleTimeline(
                today, targetDate, transitionWeeks, resolvedModel, today
        );

        Map<String, Object> planResult = null;
        String aiProviderUsed = "Treinador Inteligente EFRA IA (Motor Periodizado)";

        if (!apiKey.isBlank()) {
            try {
                planResult = callGeminiPlanner(apiKey, athlete, biometrics, anamnesis, safety, goalAnalysis, dosingPlan,
                        eventName, targetDate, weeklyFreq, modality, targetDistanceLabel, eventDistanceKm,
                        goalMetricType, goalTargetValue, currentBaselineValue, coachPromptNotes, today, weeksRemaining,
                        resolvedModel, transitionWeeks);
                if (planResult != null) {
                    aiProviderUsed = "Google Gemini 2.5 Flash (Treinador IA)";
                    planResult = ensureFullHorizonToTargetDate(
                            planResult, biometrics, anamnesis, safety, goalAnalysis, dosingPlan,
                            eventName, targetDate, modality, targetDistanceLabel, eventDistanceKm, today, weeksRemaining,
                            resolvedModel, transitionWeeks
                    );
                }
            } catch (Exception ex) {
                log.warn("Gemini API indisponível ou falhou ({}). Acionando Motor Treinador Inteligente EFRA.", ex.getMessage());
            }
        }

        if (planResult == null) {
            planResult = generateLocalPeriodizedPlan(athlete, biometrics, anamnesis, safety, goalAnalysis, dosingPlan,
                    eventName, targetDate, weeklyFreq, modality, targetDistanceLabel, eventDistanceKm,
                    goalMetricType, goalTargetValue, currentBaselineValue, coachPromptNotes, today, weeksRemaining,
                    resolvedModel, transitionWeeks);
        }

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> workouts = (List<Map<String, Object>>) planResult.getOrDefault("workouts", List.of());

        double totalKm = workouts.stream()
                .mapToDouble(w -> w.get("plannedDistanceKm") != null ? ((Number) w.get("plannedDistanceKm")).doubleValue() : 0.0)
                .sum();
        int totalMinutes = workouts.stream()
                .mapToInt(w -> w.get("plannedDurationMinutes") != null ? ((Number) w.get("plannedDurationMinutes")).intValue() : 0)
                .sum();
        int totalTss = workouts.stream()
                .mapToInt(w -> w.get("plannedTss") != null ? ((Number) w.get("plannedTss")).intValue() : 0)
                .sum();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("athleteId", athleteId);
        response.put("eventName", eventName);
        response.put("targetDate", targetDate.toString());
        response.put("daysRemaining", daysRemaining);
        response.put("weeksRemaining", weeksRemaining);
        response.put("weeklyFrequencyDays", weeklyFreq);
        response.put("recommendedSessionsPerWeek", dosingPlan.recommendedDaysPerWeek);
        response.put("restDaysPerWeek", Math.max(0, 7 - dosingPlan.recommendedDaysPerWeek));
        response.put("dosingRationale", dosingPlan.rationale);
        response.put("modality", modality);
        response.put("targetDistanceLabel", !targetDistanceLabel.isBlank() ? targetDistanceLabel : (eventDistanceKm != null ? eventDistanceKm + " km" : ""));
        response.put("eventDistanceKm", eventDistanceKm);
        response.put("goalMetricType", goalMetricType);
        response.put("goalTargetValue", goalTargetValue);
        response.put("currentBaselineValue", currentBaselineValue);
        response.put("goalAnalysisLabel", goalAnalysis.summaryLine);
        response.put("targetPaceComputed", goalAnalysis.targetPaceSecPerKm > 0 ? formatPaceFromSec(goalAnalysis.targetPaceSecPerKm) : null);
        response.put("currentPaceComputed", goalAnalysis.currentPaceSecPerKm > 0 ? formatPaceFromSec(goalAnalysis.currentPaceSecPerKm) : null);
        response.put("priority", priority);
        response.put("periodizationModel", resolvedModel);
        response.put("periodizationModelLabel", PeriodizationSupport.modelLabel(resolvedModel));
        response.put("periodizationModelDescription", PeriodizationSupport.modelDescription(resolvedModel));
        response.put("transitionWeeks", transitionWeeks);
        response.put("macrocycleTimeline", macrocycleTimeline);
        response.put("aiProviderUsed", aiProviderUsed);
        response.put("currentPhase", planResult.getOrDefault("currentPhase", "Base & Construção"));
        response.put("planSummary", planResult.get("planSummary"));
        response.put("clinicalAlerts", safety.alerts);
        response.put("restrictedHighIntensity", safety.restrictedHighIntensity);
        response.put("totalWorkouts", workouts.size());
        response.put("totalPlannedKm", Math.round(totalKm * 10.0) / 10.0);
        response.put("totalPlannedMinutes", totalMinutes);
        response.put("totalPlannedTss", totalTss);
        response.put("workouts", workouts);
        return response;
    }

    @Transactional
    public Map<String, Object> confirmAndSavePlan(Map<String, Object> payload) {
        Long athleteId = payload.get("athleteId") != null ? Long.valueOf(String.valueOf(payload.get("athleteId"))) : 1L;
        Athlete athlete = athleteRepository.findById(athleteId)
                .orElseThrow(() -> new RuntimeException("Atleta não encontrado"));

        String eventName = String.valueOf(payload.get("eventName"));
        LocalDate targetDate = LocalDate.parse(String.valueOf(payload.get("targetDate")));
        int weeklyFreq = payload.get("weeklyFrequencyDays") != null
                ? Integer.parseInt(String.valueOf(payload.get("weeklyFrequencyDays")))
                : 4;
        String modality = String.valueOf(payload.getOrDefault("modality", "Run"));
        String targetDistanceLabel = payload.get("targetDistanceLabel") != null
                ? String.valueOf(payload.get("targetDistanceLabel"))
                : "";
        Double eventDistanceKm = toDouble(payload.get("eventDistanceKm"));
        String goalMetricType = toStr(payload.get("goalMetricType"));
        String goalTargetValue = toStr(payload.get("goalTargetValue"));
        String currentBaselineValue = toStr(payload.get("currentBaselineValue"));
        String priority = String.valueOf(payload.getOrDefault("priority", "A"));
        String periodizationModel = String.valueOf(payload.getOrDefault("periodizationModel", "LINEAR"));
        int transitionWeeks = payload.get("transitionWeeks") != null
                ? Math.max(0, Math.min(2, Integer.parseInt(String.valueOf(payload.get("transitionWeeks")))))
                : 1;
        String aiProviderUsed = String.valueOf(payload.getOrDefault("aiProviderUsed", "Treinador IA"));
        String planSummary = payload.get("planSummary") != null ? String.valueOf(payload.get("planSummary")) : "";
        String currentPhase = String.valueOf(payload.getOrDefault("currentPhase", "Fase Base • Bloco 1"));

        long daysRemaining = Math.max(0, ChronoUnit.DAYS.between(LocalDate.now(), targetDate));
        int weeksRemaining = (int) Math.max(1, Math.ceil(daysRemaining / 7.0));

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> workoutMaps = (List<Map<String, Object>>) payload.getOrDefault("workouts", List.of());

        double cycKm = 0, runKm = 0, swimKm = 0;
        int strCount = 0;
        for (Map<String, Object> wm : workoutMaps) {
            String m = String.valueOf(wm.getOrDefault("modality", modality)).toUpperCase();
            double d = wm.get("plannedDistanceKm") != null ? ((Number) wm.get("plannedDistanceKm")).doubleValue() : 0.0;
            if (m.contains("RIDE") || m.equals("CICLISMO")) cycKm += d;
            else if (m.contains("SWIM") || m.equals("NATACAO")) swimKm += d;
            else if (m.contains("RUN") || m.equals("CORRIDA") || m.equals("WALK") || m.equals("HIKE")) runKm += d;
            else if (m.equals("WEIGHTTRAINING") || m.equals("HIIT") || m.equals("CROSSFIT") || m.equals("CARDIO")) strCount++;
        }

        StringBuilder subtitleBuilder = new StringBuilder();
        if (!targetDistanceLabel.isBlank()) subtitleBuilder.append(targetDistanceLabel).append(" • ");
        if (goalTargetValue != null && !goalTargetValue.isBlank()) {
            subtitleBuilder.append("Meta ").append(goalTargetValue).append(" • ");
        }
        subtitleBuilder.append(modality).append(" (").append(weeklyFreq).append("x/sem)");

        TargetGoal goal = TargetGoal.builder()
                .athlete(athlete)
                .title(eventName)
                .subtitle(subtitleBuilder.toString())
                .modality(modality)
                .targetDate(targetDate)
                .daysRemaining((int) daysRemaining)
                .weeksRemaining(weeksRemaining)
                .weeklyFrequencyDays(weeklyFreq)
                .targetDistanceLabel(targetDistanceLabel)
                .eventDistanceKm(eventDistanceKm)
                .goalMetricType(goalMetricType)
                .goalTargetValue(goalTargetValue)
                .currentBaselineValue(currentBaselineValue)
                .currentPhase(currentPhase)
                .priority(priority)
                .periodizationModel(periodizationModel)
                .transitionWeeks(transitionWeeks)
                .macroStartDate(LocalDate.now())
                .aiProviderUsed(aiProviderUsed)
                .aiPlanSummary(planSummary)
                .cyclingTargetKm(cycKm > 0 ? Math.round(cycKm * 10.0) / 10.0 : 120.0)
                .cyclingDoneKm(0.0)
                .runningTargetKm(runKm > 0 ? Math.round(runKm * 10.0) / 10.0 : 80.0)
                .runningDoneKm(0.0)
                .swimmingTargetKm(swimKm > 0 ? Math.round(swimKm * 10.0) / 10.0 : 12.0)
                .swimmingDoneKm(0.0)
                .strengthTargetSessions(strCount > 0 ? strCount : 8)
                .strengthDoneSessions(0)
                .build();

        goal = goalRepository.save(goal);

        List<WorkoutSession> toSave = new ArrayList<>();
        for (Map<String, Object> wm : workoutMaps) {
            toSave.add(buildWorkoutSessionFromMap(athlete, goal.getId(), modality, aiProviderUsed, wm));
        }

        List<WorkoutSession> savedSessions = workoutRepository.saveAll(toSave);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("event", goal);
        result.put("workoutsSaved", savedSessions.size());
        return result;
    }

    private WorkoutSession buildWorkoutSessionFromMap(
            Athlete athlete, Long targetGoalId, String defaultModality, String aiProviderUsed, Map<String, Object> wm
    ) {
        LocalDate wDate = LocalDate.parse(String.valueOf(wm.get("date")));
        String wMod = String.valueOf(wm.getOrDefault("modality", defaultModality));
        String ptDay = PT_DAYS[wDate.getDayOfWeek().getValue() - 1];
        int isoWeek = wDate.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR);

        return WorkoutSession.builder()
                .athlete(athlete)
                .targetGoalId(targetGoalId)
                .title(String.valueOf(wm.getOrDefault("title", "Treino " + wMod)))
                .date(wDate)
                .dayOfWeek(ptDay)
                .weekNumber(isoWeek)
                .modality(wMod)
                .sessionType(String.valueOf(wm.getOrDefault("sessionType", "TEMPO_RUN")))
                .status("PLANNED")
                .borderIndicatorColor(resolveColor(wMod))
                .plannedDistanceKm(toDouble(wm.get("plannedDistanceKm")))
                .plannedDurationMinutes(toInt(wm.get("plannedDurationMinutes")))
                .plannedPace(toStr(wm.get("plannedPace")))
                .plannedHeartRateZone(toStr(wm.get("plannedHeartRateZone")))
                .plannedHeartRateBpm(toInt(wm.get("plannedHeartRateBpm")))
                .plannedCadence(toInt(wm.get("plannedCadence")))
                .plannedTss(toInt(wm.get("plannedTss")))
                .plannedBorgScale(toInt(wm.get("plannedBorgScale")))
                .plannedElevationGainM(toDouble(wm.get("plannedElevationGainM")))
                .plannedAvgSpeedKmh(toDouble(wm.get("plannedAvgSpeedKmh")))
                .plannedPowerWatts(toInt(wm.get("plannedPowerWatts")))
                .plannedFtpPercent(toInt(wm.get("plannedFtpPercent")))
                .poolLengthMeters(toInt(wm.get("poolLengthMeters")))
                .swimStroke(toStr(wm.get("swimStroke")))
                .strengthBlocksJson(toStr(wm.get("strengthBlocksJson")))
                .multisportSegmentsJson(toStr(wm.get("multisportSegmentsJson")))
                .stage1Title(toStr(wm.get("stage1Title")))
                .stage1Desc(toStr(wm.get("stage1Desc")))
                .stage2Title(toStr(wm.get("stage2Title")))
                .stage2Desc(toStr(wm.get("stage2Desc")))
                .stage3Title(toStr(wm.get("stage3Title")))
                .stage3Desc(toStr(wm.get("stage3Desc")))
                .systemDiagnosis(toStr(wm.get("systemDiagnosis")))
                .aiEngineVersion(aiProviderUsed)
                .build();
    }

    @Transactional(readOnly = true)
    public List<TargetGoal> getAthleteEvents(Long athleteId) {
        List<TargetGoal> goals = goalRepository.findByAthleteIdOrderByTargetDateDesc(athleteId);
        List<WorkoutSession> athleteWorkouts = goals.isEmpty()
                ? Collections.emptyList()
                : workoutRepository.findByAthleteId(athleteId);
        Map<Long, List<WorkoutSession>> workoutsByGoal = new HashMap<>();
        for (WorkoutSession w : athleteWorkouts) {
            if (w.getTargetGoalId() != null) {
                workoutsByGoal.computeIfAbsent(w.getTargetGoalId(), k -> new ArrayList<>()).add(w);
            }
        }
        LocalDate today = LocalDate.now();
        for (TargetGoal g : goals) {
            if (g.getTargetDate() != null) {
                long days = Math.max(0, ChronoUnit.DAYS.between(today, g.getTargetDate()));
                g.setDaysRemaining((int) days);
                g.setWeeksRemaining((int) Math.ceil(days / 7.0));
            }
            populateGoalProgress(g, workoutsByGoal.getOrDefault(g.getId(), Collections.emptyList()));
        }
        return goals;
    }

    private void populateGoalProgress(TargetGoal goal, List<WorkoutSession> linked) {
        int total = linked.size();
        int completed = 0;
        int partial = 0;
        int missed = 0;
        int plannedRemaining = 0;
        double ratioSum = 0.0;
        double plannedKm = 0.0;
        double executedKm = 0.0;
        int plannedMin = 0;
        int executedMin = 0;

        for (WorkoutSession w : linked) {
            String st = w.getStatus() != null ? w.getStatus().toUpperCase() : "PLANNED";
            double pDist = w.getPlannedDistanceKm() != null ? w.getPlannedDistanceKm() : 0.0;
            int pDur = w.getPlannedDurationMinutes() != null ? w.getPlannedDurationMinutes() : 0;

            plannedKm += pDist;
            plannedMin += pDur;

            if ("COMPLETED".equals(st)) {
                completed++;
                executedKm += w.getActualDistanceKm() != null ? w.getActualDistanceKm() : pDist;
                executedMin += w.getActualDurationMinutes() != null ? w.getActualDurationMinutes() : pDur;
            } else if ("PARTIAL".equals(st)) {
                partial++;
                executedKm += w.getActualDistanceKm() != null ? w.getActualDistanceKm() : (pDist * 0.5);
                executedMin += w.getActualDurationMinutes() != null ? w.getActualDurationMinutes() : (int) Math.round(pDur * 0.5);
            } else if ("MISSED".equals(st)) {
                missed++;
            } else {
                plannedRemaining++;
            }

            ratioSum += computeSessionCompletionRatio(w, st, pDist, pDur);
        }

        int pct = total > 0 ? Math.min(100, (int) Math.round((ratioSum / total) * 100.0)) : 0;
        goal.setTotalWorkoutsCount(total);
        goal.setCompletedWorkoutsCount(completed);
        goal.setPartialWorkoutsCount(partial);
        goal.setMissedWorkoutsCount(missed);
        goal.setPlannedRemainingCount(plannedRemaining);
        goal.setProgressPct(pct);
        goal.setPlannedTotalKm(Math.round(plannedKm * 10.0) / 10.0);
        goal.setExecutedTotalKm(Math.round(executedKm * 10.0) / 10.0);
        goal.setPlannedTotalMinutes(plannedMin);
        goal.setExecutedTotalMinutes(executedMin);
    }

    private double computeSessionCompletionRatio(WorkoutSession w, String st, double pDist, int pDur) {
        if ("MISSED".equals(st)) return 0.0;
        boolean hasActualDur = w.getActualDurationMinutes() != null && w.getActualDurationMinutes() > 0;
        boolean hasActualDist = w.getActualDistanceKm() != null && w.getActualDistanceKm() > 0;
        if ("PLANNED".equals(st) && !hasActualDur && !hasActualDist) return 0.0;
        if (pDur > 0 && w.getActualDurationMinutes() != null) {
            return Math.min(1.0, (double) w.getActualDurationMinutes() / pDur);
        }
        if (pDist > 0 && w.getActualDistanceKm() != null) {
            return Math.min(1.0, w.getActualDistanceKm() / pDist);
        }
        if ("COMPLETED".equals(st)) return 1.0;
        if ("PARTIAL".equals(st)) return 0.5;
        return 0.0;
    }

    @Transactional(readOnly = true)
    public Long getEventOwnerId(Long eventId) {
        TargetGoal goal = goalRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Evento não encontrado."));
        return goal.getAthlete() != null ? goal.getAthlete().getId() : null;
    }

    @Transactional
    public void deleteEvent(Long eventId, boolean deletePlannedWorkouts) {
        if (deletePlannedWorkouts) {
            List<WorkoutSession> linked = workoutRepository.findByTargetGoalId(eventId);
            List<WorkoutSession> plannedOnly = linked.stream()
                    .filter(w -> "PLANNED".equalsIgnoreCase(w.getStatus()))
                    .toList();
            workoutRepository.deleteAll(plannedOnly);
        }
        goalRepository.deleteById(eventId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getEventWorkoutsDetail(Long eventId) {
        TargetGoal goal = goalRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Evento não encontrado."));
        LocalDate today = LocalDate.now();
        List<WorkoutSession> linked = new ArrayList<>(workoutRepository.findByTargetGoalId(eventId));
        linked.sort(Comparator
                .comparing(WorkoutSession::getDate, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(WorkoutSession::getId, Comparator.nullsLast(Comparator.naturalOrder())));

        if (goal.getTargetDate() != null) {
            long days = Math.max(0, ChronoUnit.DAYS.between(today, goal.getTargetDate()));
            goal.setDaysRemaining((int) days);
            goal.setWeeksRemaining((int) Math.ceil(days / 7.0));
        }
        populateGoalProgress(goal, linked);

        int completed = 0;
        int partial = 0;
        int missed = 0;
        int overduePlanned = 0;
        int futurePlanned = 0;
        int pastCount = 0;
        int futureCount = 0;
        LocalDate earliestDate = null;

        for (WorkoutSession w : linked) {
            LocalDate d = w.getDate();
            if (d != null) {
                if (earliestDate == null || d.isBefore(earliestDate)) earliestDate = d;
                if (d.isBefore(today)) pastCount++;
                else futureCount++;
            }
            String st = w.getStatus() != null ? w.getStatus().toUpperCase() : "PLANNED";
            switch (st) {
                case "COMPLETED" -> completed++;
                case "PARTIAL" -> partial++;
                case "MISSED" -> missed++;
                default -> {
                    if (d != null && d.isBefore(today)) overduePlanned++;
                    else futurePlanned++;
                }
            }
        }

        LocalDate macroStart = goal.getMacroStartDate() != null
                ? goal.getMacroStartDate()
                : (earliestDate != null ? earliestDate : today);
        AthleteAnamnesis anamnesis = goal.getAthlete() != null
                ? anamnesisRepository.findByAthleteId(goal.getAthlete().getId()).orElse(null)
                : null;
        String expLevel = anamnesis != null ? anamnesis.getExperienceLevel() : null;
        String resolvedModel = PeriodizationSupport.resolveModel(
                goal.getPeriodizationModel(),
                goal.getModality(),
                goal.getEventDistanceKm(),
                goal.getPriority(),
                expLevel
        );
        int transitionWeeks = goal.getTransitionWeeks() != null ? goal.getTransitionWeeks() : 0;
        Map<String, Object> macrocycleTimeline = goal.getTargetDate() != null
                ? PeriodizationSupport.buildMacrocycleTimeline(macroStart, goal.getTargetDate(), transitionWeeks, resolvedModel, today)
                : null;

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalCount", linked.size());
        summary.put("completedCount", completed);
        summary.put("partialCount", partial);
        summary.put("missedCount", missed);
        summary.put("overduePlannedCount", overduePlanned);
        summary.put("futurePlannedCount", futurePlanned);
        summary.put("pastCount", pastCount);
        summary.put("futureCount", futureCount);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("event", goal);
        res.put("today", today.toString());
        res.put("periodizationModel", resolvedModel);
        res.put("periodizationModelLabel", PeriodizationSupport.modelLabel(resolvedModel));
        res.put("transitionWeeks", transitionWeeks);
        res.put("macrocycleTimeline", macrocycleTimeline);
        res.put("summary", summary);
        res.put("workouts", linked);
        return res;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getReplanSummary(Long eventId, String fromDateStr) {
        TargetGoal goal = goalRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Evento não encontrado."));
        LocalDate effectiveFrom = (fromDateStr != null && !fromDateStr.isBlank())
                ? LocalDate.parse(fromDateStr)
                : LocalDate.now();
        List<WorkoutSession> linked = workoutRepository.findByTargetGoalId(eventId);
        HistoricalAdaptation adaptation = analyzeEventHistory(goal, linked, effectiveFrom, "");

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("event", goal);
        res.put("fromDate", effectiveFrom.toString());
        res.putAll(adaptation.toSummaryMap());
        return res;
    }

    public Map<String, Object> generateEventReplanPreview(Long eventId, Map<String, Object> request) {
        TargetGoal goal = goalRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Evento não encontrado."));
        Athlete athlete = goal.getAthlete();
        AthleteBiometrics biometrics = biometricsRepository.findByAthleteId(athlete.getId()).orElse(null);
        AthleteAnamnesis anamnesis = anamnesisRepository.findByAthleteId(athlete.getId()).orElse(null);

        LocalDate today = LocalDate.now();
        LocalDate requestedFrom = request.get("fromDate") != null && !String.valueOf(request.get("fromDate")).isBlank()
                ? LocalDate.parse(String.valueOf(request.get("fromDate")))
                : today;
        final LocalDate effectiveFrom = requestedFrom.isBefore(today) ? today : requestedFrom;
        LocalDate targetDate = goal.getTargetDate();
        if (targetDate == null || effectiveFrom.isAfter(targetDate)) {
            throw new IllegalArgumentException("A data de realização deste evento (" + targetDate + ") já passou.");
        }

        int weeklyFreq = request.get("weeklyFrequency") != null
                ? Math.max(1, Math.min(7, Integer.parseInt(String.valueOf(request.get("weeklyFrequency")))))
                : (goal.getWeeklyFrequencyDays() != null ? goal.getWeeklyFrequencyDays() : 4);
        String coachPromptNotes = request.get("coachPromptNotes") != null
                ? String.valueOf(request.get("coachPromptNotes")).trim()
                : "";
        boolean markOverdueAsMissed = request.get("markOverdueAsMissed") == null
                || Boolean.parseBoolean(String.valueOf(request.get("markOverdueAsMissed")));
        String requestedModel = request.get("periodizationModel") != null
                ? String.valueOf(request.get("periodizationModel")).trim()
                : (goal.getPeriodizationModel() != null ? goal.getPeriodizationModel() : "AUTO");
        int transitionWeeks = request.get("transitionWeeks") != null
                ? Math.max(0, Math.min(2, Integer.parseInt(String.valueOf(request.get("transitionWeeks")))))
                : (goal.getTransitionWeeks() != null ? goal.getTransitionWeeks() : 1);

        List<WorkoutSession> linked = workoutRepository.findByTargetGoalId(eventId);
        HistoricalAdaptation adaptation = analyzeEventHistory(goal, linked, effectiveFrom, coachPromptNotes);

        SafetyContext safety = evaluateSafetyContext(anamnesis);
        GoalAnalysis goalAnalysis = analyzeGoal(
                goal.getModality(), goal.getEventDistanceKm(), goal.getGoalMetricType(),
                goal.getGoalTargetValue(), goal.getCurrentBaselineValue(), biometrics, anamnesis
        );

        // Se o histórico mostrou desconforto ou cansaço extremo com frequência alta, dosa com inteligência
        DosingPlan dosingPlan = computeOptimalWeeklyDose(weeklyFreq, goal.getModality(), anamnesis, safety, goalAnalysis);

        LocalDate macroStart = linked.stream()
                .map(WorkoutSession::getDate)
                .filter(Objects::nonNull)
                .min(LocalDate::compareTo)
                .orElse(effectiveFrom);
        if (macroStart.isAfter(effectiveFrom)) {
            macroStart = effectiveFrom;
        }

        long remainingDays = Math.max(0, ChronoUnit.DAYS.between(effectiveFrom, targetDate));
        int remainingWeeks = (int) Math.max(1, Math.ceil(remainingDays / 7.0));
        int totalMacroWeeks = (int) Math.max(remainingWeeks, Math.ceil(ChronoUnit.DAYS.between(macroStart, targetDate) / 7.0));

        Set<LocalDate> occupiedExecutedDates = new HashSet<>();
        for (WorkoutSession s : linked) {
            if (!"PLANNED".equalsIgnoreCase(s.getStatus()) && s.getDate() != null && !s.getDate().isBefore(effectiveFrom)) {
                occupiedExecutedDates.add(s.getDate());
            }
        }

        int initialSessionCounter = (int) linked.stream()
                .filter(s -> s.getDate() != null && s.getDate().isBefore(effectiveFrom))
                .count();

        String resolvedModel = PeriodizationSupport.resolveModel(
                requestedModel,
                goal.getModality(),
                goal.getEventDistanceKm(),
                goal.getPriority(),
                anamnesis != null ? anamnesis.getExperienceLevel() : null
        );
        Map<String, Object> macrocycleTimeline = PeriodizationSupport.buildMacrocycleTimeline(
                macroStart, targetDate, transitionWeeks, resolvedModel, effectiveFrom
        );

        List<Map<String, Object>> newWorkouts = generatePeriodizedWorkoutsRange(
                biometrics, anamnesis, safety, goalAnalysis, dosingPlan,
                goal.getTitle(), targetDate, goal.getModality(),
                goal.getTargetDistanceLabel() != null ? goal.getTargetDistanceLabel() : "",
                goal.getEventDistanceKm(),
                macroStart, effectiveFrom, totalMacroWeeks, initialSessionCounter,
                adaptation, occupiedExecutedDates,
                resolvedModel, transitionWeeks
        );

        double totalKm = newWorkouts.stream()
                .mapToDouble(w -> w.get("plannedDistanceKm") != null ? ((Number) w.get("plannedDistanceKm")).doubleValue() : 0.0)
                .sum();
        int totalMinutes = newWorkouts.stream()
                .mapToInt(w -> w.get("plannedDurationMinutes") != null ? ((Number) w.get("plannedDurationMinutes")).intValue() : 0)
                .sum();
        int totalTss = newWorkouts.stream()
                .mapToInt(w -> w.get("plannedTss") != null ? ((Number) w.get("plannedTss")).intValue() : 0)
                .sum();

        String currentPhase = remainingWeeks <= 2
                ? "Polimento (Taper) • Ritmo de Prova"
                : (adaptation.adaptationMode.equals("RETORNO_GRADUAL")
                    ? "Readaptação Progressiva • Reconstrução Segura"
                    : (remainingWeeks <= 6 ? "Fase Específica Recalibrada" : "Construção Progressiva Recalibrada"));

        StringBuilder summary = new StringBuilder();
        summary.append(adaptation.diagnosisSummary).append(" ");
        summary.append(String.format("Foram geradas %d novas sessões de %s até %s (%d semanas restantes • %s/sem). ",
                newWorkouts.size(), effectiveFrom, targetDate, remainingWeeks, dosingPlan.recommendedDaysPerWeek));
        if (!coachPromptNotes.isBlank()) {
            summary.append("Relato considerado: \"").append(coachPromptNotes).append("\". ");
        }
        summary.append(dosingPlan.rationale);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("isReplan", true);
        response.put("eventId", goal.getId());
        response.put("athleteId", athlete.getId());
        response.put("eventName", goal.getTitle());
        response.put("targetDate", targetDate.toString());
        response.put("fromDate", effectiveFrom.toString());
        response.put("markOverdueAsMissed", markOverdueAsMissed);
        response.put("daysRemaining", remainingDays);
        response.put("weeksRemaining", remainingWeeks);
        response.put("weeklyFrequencyDays", weeklyFreq);
        response.put("recommendedSessionsPerWeek", dosingPlan.recommendedDaysPerWeek);
        response.put("restDaysPerWeek", Math.max(0, 7 - dosingPlan.recommendedDaysPerWeek));
        response.put("dosingRationale", dosingPlan.rationale);
        response.put("modality", goal.getModality());
        response.put("targetDistanceLabel", goal.getTargetDistanceLabel() != null ? goal.getTargetDistanceLabel() : "");
        response.put("eventDistanceKm", goal.getEventDistanceKm());
        response.put("goalMetricType", goal.getGoalMetricType());
        response.put("goalTargetValue", goal.getGoalTargetValue());
        response.put("currentBaselineValue", goal.getCurrentBaselineValue());
        response.put("goalAnalysisLabel", goalAnalysis.summaryLine);
        response.put("targetPaceComputed", goalAnalysis.targetPaceSecPerKm > 0 ? formatPaceFromSec(goalAnalysis.targetPaceSecPerKm) : null);
        response.put("priority", goal.getPriority());
        response.put("periodizationModel", resolvedModel);
        response.put("periodizationModelLabel", PeriodizationSupport.modelLabel(resolvedModel));
        response.put("periodizationModelDescription", PeriodizationSupport.modelDescription(resolvedModel));
        response.put("transitionWeeks", transitionWeeks);
        response.put("macrocycleTimeline", macrocycleTimeline);
        response.put("aiProviderUsed", "Treinador Inteligente EFRA IA (Replanejamento Adaptativo)");
        response.put("currentPhase", currentPhase);
        response.put("planSummary", summary.toString().trim());
        response.put("clinicalAlerts", safety.alerts);
        response.put("restrictedHighIntensity", safety.restrictedHighIntensity || adaptation.safeIntensityDays > 0);
        response.put("totalWorkouts", newWorkouts.size());
        response.put("totalPlannedKm", Math.round(totalKm * 10.0) / 10.0);
        response.put("totalPlannedMinutes", totalMinutes);
        response.put("totalPlannedTss", totalTss);
        response.putAll(adaptation.toSummaryMap());
        response.put("workouts", newWorkouts);
        return response;
    }

    @Transactional
    public Map<String, Object> confirmEventReplan(Long eventId, Map<String, Object> payload) {
        TargetGoal goal = goalRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Evento não encontrado."));
        Athlete athlete = goal.getAthlete();

        LocalDate effectiveFrom = payload.get("fromDate") != null && !String.valueOf(payload.get("fromDate")).isBlank()
                ? LocalDate.parse(String.valueOf(payload.get("fromDate")))
                : LocalDate.now();
        boolean markOverdueAsMissed = payload.get("markOverdueAsMissed") == null
                || Boolean.parseBoolean(String.valueOf(payload.get("markOverdueAsMissed")));
        if (payload.get("periodizationModel") != null) {
            goal.setPeriodizationModel(String.valueOf(payload.get("periodizationModel")));
        }
        if (payload.get("transitionWeeks") != null) {
            goal.setTransitionWeeks(Math.max(0, Math.min(2, Integer.parseInt(String.valueOf(payload.get("transitionWeeks"))))));
        }

        List<WorkoutSession> linked = workoutRepository.findByTargetGoalId(eventId);
        int markedMissedCount = 0;
        List<WorkoutSession> toDelete = new ArrayList<>();
        Set<LocalDate> occupiedExecutedDates = new HashSet<>();
        int preservedCount = 0;

        for (WorkoutSession s : linked) {
            boolean isPlanned = "PLANNED".equalsIgnoreCase(s.getStatus());
            if (s.getDate() != null && !s.getDate().isBefore(effectiveFrom) && isPlanned) {
                toDelete.add(s);
            } else {
                preservedCount++;
                if (markOverdueAsMissed && isPlanned && s.getDate() != null && s.getDate().isBefore(effectiveFrom)) {
                    s.setStatus("MISSED");
                    workoutRepository.save(s);
                    markedMissedCount++;
                }
                if (!isPlanned && s.getDate() != null && !s.getDate().isBefore(effectiveFrom)) {
                    occupiedExecutedDates.add(s.getDate());
                }
            }
        }

        if (!toDelete.isEmpty()) {
            workoutRepository.deleteAll(toDelete);
        }

        String aiProviderUsed = String.valueOf(payload.getOrDefault("aiProviderUsed", "Treinador Inteligente EFRA IA (Replanejamento)"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> workoutMaps = (List<Map<String, Object>>) payload.getOrDefault("workouts", List.of());

        List<WorkoutSession> toSave = new ArrayList<>();
        for (Map<String, Object> wm : workoutMaps) {
            LocalDate wDate = LocalDate.parse(String.valueOf(wm.get("date")));
            if (occupiedExecutedDates.contains(wDate)) continue;
            toSave.add(buildWorkoutSessionFromMap(athlete, goal.getId(), goal.getModality(), aiProviderUsed, wm));
        }

        List<WorkoutSession> savedNew = workoutRepository.saveAll(toSave);

        // Recalcula metas e realizados totais do Evento combinando histórico preservado + novos treinos
        List<WorkoutSession> updatedAll = workoutRepository.findByTargetGoalId(eventId);
        double cycTarget = 0, cycDone = 0, runTarget = 0, runDone = 0, swimTarget = 0, swimDone = 0;
        int strTarget = 0, strDone = 0;
        for (WorkoutSession s : updatedAll) {
            String m = s.getModality() != null ? s.getModality().toUpperCase() : "RUN";
            double pDist = s.getPlannedDistanceKm() != null ? s.getPlannedDistanceKm() : 0.0;
            double aDist = s.getActualDistanceKm() != null ? s.getActualDistanceKm()
                    : ("COMPLETED".equalsIgnoreCase(s.getStatus()) ? pDist : 0.0);
            boolean done = "COMPLETED".equalsIgnoreCase(s.getStatus()) || "PARTIAL".equalsIgnoreCase(s.getStatus());

            if (m.contains("RIDE") || m.equals("CICLISMO")) {
                cycTarget += pDist;
                if (done) cycDone += aDist;
            } else if (m.contains("SWIM") || m.equals("NATACAO")) {
                swimTarget += pDist;
                if (done) swimDone += aDist;
            } else if (m.contains("RUN") || m.equals("CORRIDA") || m.equals("WALK") || m.equals("HIKE")) {
                runTarget += pDist;
                if (done) runDone += aDist;
            } else if (m.equals("WEIGHTTRAINING") || m.equals("HIIT") || m.equals("CROSSFIT") || m.equals("CARDIO")) {
                strTarget++;
                if (done) strDone++;
            }
        }

        if (payload.get("weeklyFrequencyDays") != null) {
            int wf = Integer.parseInt(String.valueOf(payload.get("weeklyFrequencyDays")));
            goal.setWeeklyFrequencyDays(wf);
            StringBuilder sub = new StringBuilder();
            if (goal.getTargetDistanceLabel() != null && !goal.getTargetDistanceLabel().isBlank()) {
                sub.append(goal.getTargetDistanceLabel()).append(" • ");
            }
            if (goal.getGoalTargetValue() != null && !goal.getGoalTargetValue().isBlank()) {
                sub.append("Meta ").append(goal.getGoalTargetValue()).append(" • ");
            }
            sub.append(goal.getModality()).append(" (").append(wf).append("x/sem)");
            goal.setSubtitle(sub.toString());
        }
        if (payload.get("currentPhase") != null) goal.setCurrentPhase(String.valueOf(payload.get("currentPhase")));
        if (payload.get("planSummary") != null) goal.setAiPlanSummary(String.valueOf(payload.get("planSummary")));
        goal.setAiProviderUsed(aiProviderUsed);
        if (goal.getTargetDate() != null) {
            long days = Math.max(0, ChronoUnit.DAYS.between(LocalDate.now(), goal.getTargetDate()));
            goal.setDaysRemaining((int) days);
            goal.setWeeksRemaining((int) Math.ceil(days / 7.0));
        }
        goal.setCyclingTargetKm(cycTarget > 0 ? Math.round(cycTarget * 10.0) / 10.0 : goal.getCyclingTargetKm());
        goal.setCyclingDoneKm(Math.round(cycDone * 10.0) / 10.0);
        goal.setRunningTargetKm(runTarget > 0 ? Math.round(runTarget * 10.0) / 10.0 : goal.getRunningTargetKm());
        goal.setRunningDoneKm(Math.round(runDone * 10.0) / 10.0);
        goal.setSwimmingTargetKm(swimTarget > 0 ? Math.round(swimTarget * 10.0) / 10.0 : goal.getSwimmingTargetKm());
        goal.setSwimmingDoneKm(Math.round(swimDone * 10.0) / 10.0);
        goal.setStrengthTargetSessions(strTarget > 0 ? strTarget : goal.getStrengthTargetSessions());
        goal.setStrengthDoneSessions(strDone);

        goal = goalRepository.save(goal);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("event", goal);
        res.put("preservedCount", preservedCount);
        res.put("markedMissedCount", markedMissedCount);
        res.put("removedPlannedCount", toDelete.size());
        res.put("workoutsSaved", savedNew.size());
        return res;
    }

    private HistoricalAdaptation analyzeEventHistory(
            TargetGoal goal, List<WorkoutSession> linked, LocalDate effectiveFrom, String coachPromptNotes
    ) {
        HistoricalAdaptation ha = new HistoricalAdaptation();
        List<WorkoutSession> sorted = linked.stream()
                .filter(w -> w.getDate() != null)
                .sorted(Comparator.comparing(WorkoutSession::getDate))
                .toList();

        double plannedDistExecuted = 0.0;
        double actualDistExecuted = 0.0;
        double plannedDurExecuted = 0.0;
        double actualDurExecuted = 0.0;
        double plannedTssExecuted = 0.0;
        double actualTssExecuted = 0.0;
        double ratingSum = 0.0;
        int ratingCount = 0;
        double rpeDeltaSum = 0.0;
        int rpeDeltaCount = 0;

        LocalDate lastCompletedDate = null;
        double maxActualLongKm = 0.0;
        double recentMaxLongKm = 0.0;
        LocalDate recentCutoff = effectiveFrom.minusDays(28);
        List<String> feedbackNotes = new ArrayList<>();

        for (WorkoutSession w : sorted) {
            String st = w.getStatus() != null ? w.getStatus().toUpperCase() : "PLANNED";
            boolean isPast = w.getDate().isBefore(effectiveFrom);

            if ("COMPLETED".equals(st)) {
                ha.completedCount++;
                if (lastCompletedDate == null || w.getDate().isAfter(lastCompletedDate)) {
                    lastCompletedDate = w.getDate();
                }
            } else if ("PARTIAL".equals(st)) {
                ha.partialCount++;
                if (lastCompletedDate == null || w.getDate().isAfter(lastCompletedDate)) {
                    lastCompletedDate = w.getDate();
                }
            } else if ("MISSED".equals(st)) {
                ha.explicitMissedCount++;
            } else if (isPast) {
                ha.overduePlannedCount++;
            } else {
                ha.futurePlannedCount++;
            }

            if ("COMPLETED".equals(st) || "PARTIAL".equals(st)) {
                double pDist = w.getPlannedDistanceKm() != null ? w.getPlannedDistanceKm() : 0.0;
                double aDist = w.getActualDistanceKm() != null ? w.getActualDistanceKm()
                        : ("COMPLETED".equals(st) ? pDist : pDist * 0.5);
                if (pDist > 0) {
                    plannedDistExecuted += pDist;
                    actualDistExecuted += aDist;
                }
                if (aDist > maxActualLongKm && ("LONGO".equalsIgnoreCase(w.getSessionType()) || aDist >= 8.0)) {
                    maxActualLongKm = aDist;
                }
                if (!w.getDate().isBefore(recentCutoff) && aDist > recentMaxLongKm && ("LONGO".equalsIgnoreCase(w.getSessionType()) || aDist >= 6.0)) {
                    recentMaxLongKm = aDist;
                }

                int pDur = w.getPlannedDurationMinutes() != null ? w.getPlannedDurationMinutes() : 0;
                int aDur = w.getActualDurationMinutes() != null ? w.getActualDurationMinutes()
                        : ("COMPLETED".equals(st) ? pDur : (int) Math.round(pDur * 0.5));
                if (pDur > 0) {
                    plannedDurExecuted += pDur;
                    actualDurExecuted += aDur;
                }

                int pTss = w.getPlannedTss() != null ? w.getPlannedTss() : 0;
                int aTss = w.getActualTss() != null ? w.getActualTss()
                        : ("COMPLETED".equals(st) ? pTss : (int) Math.round(pTss * 0.5));
                if (pTss > 0) {
                    plannedTssExecuted += pTss;
                    actualTssExecuted += aTss;
                }

                if (w.getFeedbackRating() != null) {
                    ratingSum += w.getFeedbackRating();
                    ratingCount++;
                }
                if (w.getActualRpe() != null && w.getPlannedBorgScale() != null) {
                    rpeDeltaSum += (w.getActualRpe() - w.getPlannedBorgScale());
                    rpeDeltaCount++;
                }
                if (Boolean.TRUE.equals(w.getPreventionFlag()) && !w.getDate().isBefore(recentCutoff)) {
                    ha.recentPreventionFlags++;
                }
                if (w.getAthleteFeedbackNotes() != null && !w.getAthleteFeedbackNotes().isBlank()) {
                    feedbackNotes.add(w.getAthleteFeedbackNotes().trim());
                }
            }
        }

        // Streak de falhas/atrasos mais recentes antes da data de corte
        List<WorkoutSession> pastSessionsDesc = sorted.stream()
                .filter(w -> w.getDate().isBefore(effectiveFrom))
                .sorted(Comparator.comparing(WorkoutSession::getDate).reversed())
                .toList();
        for (WorkoutSession w : pastSessionsDesc) {
            String st = w.getStatus() != null ? w.getStatus().toUpperCase() : "PLANNED";
            if ("COMPLETED".equals(st) || "PARTIAL".equals(st)) break;
            ha.recentMissedStreak++;
        }

        int totalPast = ha.completedCount + ha.partialCount + ha.explicitMissedCount + ha.overduePlannedCount;
        ha.totalPastEvaluated = totalPast;
        ha.adherencePct = totalPast > 0
                ? (int) Math.round(((ha.completedCount + 0.55 * ha.partialCount) / totalPast) * 100.0)
                : 100;
        ha.distanceCompletionPct = plannedDistExecuted > 0
                ? (int) Math.round((actualDistExecuted / plannedDistExecuted) * 100.0)
                : (ha.partialCount > 0 ? 60 : 100);
        ha.durationCompletionPct = plannedDurExecuted > 0
                ? (int) Math.round((actualDurExecuted / plannedDurExecuted) * 100.0)
                : ha.distanceCompletionPct;
        ha.tssCompletionPct = plannedTssExecuted > 0
                ? (int) Math.round((actualTssExecuted / plannedTssExecuted) * 100.0)
                : ha.distanceCompletionPct;
        ha.lastCompletedDate = lastCompletedDate;
        ha.daysSinceLastCompleted = lastCompletedDate != null
                ? (int) Math.max(0, ChronoUnit.DAYS.between(lastCompletedDate, effectiveFrom))
                : (totalPast > 0 ? 21 : 0);
        ha.maxActualLongKm = recentMaxLongKm > 0 ? recentMaxLongKm : maxActualLongKm;
        ha.avgFeedbackRating = ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10.0) / 10.0 : null;
        ha.avgRpeDelta = rpeDeltaCount > 0 ? Math.round((rpeDeltaSum / rpeDeltaCount) * 10.0) / 10.0 : null;

        String combinedNotes = (coachPromptNotes + " " + String.join(" ", feedbackNotes)).toLowerCase();
        boolean illnessOrInjuryNote = combinedNotes.contains("doent") || combinedNotes.contains("gripe")
                || combinedNotes.contains("febre") || combinedNotes.contains("virose")
                || combinedNotes.contains("covid") || combinedNotes.contains("lesão")
                || combinedNotes.contains("lesao") || combinedNotes.contains("dor")
                || combinedNotes.contains("machuc") || combinedNotes.contains("inflam");
        boolean travelOrFatigueNote = combinedNotes.contains("viag") || combinedNotes.contains("trabalh")
                || combinedNotes.contains("não rendi") || combinedNotes.contains("nao rendi")
                || combinedNotes.contains("cansa") || combinedNotes.contains("exaust")
                || combinedNotes.contains("parcial") || combinedNotes.contains("pesad");
        boolean positiveStrongNote = combinedNotes.contains("voando") || combinedNotes.contains("ótimo")
                || combinedNotes.contains("otimo") || combinedNotes.contains("sobrando")
                || combinedNotes.contains("aumentar") || combinedNotes.contains("forte");

        if (illnessOrInjuryNote) ha.detectedSignals.add("Relato de doença, dor ou recuperação física");
        if (travelOrFatigueNote) ha.detectedSignals.add("Relato de viagem, agenda ou baixa disposição");
        if (ha.recentPreventionFlags > 0) ha.detectedSignals.add(ha.recentPreventionFlags + " interrupção(ões) preventiva(s) nos últimos treinos");
        if (ha.daysSinceLastCompleted >= 10 && totalPast > 0) ha.detectedSignals.add(ha.daysSinceLastCompleted + " dias desde o último treino executado");
        if (ha.recentMissedStreak >= 2) ha.detectedSignals.add(ha.recentMissedStreak + " treinos seguidos recentes não executados");
        if (ha.avgRpeDelta != null && ha.avgRpeDelta >= 1.5) ha.detectedSignals.add(String.format("Esforço percebido %.1f pts acima do prescrito", ha.avgRpeDelta));
        if (ha.avgFeedbackRating != null && ha.avgFeedbackRating <= 2.4) ha.detectedSignals.add(String.format("Avaliação subjetiva baixa (%.1f/5)", ha.avgFeedbackRating));
        if (totalPast > 0 && ha.distanceCompletionPct < 80) ha.detectedSignals.add("Volume entregue em " + ha.distanceCompletionPct + "% do planejado");
        if (positiveStrongNote) ha.detectedSignals.add("Atleta reportou boa recuperação / disposição para progredir");

        // Decisão Clínica e Fisiológica de Replanejamento
        if (illnessOrInjuryNote || ha.recentPreventionFlags > 0 || (ha.daysSinceLastCompleted >= 12 && totalPast > 0) || ha.recentMissedStreak >= 4) {
            ha.adaptationMode = "RETORNO_GRADUAL";
            ha.adaptationLabel = "Retorno Gradual & Proteção Clínica";
            ha.initialVolumeFactor = 0.72;
            ha.steadyVolumeFactor = 0.94;
            ha.paceAdjustmentSec = 15;
            ha.safeIntensityDays = 10;
            ha.diagnosisSummary = String.format(
                    "Histórico analisado (%d realizados, %d parciais, %d não realizados • aderência %d%%). Detectamos pausa ou desgaste recente (%s), portanto ativamos protocolo de retorno gradual: primeira semana em ~72%% do volume, paces suavizados (+15s/km) e 10 dias sem estímulos máximos em Z5 para reconstruir base com segurança.",
                    ha.completedCount, ha.partialCount, ha.explicitMissedCount + ha.overduePlannedCount, ha.adherencePct,
                    ha.detectedSignals.isEmpty() ? "proteção fisiológica" : String.join("; ", ha.detectedSignals)
            );
        } else if ((totalPast > 0 && (ha.adherencePct < 70 || ha.distanceCompletionPct < 78 || ha.recentMissedStreak >= 2))
                || travelOrFatigueNote
                || (ha.avgRpeDelta != null && ha.avgRpeDelta >= 1.4)
                || (ha.avgFeedbackRating != null && ha.avgFeedbackRating <= 2.5)) {
            ha.adaptationMode = "AJUSTE_CONSERVADOR";
            ha.adaptationLabel = "Ajuste Conservador de Carga & Ritmo";
            ha.initialVolumeFactor = 0.82;
            ha.steadyVolumeFactor = 0.96;
            ha.paceAdjustmentSec = 10;
            ha.safeIntensityDays = 7;
            ha.diagnosisSummary = String.format(
                    "Histórico analisado (%d realizados, %d parciais, %d não realizados • aderência %d%% • execução %d%% do planejado). Para evitar sobrecarga, ajustamos a retomada para ~82%% do volume inicial (+10s/km nos paces-alvo) convergindo gradualmente nas semanas seguintes.",
                    ha.completedCount, ha.partialCount, ha.explicitMissedCount + ha.overduePlannedCount, ha.adherencePct, ha.distanceCompletionPct
            );
        } else if ((totalPast > 0 && (ha.adherencePct < 88 || ha.partialCount >= 2 || ha.distanceCompletionPct < 92))) {
            ha.adaptationMode = "CONSOLIDACAO_PROGRESSIVA";
            ha.adaptationLabel = "Consolidação Progressiva";
            ha.initialVolumeFactor = 0.90;
            ha.steadyVolumeFactor = 1.00;
            ha.paceAdjustmentSec = 4;
            ha.safeIntensityDays = 0;
            ha.diagnosisSummary = String.format(
                    "Histórico analisado (%d realizados, %d parciais, %d não realizados • aderência %d%%). Aplicamos uma ponte de transição (~90%% na semana 1) antes de retomar 100%% da curva até %s.",
                    ha.completedCount, ha.partialCount, ha.explicitMissedCount + ha.overduePlannedCount, ha.adherencePct, goal.getTargetDate()
            );
        } else if (positiveStrongNote || (totalPast >= 3 && ha.adherencePct >= 92 && ha.distanceCompletionPct >= 98
                && (ha.avgRpeDelta == null || ha.avgRpeDelta <= -0.5)
                && (ha.avgFeedbackRating == null || ha.avgFeedbackRating >= 4.0))) {
            ha.adaptationMode = "OTIMIZACAO_POSITIVA";
            ha.adaptationLabel = "Otimização Positiva (Boa Resposta)";
            ha.initialVolumeFactor = 1.03;
            ha.steadyVolumeFactor = 1.05;
            ha.paceAdjustmentSec = -3;
            ha.safeIntensityDays = 0;
            ha.diagnosisSummary = String.format(
                    "Excelente resposta no histórico (%d realizados • aderência %d%% • %d%% do volume entregue). O organismo assimilou bem as cargas; otimizamos a progressão (+4%% volume útil e ajuste fino de ritmo) rumo à prova.",
                    ha.completedCount, ha.adherencePct, ha.distanceCompletionPct
            );
        } else {
            ha.adaptationMode = "MANUTENCAO_CALIBRADA";
            ha.adaptationLabel = "Recalibração Alinhada ao Ciclo";
            ha.initialVolumeFactor = 0.96;
            ha.steadyVolumeFactor = 1.00;
            ha.paceAdjustmentSec = 0;
            ha.safeIntensityDays = 0;
            ha.diagnosisSummary = String.format(
                    "Histórico analisado (%d realizados, %d parciais, %d não realizados • aderência %d%%). Recalibramos os próximos treinos a partir de %s preservando todo o histórico executado.",
                    ha.completedCount, ha.partialCount, ha.explicitMissedCount + ha.overduePlannedCount, ha.adherencePct, effectiveFrom
            );
        }

        return ha;
    }

    // ==================== GEMINI API CALL ====================

    private Map<String, Object> callGeminiPlanner(
            String apiKey,
            Athlete athlete,
            AthleteBiometrics bio,
            AthleteAnamnesis anamnesis,
            SafetyContext safety,
            GoalAnalysis goalAnalysis,
            DosingPlan dosingPlan,
            String eventName,
            LocalDate targetDate,
            int weeklyFreq,
            String modality,
            String targetDistanceLabel,
            Double eventDistanceKm,
            String goalMetricType,
            String goalTargetValue,
            String currentBaselineValue,
            String coachPromptNotes,
            LocalDate today,
            int weeksRemaining,
            String periodizationModel,
            int transitionWeeks
    ) throws Exception {
        LocalDate horizonEnd = weeksRemaining <= 14 ? targetDate : today.plusWeeks(14);
        String modelLabel = PeriodizationSupport.modelLabel(periodizationModel);
        String modelDesc = PeriodizationSupport.modelDescription(periodizationModel);

        String prompt = String.format("""
            Você é um Treinador Esportivo de Alto Rendimento e Fisiologista (EFRA Sports).
            Crie uma planilha de treinos periodizada em JSON puro para o atleta abaixo, progredindo do nível atual até o objetivo principal.

            ATLETA:
            - Nome: %s | Idade: %s | Sexo: %s | Peso: %s kg | Altura: %s m
            - Biometria: VO2Max=%s, FC Repouso=%s, FC Max=%s, FTP=%sW, CSS=%s, Limiar Pace=%s
            - Anamnese / Segurança: Restrição alta intensidade=%s | Betabloqueador=%s | Alertas: %s
            - Nível/Experiência: %s | Volume atual: %s km/sem (%s h/sem)
            - Rotina/Equipamentos: Objetivo=%s | Terreno=%s | Piscina=%s | Academia=%s | GPS=%s | Agenda=%s

            EVENTO & OBJETIVO PRINCIPAL:
            - Nome: %s
            - Data do Evento: %s (Hoje: %s | %d semanas)
            - Modalidade: %s | Distância do Evento: %s km (%s)
            - Tipo de Objetivo: %s | Meta Alvo: %s | Marca/Nível Atual na prova: %s
            - Análise Matemática de Ritmo/Carga: %s
            - Observações extras do atleta: %s
            - Disponibilidade MÁXIMA informada pelo atleta: até %d dias/semana.
            - Dosagem recomendada pelo fisiologista: %d sessões/semana (%s). NÃO agende treinos em todos os 7 dias só porque há disponibilidade — inclua dias de descanso e semana regenerativa (deload) a cada 4 semanas.
            - Modelo de Periodização: %s (%s). Pós-prova (Transição): %d semana(s) de recuperação ativa após a prova (completadas automaticamente ao final).
            - Gerar treinos entre %s e %s (se o evento passar de 14 semanas, cubra as primeiras 14 semanas com detalhes; o motor periodizado EFRA completará automaticamente os meses restantes até a data da prova).

            REGRAS:
            - Use somente datas ISO (YYYY-MM-DD) entre %s e %s.
            - Faça progressão realista do ritmo/carga atual (%s) rumo ao ritmo/carga alvo (%s).
            - NUNCA repita o mesmo treino ou mesmo tipo de sessão em dias consecutivos — especialmente Sábado e Domingo devem ter propósitos diferentes (ex: Sábado técnico/ritmo controlado/cadência e Domingo Longão ou Simulado).
            - Se Restrição alta intensidade=true, NÃO prescrever Z4/Z5 (manter máximo Z3).
            - Responda SOMENTE JSON válido com esta estrutura exata:
            {
              "currentPhase": "string curta da fase atual",
              "planSummary": "resumo estratégico em português (3-5 frases explicando a progressão do nível atual até a meta)",
              "workouts": [
                {
                  "date": "YYYY-MM-DD",
                  "title": "string",
                  "modality": "%s",
                  "sessionType": "LONGO|TEMPO_RUN|INTERVALADO_Z5|FARTLEK|REGENERATIVO|CORE",
                  "plannedDistanceKm": number or null,
                  "plannedDurationMinutes": integer,
                  "plannedPace": "string or null",
                  "plannedHeartRateZone": "ZONA 2",
                  "plannedHeartRateBpm": integer or null,
                  "plannedCadence": integer or null,
                  "plannedTss": integer,
                  "plannedBorgScale": integer,
                  "plannedElevationGainM": number or null,
                  "plannedAvgSpeedKmh": number or null,
                  "plannedPowerWatts": integer or null,
                  "plannedFtpPercent": integer or null,
                  "poolLengthMeters": integer or null,
                  "swimStroke": "string or null",
                  "stage1Title": "Aquecimento",
                  "stage1Desc": "string",
                  "stage2Title": "Bloco Principal",
                  "stage2Desc": "string",
                  "stage3Title": "Desaquecimento",
                  "stage3Desc": "string",
                  "systemDiagnosis": "justificativa fisiológica breve"
                }
              ]
            }
            """,
                athlete.getName(), athlete.getAge(), athlete.getGender(), athlete.getWeight(), athlete.getHeight(),
                bio != null ? bio.getVo2Max() : "N/A",
                bio != null ? bio.getRestingHeartRate() : "N/A",
                bio != null ? bio.getMaxHeartRate() : "N/A",
                bio != null ? bio.getFtpCycling() : "N/A",
                bio != null ? bio.getCssSwimPace() : "N/A",
                bio != null ? bio.getLactateThresholdPace() : "N/A",
                safety.restrictedHighIntensity,
                safety.usesBetaBlockers,
                String.join("; ", safety.alerts),
                anamnesis != null ? anamnesis.getExperienceLevel() : "Intermediário",
                anamnesis != null ? anamnesis.getWeeklyVolumeKm() : "N/A",
                anamnesis != null ? anamnesis.getWeeklyVolumeHours() : "N/A",
                anamnesis != null && anamnesis.getPrimaryGoalType() != null ? anamnesis.getPrimaryGoalType() : "Performance/Saúde",
                anamnesis != null && anamnesis.getRunTerrains() != null ? anamnesis.getRunTerrains() : "Rua",
                anamnesis != null && anamnesis.getHasPoolAccess() != null ? anamnesis.getHasPoolAccess() : "N/A",
                anamnesis != null && anamnesis.getHasGymAccess() != null ? anamnesis.getHasGymAccess() : "N/A",
                anamnesis != null && anamnesis.getGpsDeviceBrand() != null ? anamnesis.getGpsDeviceBrand() : "N/A",
                anamnesis != null && anamnesis.getWeeklyScheduleJson() != null ? anamnesis.getWeeklyScheduleJson() : "Flexível",
                eventName, targetDate, today, weeksRemaining,
                modality, eventDistanceKm != null ? eventDistanceKm : "N/A", targetDistanceLabel,
                goalMetricType, goalTargetValue.isBlank() ? "Completar bem" : goalTargetValue,
                currentBaselineValue.isBlank() ? "Não informado" : currentBaselineValue,
                goalAnalysis.summaryLine,
                coachPromptNotes.isBlank() ? "Nenhuma" : coachPromptNotes,
                weeklyFreq, dosingPlan.recommendedDaysPerWeek, dosingPlan.rationale,
                modelLabel, modelDesc, transitionWeeks,
                today, horizonEnd, today, horizonEnd,
                currentBaselineValue.isBlank() ? "base" : currentBaselineValue,
                goalTargetValue.isBlank() ? "meta" : goalTargetValue,
                modality
        );

        Map<String, Object> bodyMap = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "temperature", 0.4,
                        "responseMimeType", "application/json"
                )
        );

        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(8))
                .build();

        String url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey;
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(25))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(bodyMap)))
                .build();

        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new RuntimeException("HTTP " + response.statusCode() + " do Gemini");
        }

        JsonNode root = objectMapper.readTree(response.body());
        String rawText = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText();
        if (rawText == null || rawText.isBlank()) {
            throw new RuntimeException("Resposta vazia do Gemini");
        }

        String cleaned = rawText.trim();
        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceAll("^```(?:json)?\\s*", "").replaceAll("\\s*```$", "");
        }

        Map<String, Object> parsed = objectMapper.readValue(cleaned, new TypeReference<>() {});
        if (!parsed.containsKey("workouts")) {
            throw new RuntimeException("JSON do Gemini sem campo workouts");
        }
        return parsed;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> ensureFullHorizonToTargetDate(
            Map<String, Object> geminiResult,
            AthleteBiometrics bio,
            AthleteAnamnesis anamnesis,
            SafetyContext safety,
            GoalAnalysis goalAnalysis,
            DosingPlan dosingPlan,
            String eventName,
            LocalDate targetDate,
            String modality,
            String targetDistanceLabel,
            Double eventDistanceKm,
            LocalDate today,
            int weeksRemaining,
            String periodizationModel,
            int transitionWeeks
    ) {
        List<Map<String, Object>> rawWorkouts = (List<Map<String, Object>>) geminiResult.getOrDefault("workouts", List.of());
        List<Map<String, Object>> combined = new ArrayList<>();
        LocalDate maxDate = null;

        for (Map<String, Object> w : rawWorkouts) {
            Object dObj = w.get("date");
            if (dObj == null) continue;
            try {
                LocalDate d = LocalDate.parse(String.valueOf(dObj).trim());
                if (d.isBefore(today) || d.isAfter(targetDate)) continue;
                combined.add(w);
                if (maxDate == null || d.isAfter(maxDate)) {
                    maxDate = d;
                }
            } catch (Exception ignored) {
                // Skip invalid date entries from LLM output
            }
        }

        if (maxDate == null || maxDate.isBefore(targetDate)) {
            LocalDate resumeFrom = maxDate != null ? maxDate.plusDays(1) : today;
            List<Map<String, Object>> tail = generatePeriodizedWorkoutsRange(
                    bio, anamnesis, safety, goalAnalysis, dosingPlan,
                    eventName, targetDate, modality,
                    targetDistanceLabel, eventDistanceKm, today, resumeFrom, weeksRemaining, combined.size(),
                    periodizationModel, transitionWeeks
            );
            combined.addAll(tail);
        } else if (transitionWeeks > 0) {
            combined.addAll(generateTransitionWorkouts(
                    targetDate, transitionWeeks, modality, bio, safety, Set.of()
            ));
        }

        Map<String, Object> updated = new LinkedHashMap<>(geminiResult);
        updated.put("workouts", combined);
        return updated;
    }

    private List<Map<String, Object>> generatePeriodizedWorkoutsRange(
            AthleteBiometrics bio,
            AthleteAnamnesis anamnesis,
            SafetyContext safety,
            GoalAnalysis goalAnalysis,
            DosingPlan dosingPlan,
            String eventName,
            LocalDate targetDate,
            String modality,
            String targetDistanceLabel,
            Double eventDistanceKm,
            LocalDate planStartDate,
            LocalDate cursorStartDate,
            int totalWeeks,
            int initialSessionCounter,
            String periodizationModel,
            int transitionWeeks
    ) {
        return generatePeriodizedWorkoutsRange(
                bio, anamnesis, safety, goalAnalysis, dosingPlan,
                eventName, targetDate, modality, targetDistanceLabel, eventDistanceKm,
                planStartDate, cursorStartDate, totalWeeks, initialSessionCounter,
                null, Set.of(), periodizationModel, transitionWeeks
        );
    }

    private List<Map<String, Object>> generatePeriodizedWorkoutsRange(
            AthleteBiometrics bio,
            AthleteAnamnesis anamnesis,
            SafetyContext safety,
            GoalAnalysis goalAnalysis,
            DosingPlan dosingPlan,
            String eventName,
            LocalDate targetDate,
            String modality,
            String targetDistanceLabel,
            Double eventDistanceKm,
            LocalDate planStartDate,
            LocalDate cursorStartDate,
            int totalWeeks,
            int initialSessionCounter,
            HistoricalAdaptation adaptation,
            Set<LocalDate> occupiedExecutedDates,
            String periodizationModel,
            int transitionWeeks
    ) {
        int weeksTotal = Math.max(1, totalWeeks);
        int effectiveWeeklyFreq = dosingPlan.recommendedDaysPerWeek;
        List<DayOfWeek> normalTrainingDays = selectTrainingDays(effectiveWeeklyFreq, targetDate);
        List<DayOfWeek> deloadTrainingDays = effectiveWeeklyFreq <= 3
                ? selectTrainingDays(effectiveWeeklyFreq, targetDate)
                : selectTrainingDays(Math.max(1, effectiveWeeklyFreq - 1), targetDate);
        List<DayOfWeek> taperTrainingDays = selectTrainingDays(Math.min(3, Math.max(1, effectiveWeeklyFreq)), targetDate);

        List<Map<String, Object>> workouts = new ArrayList<>();
        int baseFtp = goalAnalysis.currentWatts > 0 ? goalAnalysis.currentWatts
                : ((bio != null && bio.getFtpCycling() != null) ? bio.getFtpCycling() : 230);
        int targetFtp = goalAnalysis.targetWatts > 0 ? goalAnalysis.targetWatts : baseFtp;

        int z2Hr = (bio != null && bio.getZ2MaxBpm() != null) ? bio.getZ2MaxBpm() : 142;
        int z3Hr = (bio != null && bio.getZ3MaxBpm() != null) ? bio.getZ3MaxBpm() : 156;
        int z4Hr = (bio != null && bio.getZ4MaxBpm() != null) ? bio.getZ4MaxBpm() : 168;
        int z5Hr = (bio != null && bio.getZ5MinBpm() != null) ? bio.getZ5MinBpm() : 174;
        String baseCss = (bio != null && bio.getCssSwimPace() != null) ? bio.getCssSwimPace() : "1:45 /100m";

        double startVolumeFactor = 1.0;
        if (anamnesis != null && "Iniciante".equalsIgnoreCase(anamnesis.getExperienceLevel())) {
            startVolumeFactor = 0.80;
        } else if (anamnesis != null && anamnesis.getExperienceLevel() != null && anamnesis.getExperienceLevel().contains("PRO")) {
            startVolumeFactor = 1.15;
        }
        if (safety.hasInjuryOrDiscomfort) {
            startVolumeFactor *= 0.85;
        }

        LocalDate startMonday = planStartDate.with(DayOfWeek.MONDAY);
        LocalDate cursor = cursorStartDate;
        int sessionCounter = initialSessionCounter;

        while (!cursor.isAfter(targetDate)) {
            if (occupiedExecutedDates != null && occupiedExecutedDates.contains(cursor)) {
                cursor = cursor.plusDays(1);
                continue;
            }

            int weekIndex = (int) Math.max(0, ChronoUnit.WEEKS.between(startMonday, cursor.with(DayOfWeek.MONDAY)));
            double cycleProgress = weeksTotal > 1 ? Math.min(1.0, weekIndex / (double) (weeksTotal - 1)) : 1.0;
            boolean isTaperWeek = ChronoUnit.DAYS.between(cursor, targetDate) <= 6;
            boolean isDeloadWeek = !isTaperWeek && ((weekIndex + 1) % 4 == 0);
            boolean isEventDay = cursor.equals(targetDate);

            List<DayOfWeek> activeWeekDays = isTaperWeek ? taperTrainingDays : (isDeloadWeek ? deloadTrainingDays : normalTrainingDays);

            double progressionFactor = PeriodizationSupport.progressionMultiplier(
                    periodizationModel, cycleProgress, weekIndex, isDeloadWeek, isTaperWeek
            );
            double factor = startVolumeFactor * progressionFactor;

            long daysFromReplan = adaptation != null ? Math.max(0, ChronoUnit.DAYS.between(cursorStartDate, cursor)) : 999L;
            SafetyContext activeSafety = safety;
            GoalAnalysis activeGoal = goalAnalysis;

            if (adaptation != null) {
                double rampT = Math.min(1.0, daysFromReplan / 21.0);
                double historyFactor = adaptation.initialVolumeFactor
                        + (adaptation.steadyVolumeFactor - adaptation.initialVolumeFactor) * rampT;
                factor *= historyFactor;

                if (daysFromReplan < adaptation.safeIntensityDays && !safety.restrictedHighIntensity) {
                    SafetyContext guarded = new SafetyContext();
                    guarded.restrictedHighIntensity = true;
                    guarded.usesBetaBlockers = safety.usesBetaBlockers;
                    guarded.hasInjuryOrDiscomfort = safety.hasInjuryOrDiscomfort;
                    guarded.hasAsthma = safety.hasAsthma;
                    guarded.alerts = new ArrayList<>(safety.alerts);
                    guarded.alerts.add("Readaptação gradual pós-histórico (sem estímulos máximos nos primeiros " + adaptation.safeIntensityDays + " dias).");
                    activeSafety = guarded;
                }

                if (adaptation.paceAdjustmentSec != 0 && daysFromReplan < 28) {
                    double paceWeight = 1.0 - (daysFromReplan / 28.0);
                    int deltaSec = (int) Math.round(adaptation.paceAdjustmentSec * paceWeight);
                    if (deltaSec != 0) {
                        GoalAnalysis adj = new GoalAnalysis();
                        adj.targetTotalSeconds = goalAnalysis.targetTotalSeconds;
                        adj.targetPaceSecPerKm = goalAnalysis.targetPaceSecPerKm > 0
                                ? Math.max(150, goalAnalysis.targetPaceSecPerKm + deltaSec)
                                : 0;
                        adj.currentTotalSeconds = goalAnalysis.currentTotalSeconds;
                        adj.currentPaceSecPerKm = goalAnalysis.currentPaceSecPerKm > 0
                                ? Math.max(165, goalAnalysis.currentPaceSecPerKm + deltaSec)
                                : 0;
                        adj.currentWatts = goalAnalysis.currentWatts;
                        adj.targetWatts = deltaSec > 0
                                ? (int) Math.round(goalAnalysis.targetWatts * 0.94)
                                : goalAnalysis.targetWatts;
                        adj.targetSpeedKmh = goalAnalysis.targetSpeedKmh;
                        adj.summaryLine = goalAnalysis.summaryLine;
                        adj.feasibilityNote = goalAnalysis.feasibilityNote;
                        activeGoal = adj;
                    }
                }
            }

            if (isEventDay) {
                workouts.add(buildRaceDayWorkout(eventName, targetDate, modality, targetDistanceLabel,
                        eventDistanceKm, goalAnalysis, z3Hr, z4Hr, safety));
            } else if (activeWeekDays.contains(cursor.getDayOfWeek())) {
                // Skip hard session the day right before race day
                if (isTaperWeek && ChronoUnit.DAYS.between(cursor, targetDate) == 1) {
                    cursor = cursor.plusDays(1);
                    continue;
                }
                int slotInWeek = activeWeekDays.indexOf(cursor.getDayOfWeek());
                Map<String, Object> w = buildSmartWorkoutForSlot(
                        cursor, weekIndex + 1, cycleProgress, slotInWeek, activeWeekDays.size(), isDeloadWeek, isTaperWeek,
                        modality, eventDistanceKm, activeGoal, factor, activeSafety,
                        baseFtp, targetFtp, z2Hr, z3Hr, z4Hr, z5Hr, baseCss, sessionCounter
                );

                // Proteção inteligente no Longo durante as 4 primeiras semanas após replanejamento:
                // evita salto brusco de quilometragem além do maior longo realmente cumprido no histórico
                if (adaptation != null && !isTaperWeek && "LONGO".equals(w.get("sessionType"))
                        && adaptation.maxActualLongKm > 0 && daysFromReplan <= 28) {
                    Double plannedKm = toDouble(w.get("plannedDistanceKm"));
                    int weekOffset = (int) (daysFromReplan / 7L);
                    double safeCeiling = Math.max(4.5, adaptation.maxActualLongKm * (adaptation.initialVolumeFactor + 0.14 * (weekOffset + 1)));
                    if (plannedKm != null && plannedKm > safeCeiling) {
                        double capped = Math.round(safeCeiling * 10.0) / 10.0;
                        double ratio = capped / plannedKm;
                        w.put("plannedDistanceKm", capped);
                        Integer oldMins = toInt(w.get("plannedDurationMinutes"));
                        if (oldMins != null) {
                            w.put("plannedDurationMinutes", Math.max(25, (int) Math.round(oldMins * ratio)));
                        }
                        Integer oldTss = toInt(w.get("plannedTss"));
                        if (oldTss != null) {
                            w.put("plannedTss", Math.max(30, (int) Math.round(oldTss * ratio)));
                        }
                    }
                }

                if (adaptation != null) {
                    String prevDiag = toStr(w.get("systemDiagnosis"));
                    String note = adaptation.adaptationLabel;
                    w.put("systemDiagnosis", (prevDiag != null ? prevDiag + " • " : "") + "Reajuste IA: " + note);
                } else {
                    String prevDiag = toStr(w.get("systemDiagnosis"));
                    String modelTag = PeriodizationSupport.modelLabel(periodizationModel);
                    w.put("systemDiagnosis", (prevDiag != null ? prevDiag + " • " : "") + modelTag);
                }

                workouts.add(w);
                sessionCounter++;
            }
            cursor = cursor.plusDays(1);
        }

        if (transitionWeeks > 0) {
            workouts.addAll(generateTransitionWorkouts(
                    targetDate, transitionWeeks, modality, bio, safety, occupiedExecutedDates
            ));
        }

        return workouts;
    }

    private List<Map<String, Object>> generateTransitionWorkouts(
            LocalDate targetDate,
            int transitionWeeks,
            String modality,
            AthleteBiometrics bio,
            SafetyContext safety,
            Set<LocalDate> occupiedExecutedDates
    ) {
        List<Map<String, Object>> transition = new ArrayList<>();
        if (transitionWeeks <= 0 || targetDate == null) return transition;
        int z2Hr = (bio != null && bio.getZ2MaxBpm() != null) ? bio.getZ2MaxBpm() : 142;
        String baseCss = (bio != null && bio.getCssSwimPace() != null) ? bio.getCssSwimPace() : "1:45 /100m";
        String modUpper = modality != null ? modality.toUpperCase() : "RUN";
        boolean isTri = modUpper.contains("TRIATHLON") || modUpper.contains("MULTISPORT");
        boolean isSwim = modUpper.contains("SWIM") || modUpper.contains("NATACAO");
        boolean isBike = modUpper.contains("RIDE") || modUpper.contains("BIKE") || modUpper.contains("MTB");

        LocalDate end = targetDate.plusWeeks(transitionWeeks);
        LocalDate cursor = targetDate.plusDays(1);
        while (!cursor.isAfter(end)) {
            if (occupiedExecutedDates != null && occupiedExecutedDates.contains(cursor)) {
                cursor = cursor.plusDays(1);
                continue;
            }
            DayOfWeek dow = cursor.getDayOfWeek();
            boolean activeDay = (dow == DayOfWeek.TUESDAY || dow == DayOfWeek.THURSDAY || dow == DayOfWeek.SATURDAY);
            if (!activeDay) {
                cursor = cursor.plusDays(1);
                continue;
            }
            long weekAfter = Math.max(1, ((ChronoUnit.DAYS.between(targetDate, cursor) - 1) / 7) + 1);
            String recMod = isTri
                    ? (dow == DayOfWeek.TUESDAY ? "PoolSwim" : (dow == DayOfWeek.THURSDAY ? "WeightTraining" : "Ride"))
                    : (isSwim ? "PoolSwim" : (isBike ? "Ride" : (dow == DayOfWeek.THURSDAY ? "WeightTraining" : "Run")));

            Map<String, Object> w = new LinkedHashMap<>();
            w.put("date", cursor.toString());
            w.put("modality", recMod);
            w.put("sessionType", "REGENERATIVO");
            w.put("plannedHeartRateZone", "ZONA 1-2");
            w.put("plannedHeartRateBpm", Math.max(105, z2Hr - 12));
            w.put("plannedBorgScale", 3);
            w.put("plannedDurationMinutes", weekAfter == 1 ? 30 : 40);
            w.put("plannedTss", weekAfter == 1 ? 20 : 28);
            if ("WeightTraining".equals(recMod)) {
                w.put("title", "Transição • Mobilidade e Core");
                w.put("plannedDistanceKm", null);
                w.put("stage1Title", "Liberação");
                w.put("stage1Desc", "10 min liberação miofascial e respiração diafragmática");
                w.put("stage2Title", "Bloco Principal");
                w.put("stage2Desc", "Mobilidade de quadril/tornozelo + estabilidade de core sem carga");
                w.put("stage3Title", "Fechamento");
                w.put("stage3Desc", "5 min alongamento leve");
            } else if ("PoolSwim".equals(recMod)) {
                w.put("title", "Transição • Natação Solta Regenerativa");
                w.put("plannedDistanceKm", weekAfter == 1 ? 0.8 : 1.2);
                w.put("plannedPace", baseCss);
                w.put("poolLengthMeters", 25);
                w.put("swimStroke", "Crawl Leve");
                w.put("stage1Title", "Aquecimento");
                w.put("stage1Desc", "200m crawl bem solto");
                w.put("stage2Title", "Bloco Principal");
                w.put("stage2Desc", (weekAfter == 1 ? "400m" : "800m") + " contínuo em Z1 sem pressão articular");
                w.put("stage3Title", "Soltura");
                w.put("stage3Desc", "200m educativos leves");
            } else if ("Ride".equals(recMod)) {
                w.put("title", "Transição • Giro Leve Pós-Prova");
                w.put("plannedDistanceKm", weekAfter == 1 ? 18.0 : 25.0);
                w.put("plannedAvgSpeedKmh", 25.0);
                w.put("plannedCadence", 90);
                w.put("stage1Title", "Aquecimento");
                w.put("stage1Desc", "10 min giro muito leve em Z1");
                w.put("stage2Title", "Bloco Principal");
                w.put("stage2Desc", "Spin regenerativo com cadência alta e baixo torque (Z1-Z2)");
                w.put("stage3Title", "Desaquecimento");
                w.put("stage3Desc", "5 min soltura final");
            } else {
                w.put("title", "Transição • Trote Regenerativo Pós-Prova");
                w.put("plannedDistanceKm", weekAfter == 1 ? 4.0 : 6.0);
                w.put("plannedPace", "6:30 /km");
                w.put("stage1Title", "Caminhada + Trote");
                w.put("stage1Desc", "5 min caminhada rápida + 5 min trote leve");
                w.put("stage2Title", "Bloco Principal");
                w.put("stage2Desc", "Rodagem solta em Z1-Z2 focada em recuperação muscular");
                w.put("stage3Title", "Desaquecimento");
                w.put("stage3Desc", "5 min alongamento suave");
            }
            w.put("systemDiagnosis", String.format(
                    "Fase Transição (Sem %d pós-prova): recuperação física e mental sem carga de impacto%s.",
                    weekAfter, safety.hasInjuryOrDiscomfort ? " (proteção articular)" : ""
            ));
            transition.add(w);
            cursor = cursor.plusDays(1);
        }
        return transition;
    }

    private Map<String, Object> generateLocalPeriodizedPlan(
            Athlete athlete,
            AthleteBiometrics bio,
            AthleteAnamnesis anamnesis,
            SafetyContext safety,
            GoalAnalysis goalAnalysis,
            DosingPlan dosingPlan,
            String eventName,
            LocalDate targetDate,
            int weeklyFreq,
            String modality,
            String targetDistanceLabel,
            Double eventDistanceKm,
            String goalMetricType,
            String goalTargetValue,
            String currentBaselineValue,
            String coachPromptNotes,
            LocalDate today,
            int weeksRemaining,
            String periodizationModel,
            int transitionWeeks
    ) {
        List<Map<String, Object>> workouts = generatePeriodizedWorkoutsRange(
                bio, anamnesis, safety, goalAnalysis, dosingPlan,
                eventName, targetDate, modality, targetDistanceLabel, eventDistanceKm,
                today, today, weeksRemaining, 0, periodizationModel, transitionWeeks
        );

        String currentPhase = weeksRemaining <= 2
                ? "Polimento (Taper) • Ritmo de Prova"
                : (weeksRemaining <= 6 ? "Fase Específica • Evolução de Limiar" : "Fase Base → Construção Progressiva");

        StringBuilder summary = new StringBuilder();
        summary.append(String.format(
                "Plano periodizado para %s (%s) em %s (%d semanas • %d sessões geradas até o dia da prova). ",
                eventName,
                eventDistanceKm != null ? formatDistLabel(eventDistanceKm) : modality,
                targetDate,
                weeksRemaining,
                workouts.size()
        ));
        summary.append(dosingPlan.rationale).append(" ");
        if (!goalAnalysis.summaryLine.isBlank()) {
            summary.append(goalAnalysis.summaryLine).append(" ");
        }
        if (goalAnalysis.feasibilityNote != null) {
            summary.append(goalAnalysis.feasibilityNote).append(" ");
        }
        if (athlete != null && athlete.getAge() != null && athlete.getAge() >= 40 && dosingPlan.recommendedDaysPerWeek <= 3) {
            summary.append(String.format("Com %d anos, priorizamos mínimo de 48h entre estímulos intensos e recomenda-se 2 sessões curtas (20 min) de fortalecimento de panturrilha, glúteo médio e core nos dias sem corrida. ", athlete.getAge()));
        }
        if (goalAnalysis.targetPaceSecPerKm > 0 && !modality.toUpperCase().contains("RIDE") && !modality.toUpperCase().contains("SWIM")) {
            int tPace = goalAnalysis.targetPaceSecPerKm;
            int cPace = goalAnalysis.currentPaceSecPerKm > 0 ? goalAnalysis.currentPaceSecPerKm : tPace + 25;
            int z2Lo = Math.max(cPace + 55, tPace + 75);
            int z2Hi = z2Lo + 20;
            int z3Lo = cPace + 12;
            int z3Hi = z3Lo + 15;
            int z4Lo = tPace + 10;
            int z4Hi = tPace + 20;
            summary.append(String.format("Zonas de Pace: Z2 %s–%s | Z3 %s–%s | Z4 Limiar %s–%s | Z5 Alvo %s–%s. ",
                    formatPaceFromSec(z2Lo), formatPaceFromSec(z2Hi),
                    formatPaceFromSec(z3Lo), formatPaceFromSec(z3Hi),
                    formatPaceFromSec(z4Lo), formatPaceFromSec(z4Hi),
                    formatPaceFromSec(Math.max(150, tPace - 5)), formatPaceFromSec(tPace)));
        }
        summary.append(String.format(
                "Estrutura %s (Base → Específica → Polimento%s). ",
                PeriodizationSupport.modelLabel(periodizationModel),
                transitionWeeks > 0 ? " → Transição " + transitionWeeks + " sem" : ""
        ));
        if (!coachPromptNotes.isBlank()) {
            summary.append("Contexto considerado: \"").append(coachPromptNotes).append("\". ");
        }
        if (!safety.alerts.isEmpty()) {
            summary.append("Adaptações clínicas da Anamnese: ").append(String.join("; ", safety.alerts)).append(".");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("currentPhase", currentPhase);
        result.put("planSummary", summary.toString().trim());
        result.put("workouts", workouts);
        return result;
    }

    private Map<String, Object> buildSmartWorkoutForSlot(
            LocalDate date,
            int weekNum,
            double cycleProgress,
            int slotIndex,
            int weeklyFreq,
            boolean isDeload,
            boolean isTaper,
            String modality,
            Double eventDistanceKm,
            GoalAnalysis goalAnalysis,
            double factor,
            SafetyContext safety,
            int baseFtp,
            int targetFtp,
            int z2Hr,
            int z3Hr,
            int z4Hr,
            int z5Hr,
            String baseCss,
            int counter
    ) {
        String modUpper = modality.toUpperCase();
        boolean isLastSlotOfWeek = (slotIndex == weeklyFreq - 1);
        boolean isThreeDaySplit = (weeklyFreq == 3);
        boolean isPreLongSlot = !isTaper && !isLastSlotOfWeek
                && date.getDayOfWeek() == DayOfWeek.SATURDAY
                && slotIndex == weeklyFreq - 2;
        boolean isQualitySlot = !isTaper && !isLastSlotOfWeek && !isPreLongSlot
                && (isThreeDaySplit ? slotIndex == 0 : (slotIndex == 1 || (weeklyFreq >= 6 && slotIndex == 3)));
        boolean isThresholdSlot = !isTaper && !isLastSlotOfWeek && !isPreLongSlot && !isQualitySlot
                && (isThreeDaySplit ? slotIndex == 1 : (weeklyFreq >= 4 && slotIndex == 2));
        int weekdayVariant = Math.floorMod(slotIndex + weekNum, 3);

        int phase = (cycleProgress < 0.34) ? 1 : (cycleProgress < 0.67 ? 2 : 3);
        boolean isPenultimateTaper = !isTaper && !isDeload && cycleProgress >= 0.90;
        int blockStep = Math.floorMod(weekNum - 1, 4); // 0, 1, 2 (build), 3 (deload/transition)
        int mesocycleIdx = Math.max(0, (weekNum - 1) / 4);
        int motif = Math.floorMod(mesocycleIdx * 3 + blockStep, 6);
        int deloadVariant = Math.floorMod(mesocycleIdx, 3);
        double buildProgress = Math.min(1.0, Math.max(0.0, cycleProgress / 0.85));

        // MULTISPORT / TRIATHLON
        if (modUpper.equals("TRIATHLON") || modUpper.equals("MULTISPORT")) {
            double totalTriKm = eventDistanceKm != null && eventDistanceKm > 0 ? eventDistanceKm : 51.5;
            double triSwimKm;
            double triBikeKm;
            double triRunKm;
            if (totalTriKm <= 32.0) { // Sprint
                triSwimKm = 0.75;
                triBikeKm = 20.0;
                triRunKm = 5.0;
            } else if (totalTriKm <= 68.0) { // Olímpico
                triSwimKm = 1.5;
                triBikeKm = 40.0;
                triRunKm = 10.0;
            } else if (totalTriKm <= 140.0) { // Half Ironman 70.3
                triSwimKm = 1.9;
                triBikeKm = 90.0;
                triRunKm = 21.1;
            } else { // Full Ironman 140.6
                triSwimKm = 3.8;
                triBikeKm = 180.0;
                triRunKm = 42.2;
            }

            if (isTaper) {
                String taperMod = (slotIndex % 2 == 0) ? "PoolSwim" : "Run";
                return buildSmartWorkoutForSlot(date, weekNum, cycleProgress, slotIndex, weeklyFreq, isDeload, true,
                        taperMod, taperMod.equals("PoolSwim") ? triSwimKm : triRunKm, goalAnalysis, factor * 0.7, safety,
                        baseFtp, targetFtp, z2Hr, z3Hr, z4Hr, z5Hr, baseCss, counter);
            }
            if (isLastSlotOfWeek) {
                if (blockStep == 0 || blockStep == 2 || isPenultimateTaper) {
                    return buildMultisportBrickWorkout(date, weekNum, phase, cycleProgress, isDeload, isPenultimateTaper,
                            motif, triBikeKm, triRunKm, factor, safety, baseFtp, targetFtp, z2Hr, z3Hr);
                }
                // Alterna domingo entre Brick e Longão focado em Bike ou Run para evitar monotonia
                String sundayMod = (mesocycleIdx % 2 == 0) ? "Ride" : "Run";
                return buildSmartWorkoutForSlot(date, weekNum, cycleProgress, slotIndex, weeklyFreq, isDeload, false,
                        sundayMod, sundayMod.equals("Ride") ? triBikeKm : triRunKm, goalAnalysis, factor, safety,
                        baseFtp, targetFtp, z2Hr, z3Hr, z4Hr, z5Hr, baseCss, counter);
            }
            if (isPreLongSlot) {
                // Sábado antes do Longão/Brick de domingo: alterna Natação Águas Abertas e Ciclismo Cadência
                String satMod = (weekNum % 2 == 0) ? "OpenWaterSwim" : "Ride";
                double satDist = satMod.equals("Ride") ? triBikeKm : triSwimKm;
                return buildSmartWorkoutForSlot(date, weekNum, cycleProgress, slotIndex, weeklyFreq, isDeload, false,
                        satMod, satDist, goalAnalysis, factor * 0.85, safety, baseFtp, targetFtp, z2Hr, z3Hr, z4Hr, z5Hr, baseCss, counter);
            }
            String[] cycleMods = {"PoolSwim", "Ride", "Run", "WeightTraining"};
            int idx = Math.floorMod(slotIndex + weekNum, cycleMods.length);
            String chosen = cycleMods[idx];
            if (chosen.equals("WeightTraining") && weeklyFreq <= 3) chosen = "Run";
            String satModTomorrow = (weekNum % 2 == 0) ? "OpenWaterSwim" : "Ride";
            if (date.getDayOfWeek() == DayOfWeek.FRIDAY && chosen.equalsIgnoreCase(satModTomorrow)) {
                chosen = "Run";
            }
            double legDist = switch (chosen) {
                case "PoolSwim", "OpenWaterSwim" -> triSwimKm;
                case "Ride" -> triBikeKm;
                case "Run" -> triRunKm;
                default -> totalTriKm;
            };
            return buildSmartWorkoutForSlot(date, weekNum, cycleProgress, slotIndex, weeklyFreq, isDeload, false,
                    chosen, legDist, goalAnalysis, factor, safety, baseFtp, targetFtp, z2Hr, z3Hr, z4Hr, z5Hr, baseCss, counter);
        }

        // SWIMMING
        if (modUpper.equals("POOLSWIM") || modUpper.equals("OPENWATERSWIM") || modUpper.equals("NATACAO")) {
            double targetEventMeters = eventDistanceKm != null && eventDistanceKm > 0 ? eventDistanceKm * 1000.0 : 2000.0;
            double startSwimLong = Math.max(1000.0, Math.min(2200.0, targetEventMeters * 0.55));
            double peakSwimLong = targetEventMeters <= 1500.0
                    ? Math.max(1500.0, targetEventMeters * 1.35)
                    : (targetEventMeters <= 3800.0
                        ? Math.max(2200.0, targetEventMeters * 1.08)
                        : Math.min(5500.0, Math.max(3200.0, targetEventMeters * 0.72)));
            double currentSwimLong = startSwimLong + (peakSwimLong - startSwimLong) * buildProgress;
            double swimWave = (blockStep == 0) ? 0.94 : (blockStep == 1 ? 1.00 : 1.06);

            double rawMeters;
            if (isTaper) {
                rawMeters = Math.max(800.0, Math.min(1800.0, targetEventMeters * (slotIndex == 0 ? 0.45 : 0.30)));
            } else if (isLastSlotOfWeek) {
                double swimMult = isPenultimateTaper ? 0.62 : (isDeload ? 0.74 : swimWave);
                rawMeters = Math.max(1000.0, Math.min(5500.0, currentSwimLong * swimMult));
            } else if (isPreLongSlot) {
                rawMeters = Math.min(3600.0, Math.max(1100.0, currentSwimLong * 0.68 * factor));
                if (isPenultimateTaper) rawMeters *= 0.75;
            } else if (isQualitySlot || isThresholdSlot) {
                rawMeters = Math.min(3800.0, Math.max(1200.0, currentSwimLong * 0.78 * factor));
                if (isPenultimateTaper) rawMeters *= 0.72;
            } else {
                double frac = weekdayVariant == 2 ? 0.58 : 0.70;
                rawMeters = Math.min(3400.0, Math.max(1000.0, currentSwimLong * frac * factor));
                if (isPenultimateTaper) rawMeters *= 0.75;
            }
            int meters = (int) (Math.round(rawMeters / 100.0) * 100);
            int warmupMeters = meters <= 1000 ? 200 : 300;
            int cooldownMeters = meters <= 1000 ? 100 : 200;
            int mainMeters = Math.max(400, meters - warmupMeters - cooldownMeters);
            int paceSec100 = goalAnalysis.targetPaceSecPerKm > 0
                    ? (int) Math.round(goalAnalysis.targetPaceSecPerKm)
                    : parsePaceToSec(baseCss, 105);
            if (paceSec100 > 180) paceSec100 = 105;

            boolean allowSwimHigh = isQualitySlot && !safety.restrictedHighIntensity;
            boolean isSwimModerateQuality = isQualitySlot && safety.restrictedHighIntensity;

            String title;
            String zone;
            int hr;
            String sessionType;
            int paceOffset;
            String stage2Desc;

            if (isTaper) {
                zone = "ZONA 2";
                hr = z2Hr;
                sessionType = "REGENERATIVO";
                paceOffset = 4;
                switch (slotIndex) {
                    case 0 -> {
                        title = "Natação Ativação + 4×50m Ritmo";
                        stage2Desc = "Nado leve contínuo intercalado com 4×50m progressivos no ritmo de prova (30s pausa) apenas para sensibilidade.";
                    }
                    case 1 -> {
                        title = "Natação Solta Pré-Prova Z1-Z2";
                        stage2Desc = String.format("Nado contínuo bem solto (%dm) em Z1-Z2 sem acelerações para poupar energia.", mainMeters);
                    }
                    case 2 -> {
                        title = "Natação Técnica & Deslizamento Z1";
                        stage2Desc = "Séries leves de 50m focando deslize, alinhamento corporal e saída limpa da parede.";
                    }
                    default -> {
                        title = (slotIndex % 2 == 0) ? "Natação Relaxamento Aquático Z1" : "Natação Solta de Cadência Z1";
                        stage2Desc = String.format("Nado regenerativo solto (%dm) em Z1 priorizando respiração tranquila e amplitude.", mainMeters);
                    }
                }
            } else if (isLastSlotOfWeek) {
                zone = "ZONA 2";
                hr = z2Hr;
                sessionType = "LONGO";
                paceOffset = isDeload ? 8 : 5;
                if (isPenultimateTaper) {
                    title = "Natação Fundo Polimento Leve Z2";
                    stage2Desc = String.format("Nado contínuo solto (%dm) priorizando eficiência e baixa fadiga pré-prova.", mainMeters);
                } else if (isDeload) {
                    title = deloadVariant == 0 ? "Natação Fundo Regenerativo (Deload)"
                            : (deloadVariant == 1 ? "Natação Contínua Solta Z2 (Deload)" : "Natação Aeróbia Leve (Deload)");
                    stage2Desc = String.format("Sessão regenerativa contínua (%dm) em Z2 com respiração bilateral confortável.", mainMeters);
                } else if (phase == 1) {
                    if (motif % 3 == 0) {
                        title = "Natação Fundo Aeróbio Base Z2";
                        stage2Desc = String.format("Nado contínuo (%dm) em blocos longos de 400m focando deslize e constância de braçada.", mainMeters);
                    } else if (motif % 3 == 1) {
                        title = "Natação Contínua Cadência Z2";
                        stage2Desc = String.format("Nado contínuo (%dm) mantendo cadência constante de braçada e giro calmo em Z2.", mainMeters);
                    } else {
                        title = "Natação Resistência Aeróbia Z2";
                        stage2Desc = String.format("Bloco aeróbio sustentado de %dm em Z2 com foco em controle respiratório.", mainMeters);
                    }
                } else if (phase == 2) {
                    if (motif % 3 == 0) {
                        title = "Natação Fundo Construção Z2";
                        stage2Desc = String.format("Nado contínuo (%dm) em Z2 construindo resistência específica de fundo.", mainMeters);
                    } else if (motif % 3 == 1) {
                        title = "Natação Progressiva em Águas Abertas/Piscina";
                        stage2Desc = String.format("Bloco progressivo de %dm evoluindo suavemente da Z2 para Z3 no terço final.", mainMeters);
                    } else {
                        title = "Natação Volume Específico Z2";
                        stage2Desc = String.format("Volume específico contínuo de %dm em ritmo estável Z2 e técnica limpa.", mainMeters);
                    }
                } else {
                    if (motif % 2 == 0) {
                        title = "Natação Simulado Específico Z2-Z3";
                        stage2Desc = String.format("Simulado de %dm em ritmo de prova com controle respiratório e viradas fluidas.", mainMeters);
                    } else {
                        title = "Natação Fundo Sustentado Pré-Polimento";
                        stage2Desc = String.format("Nado sustentado de %dm em Z2 alta consolidando ritmo para o polimento.", mainMeters);
                    }
                }
            } else if (isPreLongSlot) {
                zone = isDeload ? "ZONA 2" : "ZONA 3";
                hr = isDeload ? z2Hr : z3Hr;
                sessionType = isDeload ? "REGENERATIVO" : "TEMPO_RUN";
                paceOffset = 4;
                if (isDeload) {
                    title = "Natação Solta & Mobilidade (Deload)";
                    stage2Desc = String.format("Nado leve de %dm em Z2 com educativos de respiração e braçada solta.", mainMeters);
                } else if (weekNum % 2 == 0) {
                    title = "Natação Técnica, Viradas & Ritmo Z3";
                    stage2Desc = String.format("Blocos de 200m (%dm total) em ritmo controlado Z3 com foco em entrada na parede e viradas.", mainMeters);
                } else {
                    title = "Natação Navegação & Respiração Z2-Z3";
                    stage2Desc = String.format("Blocos de 250m (%dm total) em Z2-Z3 treinando visada frontal e respiração bilateral 3×1.", mainMeters);
                }
            } else if (allowSwimHigh) {
                zone = isDeload ? "ZONA 2" : "ZONA 4";
                hr = isDeload ? z2Hr : z4Hr;
                sessionType = isDeload ? "REGENERATIVO" : "INTERVALADO_Z5";
                paceOffset = isDeload ? 6 : 0;
                if (isDeload) {
                    if (deloadVariant == 0) {
                        title = "Natação Séries Leves 8×50m (Deload)";
                        mainMeters = 400;
                        stage2Desc = "8×50m em ritmo fluido com pausas generosas de 30s para recuperar.";
                    } else {
                        title = "Natação Técnica & Tiros Soltos (Deload)";
                        mainMeters = 600;
                        stage2Desc = "6×100m alternando 50m educativo + 50m solto com 25s de descanso.";
                    }
                } else {
                    switch (motif) {
                        case 0 -> {
                            title = "Natação Séries CSS 10×100m";
                            mainMeters = 1000;
                            stage2Desc = "10×100m no ritmo alvo CSS com pausas curtas de 15–20s mantendo qualidade de braçada.";
                        }
                        case 1 -> {
                            title = "Natação Limiar 5×200m Ritmo Prova";
                            mainMeters = 1000;
                            stage2Desc = "5×200m no ritmo de limiar/prova com pausas de 25s controlando a eficiência.";
                        }
                        case 2 -> {
                            title = "Natação Pirâmide CSS 100-200-300-200-100m";
                            mainMeters = 900;
                            stage2Desc = "Pirâmide 100-200-300-200-100m em CSS com 20s a 30s de pausa entre cada degrau.";
                        }
                        case 3 -> {
                            title = "Natação Velocidade Crítica 8×150m";
                            mainMeters = 1200;
                            stage2Desc = "8×150m sustentando velocidade crítica (Z4) com 20s de descanso entre séries.";
                        }
                        case 4 -> {
                            title = "Natação Fracionado 4×300m Z4";
                            mainMeters = 1200;
                            stage2Desc = "4×300m firmes em Z4 com 30s de intervalo focando parciais negativas.";
                        }
                        default -> {
                            title = "Natação Mista 3×200m + 6×50m CSS";
                            mainMeters = 900;
                            stage2Desc = "3×200m contínuos em CSS (25s pausa) + 6×50m ágeis para fechar com técnica limpa.";
                        }
                    }
                }
            } else if (isSwimModerateQuality) {
                zone = isDeload ? "ZONA 2" : "ZONA 3";
                hr = isDeload ? z2Hr : z3Hr;
                sessionType = isDeload ? "REGENERATIVO" : "TEMPO_RUN";
                paceOffset = 3;
                if (isDeload) {
                    if (deloadVariant == 0) {
                        title = "Natação Regenerativa c/ Educativos (Deload)";
                        mainMeters = Math.max(400, mainMeters);
                        stage2Desc = String.format("Blocos leves de 100m (%dm total) com educativos focando amplitude dentro da faixa segura PAR-Q+.", mainMeters);
                    } else {
                        title = "Natação Fluidez Controlada Z2 (Deload)";
                        mainMeters = Math.max(400, mainMeters);
                        stage2Desc = String.format("Nado fluido e contínuo (%dm) em Z2 com respiração confortável (PAR-Q+).", mainMeters);
                    }
                } else {
                    switch (motif) {
                        case 0 -> {
                            title = "Natação Pirâmide Progressiva Z2-Z3";
                            mainMeters = 900;
                            stage2Desc = "Pirâmide 100-200-300-200-100m progredindo de Z2 para Z3 com 25s de descanso.";
                        }
                        case 1 -> {
                            title = "Natação Escada Controlada 4×250m Z3";
                            mainMeters = 1000;
                            stage2Desc = "4×250m contínuos em ritmo Z3 com 25s de intervalo mantendo conforto respiratório.";
                        }
                        case 2 -> {
                            title = "Natação Blocos Sub-Limiar 6×150m Z3";
                            mainMeters = 900;
                            stage2Desc = "6×150m em Z3 sub-limiar com 20s de pausa mantendo braçada longa.";
                        }
                        case 3 -> {
                            title = "Natação Ritmo Constante 3×400m Z3";
                            mainMeters = 1200;
                            stage2Desc = "3×400m constantes em Z3 com 30s de intervalo focando regularidade.";
                        }
                        case 4 -> {
                            title = "Natação Fartlek Aquático Z2-Z3";
                            mainMeters = Math.max(800, mainMeters);
                            stage2Desc = String.format("Fartlek de %dm alternando 50m firmes em Z3 e 50m soltos em Z2.", mainMeters);
                        }
                        default -> {
                            title = "Natação Sustentação Técnica 5×200m Z3";
                            mainMeters = 1000;
                            stage2Desc = "5×200m em Z3 controlada (25s pausa) mantendo contagem estável de braçadas.";
                        }
                    }
                }
            } else if (isThresholdSlot) {
                zone = "ZONA 3";
                hr = z3Hr;
                sessionType = "TEMPO_RUN";
                paceOffset = 3;
                switch (motif % 4) {
                    case 0 -> {
                        title = "Natação Ritmo Cruzeiro 3×400m Z3";
                        mainMeters = 1200;
                        stage2Desc = "3×400m em ritmo cruzeiro Z3 com 30s de pausa mantendo eficiência hidrodinâmica.";
                    }
                    case 1 -> {
                        title = "Natação Progressiva 2×600m (Z2→Z3)";
                        mainMeters = 1200;
                        stage2Desc = "2×600m progredindo os últimos 200m de cada bloco de Z2 para Z3 (40s pausa).";
                    }
                    case 2 -> {
                        title = "Natação Tempo Contínuo 1000m Z3";
                        mainMeters = 1000;
                        stage2Desc = "1000m contínuos sustentando ritmo firme Z3 sem pausas intermediárias.";
                    }
                    default -> {
                        title = "Natação Blocos 4×300m Pace Constante";
                        mainMeters = 1200;
                        stage2Desc = "4×300m em pace constante Z3 com 25s de descanso e contagem regular de braçadas.";
                    }
                }
            } else if (weekdayVariant == 0) {
                zone = "ZONA 2";
                hr = z2Hr;
                sessionType = "REGENERATIVO";
                paceOffset = 8;
                if (weekNum % 2 == 0) {
                    title = "Natação Técnica, Alinhamento & Educativos";
                    stage2Desc = String.format("Séries de 50m/100m (%dm total) com foco em deslizamento, alinhamento e pegada alta.", mainMeters);
                } else {
                    title = "Natação Pegada Alta & Controle Core";
                    stage2Desc = String.format("Blocos de 100m (%dm total) com foco em estabilidade de quadril e tração subaquática.", mainMeters);
                }
            } else if (weekdayVariant == 1) {
                zone = "ZONA 2";
                hr = z2Hr;
                sessionType = "TEMPO_RUN";
                paceOffset = 6;
                String pullSet = mainMeters >= 1200 ? "3×400m" : (mainMeters >= 800 ? "4×200m" : "4×150m");
                if (weekNum % 2 == 0) {
                    title = "Natação Pullbuoy, Força & Respiração";
                    stage2Desc = String.format("Séries com pullbuoy (%s) focando tração subaquática e respiração bilateral 3×1.", pullSet);
                } else {
                    title = "Natação Palmar/Pullbuoy Resistência Z2";
                    stage2Desc = String.format("Séries com palmar e pullbuoy (%s) em Z2 desenvolvendo força específica de braçada.", pullSet);
                }
            } else {
                title = (weekNum % 2 == 0) ? "Natação Solta Regenerativa & Fluidez" : "Natação Recuperação Ativa & Pernada Leve";
                zone = "ZONA 1";
                hr = Math.max(115, z2Hr - 12);
                sessionType = "REGENERATIVO";
                paceOffset = 12;
                stage2Desc = String.format("Sessão leve de %dm em Z1 alternando nado solto e pernada suave para recuperação ativa.", mainMeters);
            }

            meters = warmupMeters + mainMeters + cooldownMeters;
            int mins = Math.max(25, (int) Math.round((meters / 100.0) * (paceSec100 / 60.0) * 1.15));
            String paceLabel = formatPace100m(paceSec100 + paceOffset);
            Map<String, Object> w = baseWorkoutMap(date, title, modality, sessionType,
                    meters / 1000.0, mins, paceLabel, zone, hr, null,
                    allowSwimHigh ? 58 : (isPreLongSlot || isSwimModerateQuality || isThresholdSlot ? 48 : 38),
                    allowSwimHigh ? 7 : (isPreLongSlot || isSwimModerateQuality || isThresholdSlot ? 6 : 4));
            if (modUpper.equals("POOLSWIM") || modUpper.equals("NATACAO")) {
                w.put("poolLengthMeters", 25);
            }
            w.put("swimStroke", allowSwimHigh ? "Crawl / Livre" : (weekdayVariant == 1 ? "Crawl c/ Pullbuoy" : "Educativos + Crawl"));
            w.put("stage1Title", "Etapa 1: Aquecimento Técnico (" + warmupMeters + "m)");
            w.put("stage1Desc", warmupMeters == 200
                    ? "100m crawl solto + 2x50m educativos (pegada e respiração bilateral)."
                    : "150m crawl solto + 3x50m educativos (pegada e respiração bilateral).");
            w.put("stage2Title", "Etapa 2: Bloco Principal (" + mainMeters + "m)");
            w.put("stage2Desc", stage2Desc);
            w.put("stage3Title", "Etapa 3: Soltura (" + cooldownMeters + "m)");
            w.put("stage3Desc", cooldownMeters + "m costas/crawl regenerativo.");
            w.put("systemDiagnosis", buildSafetyDiagnosis(safety, String.format("Fase %d • Semana %d • Bloco aquático calibrado", phase, weekNum)));
            return w;
        }

        // CYCLING
        if (modUpper.contains("RIDE") || modUpper.equals("CICLISMO")) {
            double refDist = eventDistanceKm != null && eventDistanceKm > 0 ? eventDistanceKm : 60.0;
            double startBikeLong = refDist <= 45.0 ? Math.max(22.0, refDist * 0.65)
                    : (refDist <= 100.0 ? Math.max(34.0, refDist * 0.45) : Math.max(48.0, refDist * 0.34));
            double peakBikeLong = refDist <= 45.0 ? Math.min(60.0, refDist * 1.15)
                    : (refDist <= 100.0 ? Math.min(95.0, refDist * 0.95) : Math.min(155.0, refDist * 0.86));
            double maxBikeCap = refDist <= 45.0 ? 62.0 : (refDist <= 100.0 ? 98.0 : 155.0);
            double currentBikeLong = startBikeLong + (peakBikeLong - startBikeLong) * buildProgress;
            double bikeWave = (blockStep == 0) ? 0.93 : (blockStep == 1 ? 1.00 : 1.06);

            double km;
            if (isTaper) {
                km = Math.round(Math.min(40.0, Math.max(18.0, refDist * (slotIndex == 0 ? 0.32 : 0.22))) * 10.0) / 10.0;
            } else if (isLastSlotOfWeek) {
                double longMult = isPenultimateTaper ? 0.58 : (isDeload ? 0.72 : bikeWave);
                km = Math.round(Math.min(maxBikeCap, Math.max(startBikeLong * 0.58, currentBikeLong * longMult)) * 10.0) / 10.0;
            } else if (isQualitySlot || isThresholdSlot) {
                km = Math.round(Math.min(68.0, Math.max(22.0, currentBikeLong * 0.54 * factor * (isPenultimateTaper ? 0.72 : 1.0))) * 10.0) / 10.0;
            } else if (isPreLongSlot) {
                km = Math.round(Math.min(62.0, Math.max(20.0, currentBikeLong * 0.48 * factor * (isPenultimateTaper ? 0.72 : 1.0))) * 10.0) / 10.0;
            } else {
                double easyBikeFrac = weekdayVariant == 2 ? 0.34 : 0.42;
                km = Math.round(Math.min(52.0, Math.max(16.0, currentBikeLong * easyBikeFrac * factor * (isPenultimateTaper ? 0.75 : 1.0))) * 10.0) / 10.0;
            }

            boolean allowHigh = isQualitySlot && !safety.restrictedHighIntensity;
            boolean isCycleModerateQuality = isQualitySlot && safety.restrictedHighIntensity;
            int interpolatedFtp = (int) Math.round(baseFtp + (targetFtp - baseFtp) * cycleProgress);

            int ftpPct;
            String title;
            String sessionType;
            String zone;
            int hr;
            int cadence;
            int tss;
            int borg;
            String mainDesc;

            if (isTaper) {
                ftpPct = 66;
                sessionType = "REGENERATIVO";
                zone = "ZONA 2";
                hr = z2Hr;
                cadence = 94;
                tss = 38;
                borg = 4;
                switch (slotIndex) {
                    case 0 -> {
                        title = "Ciclismo Ativação + 3×1 min Ritmo";
                        mainDesc = "Giro leve em Z2 com 3 acelerações de 1 min em ritmo de prova (2 min solto entre cada) para manter tônus neuromuscular.";
                    }
                    case 1 -> {
                        title = "Ciclismo Soltura Pré-Prova Z1-Z2";
                        mainDesc = "Giro contínuo bem solto em Z1-Z2 mantendo pernas leves sem acumular fadiga.";
                    }
                    case 2 -> {
                        title = "Ciclismo Giro Leve & Cadência Alta Z1";
                        mainDesc = "Rodagem leve em Z1 priorizando cadência alta (94–98 rpm) e soltura articular.";
                    }
                    default -> {
                        title = (slotIndex % 2 == 0) ? "Ciclismo Polimento Ultra Leve Z1" : "Ciclismo Giro Solto Pré-Largada";
                        mainDesc = "Giro regenerativo ultra leve em Z1 com foco em mobilidade e respiração tranquila.";
                    }
                }
            } else if (isLastSlotOfWeek) {
                ftpPct = isDeload ? 68 : 74;
                sessionType = "LONGO";
                zone = "ZONA 2";
                hr = z2Hr;
                cadence = 88;
                tss = isDeload ? 72 : 105;
                borg = isDeload ? 4 : 6;
                if (isPenultimateTaper) {
                    title = "Ciclismo Longão Polimento Z2";
                    mainDesc = String.format("%.1f km fluidos em Z2 mantendo cadência solta antes da semana de prova.", km);
                } else if (isDeload) {
                    title = deloadVariant == 0 ? "Ciclismo Longão Regenerativo (Deload)"
                            : (deloadVariant == 1 ? "Ciclismo Endurance Leve Z2 (Deload)" : "Ciclismo Fundo Confortável (Deload)");
                    mainDesc = String.format("Giro aeróbio leve de %.1f km em Z2 consolidando volume sem desgaste.", km);
                } else if (phase == 1) {
                    if (motif % 3 == 0) {
                        title = "Ciclismo Longão Endurance Base Z2";
                        mainDesc = String.format("%.1f km contínuos em Z2 sustentada com cadência redonda (85–90 rpm) e hidratação.", km);
                    } else if (motif % 3 == 1) {
                        title = "Ciclismo Fundo Cadência Constante Z2";
                        mainDesc = String.format("%.1f km em Z2 mantendo cadência constante (88–92 rpm) e pedalada uniforme.", km);
                    } else {
                        title = "Ciclismo Base Aeróbia Estrutural Z2";
                        mainDesc = String.format("Endurance contínuo de %.1f km em Z2 fortalecendo resistência aeróbia de base.", km);
                    }
                } else if (phase == 2) {
                    if (motif % 3 == 0) {
                        title = "Ciclismo Longão Construção Z2";
                        mainDesc = String.format("%.1f km contínuos de resistência aeróbia em Z2 com controle de cadência e nutrição.", km);
                    } else if (motif % 3 == 1) {
                        title = "Ciclismo Longão c/ Blocos Tempo Z3";
                        ftpPct = 78;
                        zone = "ZONA 2-3";
                        mainDesc = String.format("Endurance de %.1f km intercalando 3 blocos de 15 min firmes em Z3 no terço médio.", km);
                    } else {
                        title = "Ciclismo Endurance Sub-Limiar";
                        ftpPct = 79;
                        zone = "ZONA 2-3";
                        mainDesc = String.format("%.1f km em Z2 sustentada fechando com 25 min firmes em sub-limiar (Z3).", km);
                    }
                } else {
                    if (motif % 2 == 0) {
                        title = "Ciclismo Simulado Ritmo de Prova";
                        ftpPct = 80;
                        zone = "ZONA 2-3";
                        hr = z3Hr;
                        mainDesc = String.format("Simulado de %.1f km em posição aero com blocos sustentados no ritmo alvo e protocolo nutricional.", km);
                    } else {
                        title = "Ciclismo Longão Específico Z2-Z3";
                        ftpPct = 78;
                        zone = "ZONA 2-3";
                        mainDesc = String.format("Endurance específico de %.1f km em Z2-Z3 consolidando eficiência antes do polimento.", km);
                    }
                }
            } else if (isPreLongSlot) {
                if (isDeload) {
                    ftpPct = 65;
                    sessionType = "REGENERATIVO";
                    zone = "ZONA 2";
                    hr = z2Hr;
                    cadence = 94;
                    tss = 45;
                    borg = 4;
                    title = "Ciclismo Giro Leve & Mobilidade (Deload)";
                    mainDesc = "Giro regenerativo solto em Z2 preparando as pernas para o longo de domingo.";
                } else if (weekNum % 2 == 0) {
                    ftpPct = 78;
                    sessionType = "TEMPO_RUN";
                    zone = "ZONA 3";
                    hr = z3Hr;
                    cadence = 96;
                    tss = 68;
                    borg = 6;
                    title = "Ciclismo Cadência Alta & Tempo Z3";
                    mainDesc = "2×15 min em ritmo controlado Z3 (96 rpm) com 5 min em Z1 entre séries, ativando cadência sem esgotar.";
                } else {
                    ftpPct = 70;
                    sessionType = "REGENERATIVO";
                    zone = "ZONA 2";
                    hr = z2Hr;
                    cadence = 95;
                    tss = 56;
                    borg = 5;
                    title = "Ciclismo Sprints Curtos 6×15s + Z2";
                    mainDesc = "Rodagem aeróbia em Z2 intercalada com 6 sprints curtos de 15s (alta cadência, 3 min em Z1-Z2 entre cada) para ativação neuromuscular.";
                }
            } else if (allowHigh) {
                if (isDeload) {
                    ftpPct = 72;
                    sessionType = "REGENERATIVO";
                    zone = "ZONA 2";
                    hr = z2Hr;
                    cadence = 92;
                    tss = 48;
                    borg = 5;
                    if (deloadVariant == 0) {
                        title = "Ciclismo Soltura c/ 4×2 min Z3 (Deload)";
                        mainDesc = "Giro em Z2 com 4 estímulos breves de 2 min em Z3 (3 min solto entre séries) apenas para ativação sem acumular lactato.";
                    } else {
                        title = "Ciclismo Técnica & Cadência (Deload)";
                        mainDesc = "Exercícios de pedalada redonda e variação de cadência (85–100 rpm) em Z2 sem carga de desgaste.";
                    }
                } else {
                    sessionType = "INTERVALADO_Z5";
                    tss = 85;
                    borg = 8;
                    switch (motif) {
                        case 0 -> {
                            title = "Ciclismo Sweet Spot 3×12 min (88% FTP)";
                            ftpPct = 88;
                            zone = "ZONA 3-4";
                            hr = z4Hr;
                            cadence = 90;
                            mainDesc = "3×12 min em Sweet Spot (88% FTP) com 4 min de giro leve em Z1 entre blocos.";
                        }
                        case 1 -> {
                            title = "Ciclismo Limiar Contínuo 2×20 min";
                            ftpPct = 95;
                            zone = "ZONA 4";
                            hr = z4Hr;
                            cadence = 92;
                            mainDesc = "2×20 min no limiar funcional (95% FTP) com 5 min de giro regenerativo em Z1 entre blocos.";
                        }
                        case 2 -> {
                            title = "Ciclismo Over-Under 4×8 min Z4";
                            ftpPct = 96;
                            zone = "ZONA 4";
                            hr = z4Hr;
                            cadence = 92;
                            mainDesc = "4×8 min alternando 2 min Under (92% FTP) e 2 min Over (104% FTP), com 4 min solto em Z1 entre séries.";
                        }
                        case 3 -> {
                            title = "Ciclismo VO2máx 5×4 min (105% FTP)";
                            ftpPct = 105;
                            zone = "ZONA 5";
                            hr = z5Hr;
                            cadence = 98;
                            tss = 90;
                            borg = 9;
                            mainDesc = "5×4 min em VO2máx (105% FTP, cadência 95–105 rpm) com 4 min de giro leve em Z1 entre séries.";
                        }
                        case 4 -> {
                            title = "Ciclismo Pirâmide FTP 4'-8'-10'-8'-4'";
                            ftpPct = 95;
                            zone = "ZONA 4";
                            hr = z4Hr;
                            cadence = 92;
                            mainDesc = "Pirâmide em limiar (4'-8'-10'-8'-4' a ~95% FTP) com recuperação em Z1 equivalente à metade de cada bloco.";
                        }
                        default -> {
                            title = "Ciclismo Força em Subida 4×6 min Z4";
                            ftpPct = 93;
                            zone = "ZONA 4";
                            hr = z4Hr;
                            cadence = 75;
                            mainDesc = "4×6 min em subida sustentada (93% FTP, cadência controlada 70–78 rpm) com 4 min descendo/girando leve.";
                        }
                    }
                }
            } else if (isCycleModerateQuality) {
                ftpPct = isDeload ? 68 : 80;
                sessionType = isDeload ? "REGENERATIVO" : "TEMPO_RUN";
                zone = isDeload ? "ZONA 2" : "ZONA 3";
                hr = isDeload ? z2Hr : z3Hr;
                cadence = 90;
                tss = isDeload ? 45 : 72;
                borg = isDeload ? 4 : 6;
                if (isDeload) {
                    if (deloadVariant == 0) {
                        title = "Ciclismo Regenerativo Z2-Z3 (Deload)";
                        mainDesc = "Giro controlado alternando blocos confortáveis Z2-Z3 respeitando limite seguro PAR-Q+ em semana regenerativa.";
                    } else {
                        title = "Ciclismo Cadência Suave (Deload)";
                        mainDesc = "Giro contínuo leve em Z2 com cadência solta (90–94 rpm) respeitando limite seguro PAR-Q+.";
                    }
                } else {
                    switch (motif) {
                        case 0 -> {
                            title = "Ciclismo Tempo Sub-Limiar 3×12 min Z3";
                            mainDesc = "3×12 min contínuos em Z3 (~80% FTP) com 3 min de giro leve em Z1-Z2 entre séries (PAR-Q+).";
                        }
                        case 1 -> {
                            title = "Ciclismo Pirâmide Controlada 4'-6'-8'-6'-4' Z3";
                            mainDesc = "Pirâmide 4'-6'-8'-6'-4' em Z3 (~80% FTP) com 2 min soltos em Z1-Z2 entre blocos (PAR-Q+).";
                        }
                        case 2 -> {
                            title = "Ciclismo Blocos Constantes 4×8 min Z3";
                            mainDesc = "4×8 min em ritmo estável Z3 (~80% FTP) com 3 min de giro leve entre blocos (PAR-Q+).";
                        }
                        case 3 -> {
                            title = "Ciclismo Progressivo 35 min (Z2→Z3)";
                            mainDesc = "20 min em Z2 seguidos de 15 min firmes em Z3 (~80% FTP) com respiração controlada (PAR-Q+).";
                        }
                        case 4 -> {
                            title = "Ciclismo Cadência & Ritmo 2×16 min Z3";
                            mainDesc = "2×16 min em Z3 com cadência fluida (92–95 rpm) e 4 min de recuperação em Z1 (PAR-Q+).";
                        }
                        default -> {
                            title = "Ciclismo Torque Moderado 5×5 min Z3";
                            cadence = 76;
                            mainDesc = "5×5 min em cadência moderada (72–78 rpm) em Z3 (~80% FTP) com 3 min girando solto (PAR-Q+).";
                        }
                    }
                }
            } else if (isThresholdSlot) {
                ftpPct = 82;
                sessionType = "TEMPO_RUN";
                zone = "ZONA 3";
                hr = z3Hr;
                cadence = 90;
                tss = 74;
                borg = 7;
                switch (motif % 4) {
                    case 0 -> {
                        title = "Ciclismo Tempo Sustentado 30 min Z3";
                        mainDesc = "30 min contínuos em zona de tempo Z3 desenvolvendo resistência muscular específica.";
                    }
                    case 1 -> {
                        title = "Ciclismo Sweet Spot Curto 3×10 min";
                        ftpPct = 87;
                        zone = "ZONA 3-4";
                        mainDesc = "3×10 min em Sweet Spot (87% FTP) com 3 min de giro leve em Z1 entre séries.";
                    }
                    case 2 -> {
                        title = "Ciclismo Ritmo Contínuo 2×18 min Z3";
                        mainDesc = "2×18 min em ritmo constante Z3 com 4 min de giro leve entre blocos.";
                    }
                    default -> {
                        title = "Ciclismo Progressivo Aeróbio 40 min";
                        mainDesc = "40 min progressivos iniciando em Z2 e evoluindo até Z3 firme nos últimos 15 min.";
                    }
                }
            } else if (weekdayVariant == 0) {
                ftpPct = 68;
                sessionType = "REGENERATIVO";
                zone = "ZONA 2";
                hr = z2Hr;
                cadence = 92;
                tss = 52;
                borg = 5;
                if (weekNum % 2 == 0) {
                    title = "Ciclismo Base Aeróbia & Técnica Z2";
                    mainDesc = "Rodagem aeróbia estável em Z2 com exercícios de pedalada circular e cadência constante.";
                } else {
                    title = "Ciclismo Eficiência de Pedalada Z2";
                    mainDesc = "Giro contínuo em Z2 focando simetria bilateral, postura relaxada e economia mecânica.";
                }
            } else if (weekdayVariant == 1) {
                ftpPct = 75;
                sessionType = "TEMPO_RUN";
                zone = "ZONA 2";
                hr = z2Hr;
                cadence = 72;
                tss = 62;
                borg = 6;
                if (weekNum % 2 == 0) {
                    title = "Ciclismo Força & Torque Baixa Cadência";
                    mainDesc = "4×6 min em marcha pesada (70–75 rpm) em Z2-Z3 com 3 min de giro leve (95 rpm) entre séries.";
                } else {
                    title = "Ciclismo Subidas Controladas 4×5 min Z2-Z3";
                    mainDesc = "4×5 min em subida controlada (72–78 rpm, Z2-Z3) com 3 min descendo/girando leve entre blocos.";
                }
            } else {
                title = (weekNum % 2 == 0) ? "Ciclismo Giro Regenerativo Solto Z1-Z2" : "Ciclismo Recuperação Ativa Cadência Livre";
                ftpPct = 60;
                sessionType = "REGENERATIVO";
                zone = "ZONA 1";
                hr = Math.max(115, z2Hr - 12);
                cadence = 94;
                tss = 36;
                borg = 3;
                mainDesc = "Recuperação ativa leve em Z1 girando solto sem sobrecarga muscular ou articular.";
            }

            int watts = (int) Math.round(interpolatedFtp * (ftpPct / 100.0));
            double avgSpeed = goalAnalysis.targetSpeedKmh > 0
                    ? Math.round((goalAnalysis.targetSpeedKmh * (ftpPct >= 85 ? 0.96 : (ftpPct >= 75 ? 0.91 : 0.85))) * 10.0) / 10.0
                    : (ftpPct >= 85 ? 31.5 : (ftpPct >= 75 ? 29.8 : 27.5));
            int mins = Math.max(30, (int) Math.round((km / avgSpeed) * 60));
            double elev = modUpper.equals("MOUNTAINBIKERIDE") || modUpper.equals("GRAVELRIDE") ? Math.round(km * 16) : Math.round(km * 9);

            Map<String, Object> w = baseWorkoutMap(date, title, modality, sessionType,
                    km, mins, null, zone, hr, cadence, tss, borg);
            w.put("plannedAvgSpeedKmh", avgSpeed);
            w.put("plannedPowerWatts", watts);
            w.put("plannedFtpPercent", ftpPct);
            w.put("plannedElevationGainM", elev);
            w.put("stage1Title", "Etapa 1: Aquecimento Progressivo (15 min)");
            w.put("stage1Desc", "Giro leve 90-95 rpm em Z1/Z2 preparando articulações.");
            w.put("stage2Title", "Etapa 2: Bloco Principal");
            String mainDescLower = mainDesc.toLowerCase(java.util.Locale.ROOT);
            String titleLower = title.toLowerCase(java.util.Locale.ROOT);
            String wattNote;
            if (titleLower.contains("sprint") || mainDescLower.contains("sprint")) {
                wattNote = String.format(" (Base Z2 ~%dW / %d%% FTP; sprints livres acima disso)", watts, ftpPct);
            } else if (mainDescLower.contains("estímulos breves") || mainDescLower.contains("z3 firme")) {
                wattNote = String.format(" (Base ~%dW / %d%% FTP; elevações controladas nos blocos)", watts, ftpPct);
            } else {
                wattNote = String.format(" (%dW alvo • %d%% FTP)", watts, ftpPct);
            }
            w.put("stage2Desc", mainDesc + wattNote);
            w.put("stage3Title", "Etapa 3: Desaquecimento (10 min)");
            w.put("stage3Desc", "Giro solto Z1 + hidratação.");
            w.put("systemDiagnosis", buildSafetyDiagnosis(safety, String.format("Fase %d • Semana %d • Potência rumo a %dW", phase, weekNum, targetFtp)));
            return w;
        }

        // GYM / STRENGTH / HIIT
        if (modUpper.equals("WEIGHTTRAINING") || modUpper.equals("CARDIO") || modUpper.equals("HIIT")
                || modUpper.equals("YOGA") || modUpper.equals("PILATES") || modUpper.equals("CROSSFIT")) {
            int mins = isTaper ? 25 : (isDeload ? 35 : (isPreLongSlot ? 40 : (modUpper.equals("YOGA") || modUpper.equals("PILATES") ? 45 : 55)));
            String title;
            if (isTaper) {
                title = (slotIndex % 2 == 0) ? "Ativação Neuromuscular & Mobilidade Pré-Prova" : "Soltura Articular & Core Leve Pré-Prova";
            } else {
                title = switch (modUpper) {
                    case "HIIT" -> isPreLongSlot
                            ? "Cardio Regenerativo & Mobilidade Z2"
                            : (isDeload ? "Cardio Leve Regenerativo (Deload)"
                                : (motif % 2 == 1 ? "Cardio Fartlek Controlado Z2-Z3"
                                    : (safety.restrictedHighIntensity ? "Cardio Intervalado Moderado Z2-Z3" : "HIIT Metabólico Controlado")));
                    case "YOGA" -> isPreLongSlot
                            ? "Yoga Soltura Pré-Longão"
                            : (motif % 2 == 1 ? "Yoga Fluxo & Respiração" : "Yoga Mobilidade & Recuperação");
                    case "PILATES" -> isPreLongSlot
                            ? "Pilates Ativação de Core & Quadril"
                            : (motif % 2 == 1 ? "Pilates Postura & Coluna" : "Pilates Core & Estabilidade");
                    case "CROSSFIT" -> isPreLongSlot
                            ? "Mobilidade & Core Leve Pré-Longão"
                            : (motif % 2 == 1 ? "Condicionamento Aeróbio & Kettlebell" : "Condicionamento Funcional / Core");
                    case "CARDIO" -> isPreLongSlot
                            ? "Cardio Leve & Cadência Z1-Z2"
                            : (motif % 2 == 1 ? "Cardio Ritmado Z2-Z3" : "Cardio Base Aeróbia");
                    default -> isPreLongSlot
                            ? "Core, Mobilidade & Prevenção Articular"
                            : (isDeload ? "Força Regenerativa & Estabilidade (Deload)"
                                : switch (motif % 4) {
                                    case 0 -> "Força Preventiva & Membros Inferiores";
                                    case 1 -> "Estabilidade, Core & Membros Superiores";
                                    case 2 -> "Potência Unilateral & Tornozelo/Quadril";
                                    default -> "Força Excêntrica & Prevenção de Lesões";
                                });
                };
            }
            Map<String, Object> w = baseWorkoutMap(date, title, modality, (isPreLongSlot || isTaper || isDeload) ? "REGENERATIVO" : "CORE",
                    null, mins, null, (isPreLongSlot || isTaper || isDeload || safety.restrictedHighIntensity) ? "ZONA 2" : "ZONA 3",
                    z2Hr, null, (isPreLongSlot || isTaper || isDeload) ? 30 : 48, (isPreLongSlot || isTaper || isDeload) ? 4 : 6);
            applyStrengthStagesAndBlocks(w, modUpper, title, mins, isTaper, isDeload, isPreLongSlot);
            w.put("systemDiagnosis", buildSafetyDiagnosis(safety, String.format("Fase %d • Semana %d • Sessão de força/condicionamento", phase, weekNum)));
            return w;
        }

        // RUN / WALK / HIKE / TRAILRUN / TREADMILLRUN (Periodização em 4 Fases orientada a Zonas & Meta)
        double targetRaceKm = eventDistanceKm != null && eventDistanceKm > 0 ? eventDistanceKm : 10.0;

        int targetPaceSec = goalAnalysis.targetPaceSecPerKm > 0 ? goalAnalysis.targetPaceSecPerKm : 280;
        int currentPaceSec = goalAnalysis.currentPaceSecPerKm > 0 ? goalAnalysis.currentPaceSecPerKm : (targetPaceSec + 25);

        int z5PaceSec = targetPaceSec;
        int z4PaceSec = targetPaceSec + 15;
        int z3PaceSec = currentPaceSec + 18;
        int z2PaceSec = Math.max(currentPaceSec + 55, targetPaceSec + 75);

        if (modUpper.equals("WALK")) {
            z2PaceSec = Math.max(z2PaceSec, 500);
            z3PaceSec = z2PaceSec - 25;
            z4PaceSec = z3PaceSec;
            z5PaceSec = z3PaceSec;
        } else if (modUpper.equals("HIKE")) {
            z2PaceSec = Math.max(z2PaceSec, 560);
            z3PaceSec = z2PaceSec - 25;
            z4PaceSec = z3PaceSec;
            z5PaceSec = z3PaceSec;
        }

        double startLongKm = targetRaceKm <= 6.0
                ? Math.max(6.5, targetRaceKm * 1.45)
                : (targetRaceKm <= 12.0
                    ? Math.max(8.5, targetRaceKm * 0.88)
                    : (targetRaceKm <= 25.0 ? 10.5 : 12.0));
        double peakLongKm = targetRaceKm <= 6.0
                ? Math.max(8.5, targetRaceKm * 2.25)
                : (targetRaceKm <= 12.0
                    ? Math.max(12.0, targetRaceKm * 1.45)
                    : (targetRaceKm <= 25.0 ? Math.max(18.0, targetRaceKm * 0.96) : 32.0));
        double maxLongCap = targetRaceKm <= 6.0 ? 13.0 : (targetRaceKm <= 12.0 ? 18.0 : (targetRaceKm <= 25.0 ? 22.0 : 34.0));
        double currentTargetLongKm = startLongKm + (peakLongKm - startLongKm) * buildProgress;
        double marathonVolBoost = targetRaceKm > 25.0 ? (1.0 + 0.30 * buildProgress)
                : (targetRaceKm > 12.0 ? (1.0 + 0.18 * buildProgress) : 1.0);

        double km;
        int mins;
        int chosenPaceSec;
        String paceStr;
        String title;
        String sessionType;
        String hrZone;
        int hrBpm;
        int tss;
        int borg;
        String stage1Desc = safety.hasAsthma
                ? "15-20 min de trote progressivo em Z1 + protocolo respiratório + 4 educativas."
                : "10-15 min de trote leve em Z1/Z2 + educativos de corrida e mobilidade de tornozelo/quadril.";
        String stage2Desc;
        String stage3Desc = "5-10 min de trote bem leve em Z1 + soltura muscular.";

        if (isTaper) {
            if (slotIndex == 0) {
                title = "Ativação Rápida Pré-Prova (4×200m)";
                km = Math.round(Math.min(5.0, Math.max(3.5, targetRaceKm * 0.25)) * 10.0) / 10.0;
                chosenPaceSec = Math.max(150, z5PaceSec - 5);
                mins = Math.max(22, (int) Math.round((km * z2PaceSec) / 60.0));
                sessionType = "INTERVALADO_Z5";
                hrZone = safety.restrictedHighIntensity ? "ZONA 3" : "ZONA 4";
                hrBpm = safety.restrictedHighIntensity ? z3Hr : z4Hr;
                tss = 32;
                borg = 5;
                stage2Desc = String.format("15 min de trote leve (%s) + 4×200m soltos a %s (2 min caminhando entre tiros) apenas para ativar a musculatura.",
                        formatPaceFromSec(z2PaceSec), formatPaceFromSec(chosenPaceSec));
            } else {
                title = (slotIndex == 1)
                        ? "Soltura Leve & Mobilidade Pré-Prova"
                        : (slotIndex == 2
                            ? "Polimento Ultra Leve + Respiração Z1"
                            : (slotIndex % 2 == 0 ? "Caminhada Técnica & Soltura Z1" : "Trote Regenerativo de Chegada Z1"));
                km = (slotIndex == 1) ? 2.5 : 2.0;
                chosenPaceSec = z2PaceSec + 20;
                mins = (slotIndex == 1) ? 20 : 16;
                sessionType = "REGENERATIVO";
                hrZone = "ZONA 1";
                hrBpm = Math.max(115, z2Hr - 15);
                tss = 15;
                borg = 3;
                stage2Desc = "15 min de caminhada/trote bem leve + mobilidade de quadril e panturrilha para chegar com as pernas descansadas.";
            }
        } else if (isQualitySlot && !modUpper.equals("WALK") && !modUpper.equals("HIKE")) {
            if (safety.restrictedHighIntensity) {
                chosenPaceSec = z3PaceSec;
                sessionType = "TEMPO_RUN";
                hrZone = "ZONA 3";
                hrBpm = z3Hr;
                tss = isDeload ? 44 : 60;
                borg = isDeload ? 5 : 6;
                double warmupKm = 2.2 * marathonVolBoost;
                double mainMins;
                if (isPenultimateTaper) {
                    title = "Polimento Fartlek Leve 4×2 min Z3";
                    mainMins = 16.0;
                    stage2Desc = String.format("4×2 min controlados em Z3 (%s) com 2 min trote leve Z2 para polimento seguro (PAR-Q+).",
                            formatPaceFromSec(z3PaceSec));
                } else if (isDeload) {
                    if (deloadVariant == 0) {
                        title = "Fartlek Regenerativo Z2-Z3 (Deload)";
                        mainMins = 20.0;
                        stage2Desc = String.format("5×3 min em Z3 (%s) com 2 min trote leve em Z2 (%s), respeitando limite seguro PAR-Q+.",
                                formatPaceFromSec(z3PaceSec), formatPaceFromSec(z2PaceSec));
                    } else if (deloadVariant == 1) {
                        title = "Rodagem Técnica c/ 6×1 min Z3 (Deload)";
                        mainMins = 18.0;
                        stage2Desc = String.format("6×1 min suaves em Z3 (%s) com 2 min trote solto em Z2 para manutenção sem fadiga.",
                                formatPaceFromSec(z3PaceSec));
                    } else {
                        title = "Progressivo Leve 22 min Z2→Z3 (Deload)";
                        mainMins = 22.0;
                        stage2Desc = String.format("14 min em Z2 (%s) + 8 min em Z3 (%s) com controle respiratório.",
                                formatPaceFromSec(z2PaceSec), formatPaceFromSec(z3PaceSec));
                    }
                } else if (phase == 1) {
                    if (motif == 0) {
                        title = "Pirâmide Aeróbia Controlada Z3";
                        mainMins = 20.0;
                        stage2Desc = String.format("Pirâmide 2'-3'-4'-3'-2' em Z3 (%s) com recuperação de 90s em trote leve.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 1) {
                        title = "Fartlek Escada 4×4 min Z3";
                        mainMins = 22.0;
                        stage2Desc = String.format("4×4 min em Z3 (%s) com 2 min de trote leve em Z2 (%s).",
                                formatPaceFromSec(z3PaceSec), formatPaceFromSec(z2PaceSec));
                    } else if (motif == 2) {
                        title = "Blocos Ritmados 6×3 min Z3";
                        mainMins = 24.0;
                        stage2Desc = String.format("6×3 min contínuos em Z3 (%s) com 90s de recuperação ativa em Z2.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 3) {
                        title = "Progressivo Base 24 min (Z2→Z3)";
                        mainMins = 24.0;
                        stage2Desc = String.format("14 min soltos em Z2 (%s) + 10 min firmes em Z3 (%s).",
                                formatPaceFromSec(z2PaceSec), formatPaceFromSec(z3PaceSec));
                    } else if (motif == 4) {
                        title = "Alternado Aeróbio 5×4 min Z3";
                        mainMins = 25.0;
                        stage2Desc = String.format("5×4 min em Z3 (%s) intercalados por 90s de trote regenerativo Z2.",
                                formatPaceFromSec(z3PaceSec));
                    } else {
                        title = "Tempo Fracionado 3×6 min Z3";
                        mainMins = 24.0;
                        stage2Desc = String.format("3×6 min controlados em Z3 (%s) com 2 min trote leve entre blocos.",
                                formatPaceFromSec(z3PaceSec));
                    }
                } else if (phase == 2) {
                    if (motif == 0) {
                        title = "Blocos de Ritmo 4×6 min Z3";
                        mainMins = 28.0;
                        stage2Desc = String.format("4×6 min contínuos em Z3 (%s) com 2 min trote leve, evoluindo sem exceder Z3.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 1) {
                        title = "Tempo Fracionado 3×8 min Z3";
                        mainMins = 30.0;
                        stage2Desc = String.format("3×8 min constantes em Z3 (%s) com 2 min 30s de trote leve em Z2.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 2) {
                        title = "Fartlek Sub-Limiar 6×4 min Z3";
                        mainMins = 30.0;
                        stage2Desc = String.format("6×4 min em Z3 (%s) com 90s de recuperação ativa Z2 (%s).",
                                formatPaceFromSec(z3PaceSec), formatPaceFromSec(z2PaceSec));
                    } else if (motif == 3) {
                        title = "Pirâmide Longa 3'-5'-6'-5'-3' Z3";
                        mainMins = 28.0;
                        stage2Desc = String.format("Pirâmide progressiva 3'-5'-6'-5'-3' em Z3 (%s) com 90s trote Z2.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 4) {
                        title = "Sustentação Moderada 2×12 min Z3";
                        mainMins = 30.0;
                        stage2Desc = String.format("2×12 min contínuos em Z3 (%s) com 3 min trote leve entre blocos.",
                                formatPaceFromSec(z3PaceSec));
                    } else {
                        title = "Progressivo Controlado 32 min (Z2→Z3)";
                        mainMins = 32.0;
                        stage2Desc = String.format("16 min em Z2 (%s) + 16 min em Z3 (%s) mantendo respiração controlada.",
                                formatPaceFromSec(z2PaceSec), formatPaceFromSec(z3PaceSec));
                    }
                } else {
                    if (motif == 0) {
                        title = "Sustentação Contínua 2×14 min Z3";
                        mainMins = 34.0;
                        stage2Desc = String.format("2×14 min contínuos em Z3 (%s) focando cadência constante e controle respiratório.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 1) {
                        title = "Simulado Cadência 3×10 min Z3";
                        mainMins = 36.0;
                        stage2Desc = String.format("3×10 min no ritmo constante Z3 (%s) com 2 min trote leve entre blocos.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 2) {
                        title = "Blocos Específicos 5×6 min Z3";
                        mainMins = 35.0;
                        stage2Desc = String.format("5×6 min em Z3 (%s) com 90s trote leve simulando eficiência mecânica.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 3) {
                        title = "Tempo Contínuo 30 min Z3";
                        mainMins = 32.0;
                        stage2Desc = String.format("30 min contínuos em Z3 (%s) sustentando postura e economia de corrida.",
                                formatPaceFromSec(z3PaceSec));
                    } else if (motif == 4) {
                        title = "Progressivo Específico 36 min (Z2→Z3)";
                        mainMins = 36.0;
                        stage2Desc = String.format("18 min em Z2 (%s) + 18 min em Z3 (%s) sem ultrapassar o limite seguro.",
                                formatPaceFromSec(z2PaceSec), formatPaceFromSec(z3PaceSec));
                    } else {
                        title = "Fartlek Misto 3×8' + 4×2' Z3";
                        mainMins = 36.0;
                        stage2Desc = String.format("3×8 min em Z3 (%s) + 4×2 min ágeis com 90s trote leve em Z2.",
                                formatPaceFromSec(z3PaceSec));
                    }
                }
                double rawKm = ((mainMins * marathonVolBoost) * 60.0 / (z3PaceSec + 12)) + warmupKm;
                km = Math.round(Math.min(14.5, Math.max(4.5, rawKm)) * 10.0) / 10.0;
                mins = Math.max(30, (int) Math.round((km * (chosenPaceSec + 15)) / 60.0));
            } else {
                // High-performance 4-Phase VO2max Interval progression in Target Race Pace (Z5)
                chosenPaceSec = z5PaceSec;
                sessionType = "INTERVALADO_Z5";
                hrZone = "ZONA 5";
                hrBpm = z5Hr;
                tss = isDeload ? 48 : (phase == 1 ? 68 : (phase == 2 ? 78 : 84));
                borg = isDeload ? 6 : 8;
                double repScale = targetRaceKm >= 25.0 ? 1.25 : (targetRaceKm >= 15.0 ? 1.15 : 1.0);
                double volExtra = targetRaceKm >= 25.0 ? (1.2 + 1.5 * buildProgress) : (targetRaceKm >= 15.0 ? 1.0 : 0.0);

                if (isPenultimateTaper) {
                    int reps = (int) Math.round(4 * repScale);
                    title = String.format("Polimento %d×800m Ritmo Prova", reps);
                    km = Math.round(Math.min(10.0, 4.8 + volExtra) * 10.0) / 10.0;
                    stage2Desc = String.format("%d×800m entre %s e %s (intervalo: 2 min) mantendo pernas rápidas com menor desgaste.",
                            reps, formatPaceFromSec(Math.max(150, z5PaceSec - 5)), formatPaceFromSec(z5PaceSec));
                } else if (isDeload) {
                    if (deloadVariant == 0) {
                        int reps = (int) Math.round(6 * repScale);
                        title = String.format("Tiros %d×400m (Deload Z5)", reps);
                        km = Math.round(Math.min(10.0, 4.5 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×400m a %s (intervalo: 1 min 30s parado/caminhando) — semana regenerativa.",
                                reps, formatPaceFromSec(z5PaceSec));
                    } else if (deloadVariant == 1) {
                        int reps = (int) Math.round(4 * repScale);
                        title = String.format("Tiros %d×800m (Deload Z5)", reps);
                        km = Math.round(Math.min(10.5, 5.2 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×800m a %s (intervalo: 2 min de descanso) — semana regenerativa.",
                                reps, formatPaceFromSec(z5PaceSec));
                    } else {
                        int reps = (int) Math.round(5 * repScale);
                        title = String.format("Tiros Leves %d×500m (Deload)", reps);
                        km = Math.round(Math.min(10.0, 4.8 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×500m soltos a %s (intervalo: 90s caminhando) para recuperar ritmo sem desgaste.",
                                reps, formatPaceFromSec(z5PaceSec + 3));
                    }
                } else if (phase == 1) {
                    if (motif == 0) {
                        int reps = (int) Math.round(8 * repScale);
                        title = String.format("Tiros %d×400m (Velocidade Base)", reps);
                        km = Math.round(Math.min(12.5, 5.5 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×400m entre %s e %s (intervalo: 1 min 30s parado ou caminhando).",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 5)), formatPaceFromSec(z5PaceSec));
                    } else if (motif == 1) {
                        int reps = (int) Math.round(10 * repScale);
                        title = String.format("Tiros %d×400m (Adaptação VO2)", reps);
                        km = Math.round(Math.min(13.0, 6.2 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×400m entre %s e %s (intervalo: 1 min 15s caminhando).",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 5)), formatPaceFromSec(z5PaceSec));
                    } else if (motif == 2) {
                        int reps = (int) Math.round(6 * repScale);
                        title = String.format("Tiros %d×600m (Construção Ritmo)", reps);
                        km = Math.round(Math.min(13.0, 6.0 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×600m entre %s e %s (intervalo: 1 min 30s caminhando).",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 5)), formatPaceFromSec(z5PaceSec));
                    } else if (motif == 3) {
                        int reps = (int) Math.round(7 * repScale);
                        title = String.format("Tiros %d×500m (Eficiência)", reps);
                        km = Math.round(Math.min(13.0, 6.0 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×500m entre %s e %s (intervalo: 90s trote bem leve).",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 4)), formatPaceFromSec(z5PaceSec));
                    } else if (motif == 4) {
                        title = "Fartlek Pirâmide 1'-2'-3'-2'-1' VO2";
                        km = Math.round(Math.min(13.0, 6.4 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("Pirâmide 1'-2'-3'-2'-1' no ritmo de %s com pausas ativas equivalentes em Z2.",
                                formatPaceFromSec(z5PaceSec));
                    } else {
                        int reps = (int) Math.round(5 * repScale);
                        title = String.format("Tiros %d×700m (Cadência VO2)", reps);
                        km = Math.round(Math.min(13.0, 6.2 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×700m a %s com 90s-2min de recuperação caminhando.",
                                reps, formatPaceFromSec(z5PaceSec));
                    }
                } else if (phase == 2) {
                    if (motif == 0) {
                        int reps = (int) Math.round(6 * repScale);
                        title = String.format("Tiros %d×800m (Sobrecarga VO2)", reps);
                        km = Math.round(Math.min(14.5, 7.2 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×800m entre %s e %s (intervalo: 2 min de descanso).",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 2)), formatPaceFromSec(z5PaceSec));
                    } else if (motif == 1) {
                        int reps = (int) Math.round(5 * repScale);
                        title = String.format("Tiros %d×1000m (Ritmo Alvo)", reps);
                        km = Math.round(Math.min(15.0, 7.5 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×1000m entre %s e %s (intervalo: 2 min de descanso).",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 2)), formatPaceFromSec(z5PaceSec));
                    } else if (motif == 2) {
                        int reps = (int) Math.round(6 * repScale);
                        title = String.format("Tiros %d×1000m (Tolerância Lactato)", reps);
                        km = Math.round(Math.min(15.5, 8.5 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×1000m entre %s e %s (intervalo: 2 min de descanso).",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 2)), formatPaceFromSec(z5PaceSec));
                    } else if (motif == 3) {
                        int reps = (int) Math.round(4 * repScale);
                        title = String.format("Tiros %d×1200m (Sustentação VO2)", reps);
                        km = Math.round(Math.min(15.0, 8.0 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×1200m a %s com 2 min 15s de pausa em trote bem leve.",
                                reps, formatPaceFromSec(z5PaceSec));
                    } else if (motif == 4) {
                        title = "Pirâmide Pista 400-800-1200-800-400m";
                        km = Math.round(Math.min(14.5, 7.8 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("Pirâmide clássica em Z5 (%s) com pausas progressivas de 90s a 2m30s.",
                                formatPaceFromSec(z5PaceSec));
                    } else {
                        int reps = (int) Math.round(8 * repScale);
                        title = String.format("Tiros %d×600m (Velocidade Sustentada)", reps);
                        km = Math.round(Math.min(14.5, 7.6 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×600m a %s com apenas 75s de intervalo ativo.",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 3)));
                    }
                } else {
                    if (motif == 0) {
                        int reps = (int) Math.round(3 * repScale);
                        title = String.format("Tiros Longos %d×1600m (Pico)", reps);
                        km = Math.round(Math.min(16.0, 7.5 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×1600m entre %s e %s (intervalo: 2 min 30s de descanso) simulando fadiga final da prova.",
                                reps, formatPaceFromSec(Math.max(150, z5PaceSec - 2)), formatPaceFromSec(z5PaceSec));
                    } else if (motif == 1) {
                        title = "Misto 2×2000m + 2×500m (Simulação)";
                        km = Math.round(Math.min(15.0, 7.8 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("2×2000m a %s (2m30s descanso) + 2×500m a %s (1m30s descanso).",
                                formatPaceFromSec(z5PaceSec), formatPaceFromSec(Math.max(150, z5PaceSec - 10)));
                    } else if (motif == 2) {
                        title = "Simulação 3000m + 2×1000m";
                        km = Math.round(Math.min(15.0, 7.6 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("3000m contínuos a %s + 3 min descanso + 2×1000m a %s (intervalo: 2 min).",
                                formatPaceFromSec(z5PaceSec), formatPaceFromSec(Math.max(150, z5PaceSec - 5)));
                    } else if (motif == 3) {
                        int reps = (int) Math.round(4 * repScale);
                        title = String.format("Blocos %d×1200m Ritmo Alvo", reps);
                        km = Math.round(Math.min(15.5, 8.2 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("%d×1200m a %s com 90s de recuperação curta.",
                                reps, formatPaceFromSec(z5PaceSec));
                    } else if (motif == 4) {
                        title = "Simulado Misto 1600m + 4×400m";
                        km = Math.round(Math.min(14.5, 7.0 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("1600m firmes a %s (3 min pausa) + 4×400m fortes a %s (90s pausa).",
                                formatPaceFromSec(z5PaceSec), formatPaceFromSec(Math.max(150, z5PaceSec - 6)));
                    } else {
                        title = "Tiros Longos 2×2000m + 1000m";
                        km = Math.round(Math.min(15.5, 8.0 + volExtra) * 10.0) / 10.0;
                        stage2Desc = String.format("2×2000m a %s (2m30s descanso) + 1000m final forte a %s.",
                                formatPaceFromSec(z5PaceSec), formatPaceFromSec(Math.max(150, z5PaceSec - 5)));
                    }
                }
                mins = Math.max(35, (int) Math.round((km * z4PaceSec) / 60.0) + 12);
            }
        } else if (isThresholdSlot && !modUpper.equals("WALK") && !modUpper.equals("HIKE")) {
            if (isDeload) {
                chosenPaceSec = deloadVariant == 0 ? z2PaceSec : z3PaceSec;
                double workMins = deloadVariant == 0 ? 30.0 : (deloadVariant == 1 ? 20.0 : 24.0);
                km = Math.round(Math.min(12.0, (workMins * 60.0 / chosenPaceSec) * marathonVolBoost) * 10.0) / 10.0;
                mins = Math.max(28, (int) Math.round((km * chosenPaceSec) / 60.0) + 6);
                sessionType = "REGENERATIVO";
                hrZone = deloadVariant == 0 ? "ZONA 2" : "ZONA 3";
                hrBpm = deloadVariant == 0 ? z2Hr : z3Hr;
                tss = 40;
                borg = 4;
                if (deloadVariant == 0) {
                    title = "Rodagem Leve Regenerativa 30 min Z2";
                    stage2Desc = String.format("30 min contínuos bem leves em Z2 (%s) para recuperação estrutural.", formatPaceFromSec(z2PaceSec));
                } else if (deloadVariant == 1) {
                    title = "Tempo Moderado 20 min Z3 (Deload)";
                    stage2Desc = String.format("20 min contínuos controlados a %s (semana regenerativa).", formatPaceFromSec(z3PaceSec));
                } else {
                    title = "Soltura Progressiva 24 min Z2 (Deload)";
                    stage2Desc = String.format("24 min fluidos em Z2 (%s) focando cadência leve e postura.", formatPaceFromSec(z2PaceSec));
                }
            } else if (safety.restrictedHighIntensity) {
                chosenPaceSec = z3PaceSec;
                sessionType = "TEMPO_RUN";
                hrZone = "ZONA 3";
                hrBpm = z3Hr;
                tss = 56;
                borg = 6;
                double workMins;
                if (isPenultimateTaper) {
                    title = "Polimento Contínuo 15 min Z3";
                    workMins = 15.0;
                    stage2Desc = String.format("15 min contínuos em Z3 (%s) para polimento final com segurança PAR-Q+.", formatPaceFromSec(z3PaceSec));
                } else if (phase == 1) {
                    if (motif == 0) {
                        title = "Tempo Seguro 20 min Z3";
                        workMins = 20.0;
                        stage2Desc = String.format("20 min contínuos em Z3 (%s) com controle respiratório.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 1) {
                        title = "Limiar Seguro 2×10 min Z3";
                        workMins = 22.0;
                        stage2Desc = String.format("2×10 min em Z3 (%s) com 3 min de trote leve Z2.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 2) {
                        title = "Tempo Contínuo 24 min Z3";
                        workMins = 24.0;
                        stage2Desc = String.format("24 min contínuos em Z3 (%s) consolidando resistência aeróbia.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 3) {
                        title = "Tempo Fracionado 3×7 min Z3";
                        workMins = 23.0;
                        stage2Desc = String.format("3×7 min em Z3 (%s) com 2 min trote leve entre blocos.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 4) {
                        title = "Progressivo Seguro 22 min Z2→Z3";
                        workMins = 22.0;
                        stage2Desc = String.format("12 min Z2 (%s) + 10 min Z3 (%s) sustentando cadência uniforme.", formatPaceFromSec(z2PaceSec), formatPaceFromSec(z3PaceSec));
                    } else {
                        title = "Ritmo Controlado 4×5 min Z3";
                        workMins = 22.0;
                        stage2Desc = String.format("4×5 min em Z3 (%s) com 90s de recuperação ativa em Z2.", formatPaceFromSec(z3PaceSec));
                    }
                } else if (phase == 2) {
                    if (motif == 0) {
                        title = "Tempo Fracionado 3×9 min Z3";
                        workMins = 27.0;
                        stage2Desc = String.format("3×9 min em Z3 (%s) com 2 min trote leve entre blocos.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 1) {
                        title = "Progressivo Seguro 25 min (Z2→Z3)";
                        workMins = 25.0;
                        stage2Desc = String.format("15 min em Z2 (%s) + 10 min em Z3 (%s) mantendo respiração sob controle.", formatPaceFromSec(z2PaceSec), formatPaceFromSec(z3PaceSec));
                    } else if (motif == 2) {
                        title = "Tempo Seguro 2×14 min Z3";
                        workMins = 28.0;
                        stage2Desc = String.format("2×14 min em Z3 (%s) com 3 min trote leve Z2.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 3) {
                        title = "Contínuo Estável 28 min Z3";
                        workMins = 28.0;
                        stage2Desc = String.format("28 min constantes em Z3 (%s) focando economia de passada.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 4) {
                        title = "Cruise Tempo 5×5 min Z3";
                        workMins = 27.0;
                        stage2Desc = String.format("5×5 min em Z3 (%s) com 60s de trote leve Z2.", formatPaceFromSec(z3PaceSec));
                    } else {
                        title = "Blocos Longos 3×10 min Z3";
                        workMins = 30.0;
                        stage2Desc = String.format("3×10 min em Z3 (%s) com 2 min trote Z2 mantendo conforto articular.", formatPaceFromSec(z3PaceSec));
                    }
                } else {
                    if (motif == 0) {
                        title = "Tempo Sustentado 30 min Z3";
                        workMins = 30.0;
                        stage2Desc = String.format("30 min constantes em Z3 (%s) focando economia de passada.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 1) {
                        title = "Ritmo Controlado 4×6 min Z3";
                        workMins = 26.0;
                        stage2Desc = String.format("4×6 min em Z3 (%s) com 90s de recuperação ativa Z2.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 2) {
                        title = "Tempo Seguro 2×15 min Z3";
                        workMins = 30.0;
                        stage2Desc = String.format("2×15 min constantes em Z3 (%s) com 2 min trote leve Z2.", formatPaceFromSec(z3PaceSec));
                    } else if (motif == 3) {
                        title = "Progressivo Firme 32 min (Z2→Z3)";
                        workMins = 32.0;
                        stage2Desc = String.format("16 min em Z2 (%s) + 16 min em Z3 (%s) sem excesso de fadiga.", formatPaceFromSec(z2PaceSec), formatPaceFromSec(z3PaceSec));
                    } else if (motif == 4) {
                        title = "Ritmo Específico 3×10 min Z3";
                        workMins = 30.0;
                        stage2Desc = String.format("3×10 min constantes em Z3 (%s) com 2 min trote Z2.", formatPaceFromSec(z3PaceSec));
                    } else {
                        title = "Tempo Run 34 min Z3";
                        workMins = 34.0;
                        stage2Desc = String.format("34 min contínuos em Z3 (%s) simulando ritmo sustentável de prova.", formatPaceFromSec(z3PaceSec));
                    }
                }
                double rawKm = ((workMins * marathonVolBoost) * 60.0 / (z3PaceSec + 5)) + 2.2 * marathonVolBoost;
                km = Math.round(Math.min(14.5, Math.max(4.5, rawKm)) * 10.0) / 10.0;
                mins = Math.max(28, (int) Math.round((km * chosenPaceSec) / 60.0) + 10);
            } else {
                chosenPaceSec = z4PaceSec;
                sessionType = "TEMPO_RUN";
                hrZone = "ZONA 4";
                hrBpm = z4Hr;
                tss = phase == 1 ? 62 : (phase == 2 ? 70 : 72);
                borg = 7;
                double workMins;
                int paceForDist = z4PaceSec;

                if (isPenultimateTaper) {
                    title = "Polimento Limiar Curto 15 min";
                    workMins = 15.0;
                    stage2Desc = String.format("15 min contínuos controlados a %s para polimento final.", formatPaceFromSec(z4PaceSec - 5));
                } else if (phase == 1) {
                    if (motif == 0) {
                        title = "Limiar Contínuo 20 min Z4";
                        workMins = 20.0;
                        stage2Desc = String.format("20 min contínuos em Z4 (%s–%s).", formatPaceFromSec(z4PaceSec), formatPaceFromSec(z4PaceSec + 5));
                    } else if (motif == 1) {
                        title = "Limiar Fracionado 2×12 min Z4";
                        workMins = 24.0;
                        stage2Desc = String.format("2×12 min em Z4 (%s–%s) com 3 min de trote leve entre blocos.", formatPaceFromSec(z4PaceSec - 3), formatPaceFromSec(z4PaceSec + 3));
                    } else if (motif == 2) {
                        title = "Limiar Contínuo 25 min Z4";
                        workMins = 25.0;
                        stage2Desc = String.format("25 min contínuos em Z4 (%s–%s).", formatPaceFromSec(z4PaceSec - 3), formatPaceFromSec(z4PaceSec + 3));
                    } else if (motif == 3) {
                        title = "Cruise Intervals 4×6 min Z4";
                        workMins = 24.0;
                        stage2Desc = String.format("4×6 min em Z4 (%s) com 60s de trote bem leve.", formatPaceFromSec(z4PaceSec));
                    } else if (motif == 4) {
                        title = "Progressivo Base 24 min (Z3→Z4)";
                        workMins = 24.0;
                        paceForDist = z4PaceSec + 8;
                        stage2Desc = String.format("14 min em Z3 (%s) + 10 min em Z4 (%s).", formatPaceFromSec(z3PaceSec), formatPaceFromSec(z4PaceSec));
                    } else {
                        title = "Limiar 3×8 min Z4";
                        workMins = 24.0;
                        stage2Desc = String.format("3×8 min em Z4 (%s–%s) com 2 min trote leve.", formatPaceFromSec(z4PaceSec - 3), formatPaceFromSec(z4PaceSec + 3));
                    }
                } else if (phase == 2) {
                    if (motif == 0) {
                        title = "Limiar 3×10 min (Resistência Vel.)";
                        workMins = 30.0;
                        paceForDist = z4PaceSec - 5;
                        stage2Desc = String.format("3×10 min entre %s e %s (intervalo: 2 min 30s de trote leve).", formatPaceFromSec(z4PaceSec - 7), formatPaceFromSec(z4PaceSec - 3));
                    } else if (motif == 1) {
                        title = "Corrida Progressiva 25 min (Z3→Z4)";
                        workMins = 25.0;
                        stage2Desc = String.format("25 min progressivos: primeiros 15 min a %s + últimos 10 min fortes a %s.", formatPaceFromSec(z4PaceSec + 10), formatPaceFromSec(z5PaceSec + 5));
                    } else if (motif == 2) {
                        title = "Limiar Sustentado 2×15 min Z4";
                        workMins = 30.0;
                        paceForDist = z4PaceSec - 5;
                        stage2Desc = String.format("2×15 min entre %s e %s com 3 min de trote leve entre blocos.", formatPaceFromSec(z4PaceSec - 7), formatPaceFromSec(z4PaceSec - 3));
                    } else if (motif == 3) {
                        title = "Cruise Intervals 5×6 min Z4";
                        workMins = 30.0;
                        stage2Desc = String.format("5×6 min constantes em Z4 (%s) com apenas 60s de pausa.", formatPaceFromSec(z4PaceSec - 2));
                    } else if (motif == 4) {
                        title = "Limiar Contínuo 28 min Z4";
                        workMins = 28.0;
                        stage2Desc = String.format("28 min contínuos em Z4 (%s–%s) mantendo cadência firme.", formatPaceFromSec(z4PaceSec - 3), formatPaceFromSec(z4PaceSec + 2));
                    } else {
                        title = "Alternado Sub/Super Limiar 3×9 min";
                        workMins = 27.0;
                        stage2Desc = String.format("3×9 min oscilando entre Z3 (%s) e Z4 (%s).", formatPaceFromSec(z3PaceSec), formatPaceFromSec(z4PaceSec - 4));
                    }
                } else {
                    if (motif == 0) {
                        title = "Tempo Run Sustentado 30 min Z3-Z4";
                        workMins = 30.0;
                        paceForDist = z4PaceSec + 5;
                        stage2Desc = String.format("30 min contínuos constantes a %s.", formatPaceFromSec(z4PaceSec + 5));
                    } else if (motif == 1) {
                        title = "Limiar Forte Contínuo 20 min";
                        workMins = 20.0;
                        paceForDist = z4PaceSec - 6;
                        stage2Desc = String.format("20 min contínuos entre %s e %s.", formatPaceFromSec(z4PaceSec - 7), formatPaceFromSec(z4PaceSec - 5));
                    } else if (motif == 2) {
                        title = "Ritmo Prova 4×1000m (1' Rec)";
                        workMins = 18.0;
                        stage2Desc = String.format("4×1000m no ritmo exato de prova (%s) com apenas 1 min de pausa.", formatPaceFromSec(z5PaceSec));
                    } else if (motif == 3) {
                        title = "Tempo Run Específico 32 min Z4";
                        workMins = 32.0;
                        stage2Desc = String.format("32 min firmes em Z4 (%s) desenvolvendo tolerância em ritmo de prova.", formatPaceFromSec(z4PaceSec));
                    } else if (motif == 4) {
                        title = "Limiar Progressivo 2×14 min Z4";
                        workMins = 28.0;
                        stage2Desc = String.format("2×14 min a %s com 2 min 30s de trote leve Z2.", formatPaceFromSec(z4PaceSec - 3));
                    } else {
                        title = "Simulado Fracionado 3×2000m Z4";
                        workMins = 26.0;
                        stage2Desc = String.format("3×2000m a %s com 2 min trote leve entre blocos.", formatPaceFromSec(z4PaceSec - 4));
                    }
                }
                double rawKm = ((workMins * marathonVolBoost) * 60.0 / paceForDist) + 2.5 * marathonVolBoost;
                km = Math.round(Math.min(15.0, Math.max(4.8, rawKm)) * 10.0) / 10.0;
                mins = Math.max(28, (int) Math.round((km * chosenPaceSec) / 60.0) + 10);
            }
        } else if (isLastSlotOfWeek) {
            chosenPaceSec = z2PaceSec;
            sessionType = "LONGO";
            hrZone = "ZONA 2";
            hrBpm = z2Hr;
            borg = isDeload ? 4 : 6;
            double waveMult = (blockStep == 0) ? 0.94 : (blockStep == 1 ? 1.00 : 1.06);
            if (isPenultimateTaper) {
                km = Math.round(Math.max(5.0, Math.min(16.0, peakLongKm * 0.55)) * 10.0) / 10.0;
                title = "Longo Polimento Bem Leve Z2";
                stage2Desc = String.format("%.1f km bem leves e soltos em Z2 (%s) para eliminar fadiga antes da semana da prova.", km, formatPaceFromSec(z2PaceSec + 10));
                tss = 46;
            } else if (isDeload) {
                km = Math.round(Math.max(startLongKm * 0.72, Math.min(maxLongCap * 0.75, currentTargetLongKm * 0.74)) * 10.0) / 10.0;
                if (modUpper.equals("TRAILRUN")) {
                    title = "Longão Trail Regenerativo (Deload)";
                } else if (deloadVariant == 0) {
                    title = "Longo Aeróbio Leve (Deload)";
                } else if (deloadVariant == 1) {
                    title = "Longo Solto Regenerativo Z2 (Deload)";
                } else {
                    title = "Longo Confortável de Descanso (Deload)";
                }
                stage2Desc = String.format("%.1f km contínuos leves em Z2 (%s) para consolidar adaptações sem fadiga.", km, formatPaceFromSec(z2PaceSec));
                tss = 55;
            } else if (phase == 1) {
                km = Math.round(Math.min(maxLongCap, Math.max(startLongKm * 0.95, currentTargetLongKm * waveMult)) * 10.0) / 10.0;
                if (modUpper.equals("TRAILRUN")) {
                    title = "Longão Trail Base Z2";
                } else if (modUpper.equals("HIKE")) {
                    title = "Trilha Longa Base";
                } else if (motif % 3 == 0) {
                    title = "Longo Aeróbio Base Z2";
                } else if (motif % 3 == 1) {
                    title = "Longo Contínuo Cadência Z2";
                } else {
                    title = "Longo Base Estrutural Z2";
                }
                stage2Desc = String.format("%.1f km contínuos em Z2 (%s–%s) para fortalecer tendões e capilarização.",
                        km, formatPaceFromSec(z2PaceSec), formatPaceFromSec(z2PaceSec + 18));
                tss = 74;
            } else if (phase == 2) {
                km = Math.round(Math.min(maxLongCap, Math.max(startLongKm, currentTargetLongKm * waveMult)) * 10.0) / 10.0;
                if (modUpper.equals("TRAILRUN")) {
                    title = "Longão Trail Construção";
                } else if (motif % 3 == 0) {
                    title = "Longo Aeróbio Construção Z2";
                } else if (motif % 3 == 1) {
                    title = "Longo Progressivo Leve Z2";
                } else {
                    title = "Longo Volume Específico Z2";
                }
                stage2Desc = String.format("%.1f km contínuos em Z2 (%s–%s) construindo resistência aeróbia máxima.",
                        km, formatPaceFromSec(z2PaceSec - 5), formatPaceFromSec(z2PaceSec + 10));
                tss = 84;
            } else {
                double peakMult = blockStep == 0 ? 1.03 : (blockStep == 1 ? 0.95 : 0.88);
                km = Math.round(Math.min(maxLongCap, Math.max(startLongKm, currentTargetLongKm * peakMult)) * 10.0) / 10.0;
                if (blockStep == 0 && !safety.restrictedHighIntensity) {
                    title = "Longo Z2 c/ Fechamento em Limiar";
                    stage2Desc = String.format("%.1f km em Z2 (%s), acelerando os últimos 2 km em Limiar (%s).",
                            km, formatPaceFromSec(z2PaceSec), formatPaceFromSec(z4PaceSec));
                    tss = 82;
                } else if (blockStep == 0) {
                    title = "Longo Z2 c/ Fechamento Controlado Z3";
                    stage2Desc = String.format("%.1f km em Z2 (%s), fechando os últimos 2 km em Z3 (%s) com segurança.",
                            km, formatPaceFromSec(z2PaceSec), formatPaceFromSec(z3PaceSec));
                    tss = 78;
                } else if (motif % 2 == 0) {
                    title = "Longo Aeróbio Específico Z2";
                    stage2Desc = String.format("%.1f km constantes e soltos em Z2 (%s–%s).",
                            km, formatPaceFromSec(z2PaceSec - 5), formatPaceFromSec(z2PaceSec + 10));
                    tss = 72;
                } else {
                    title = "Longo Sustentado Pré-Polimento Z2";
                    stage2Desc = String.format("%.1f km fluidos em Z2 (%s–%s) consolidando economia de corrida.",
                            km, formatPaceFromSec(z2PaceSec), formatPaceFromSec(z2PaceSec + 12));
                    tss = 70;
                }
            }
            mins = Math.max(30, (int) Math.round((km * chosenPaceSec) / 60.0));
        } else if (isPreLongSlot) {
            boolean satTempo = !modUpper.equals("WALK") && !modUpper.equals("HIKE") && (weekNum % 2 == 1) && !isDeload;
            km = Math.round(Math.max(3.5, Math.min(13.5, currentTargetLongKm * 0.46 * factor)) * 10.0) / 10.0;
            if (satTempo) {
                chosenPaceSec = z3PaceSec;
                title = "Tempo Run Controlado Z3 (" + formatPaceFromSec(z3PaceSec) + ")";
                sessionType = "TEMPO_RUN";
                hrZone = "ZONA 3";
                hrBpm = z3Hr;
                tss = 58;
                borg = 6;
                stage2Desc = String.format("%.1f km em ritmo contínuo Z3 (%s), ativando cadência sem esgotar para o Longo.", km, formatPaceFromSec(z3PaceSec));
            } else {
                chosenPaceSec = z2PaceSec;
                sessionType = "REGENERATIVO";
                hrZone = "ZONA 2";
                hrBpm = z2Hr;
                tss = 46;
                borg = 5;
                if (modUpper.equals("WALK") || modUpper.equals("HIKE")) {
                    title = modUpper.equals("HIKE") ? "Trilha Leve & Cadência Z2" : "Caminhada Técnica & Cadência Z2";
                    stage2Desc = String.format("%.1f km em passo firme e cadência regular (%s) em Z2 preparando para o fundo.", km, formatPaceFromSec(z2PaceSec));
                } else if ((weekNum / 2) % 2 == 0) {
                    title = "Rodagem Solta + 6×100m Retas";
                    stage2Desc = String.format("%.1f km confortáveis em Z2 (%s) finalizando com 6 acelerações curtas de 100m.", km, formatPaceFromSec(z2PaceSec));
                } else {
                    title = "Rodagem Leve + Educativos Z2";
                    stage2Desc = String.format("%.1f km confortáveis em Z2 (%s) focando educativos de coordenação (skipping, anfersen e dribling).", km, formatPaceFromSec(z2PaceSec));
                }
            }
            mins = Math.max(25, (int) Math.round((km * chosenPaceSec) / 60.0));
        } else {
            chosenPaceSec = z2PaceSec;
            double easyFrac = weekdayVariant == 2 ? 0.56 : 0.72;
            km = Math.round(Math.max(3.5, Math.min(12.0, startLongKm * easyFrac * (0.85 + 0.35 * buildProgress) * factor)) * 10.0) / 10.0;
            mins = Math.max(22, (int) Math.round((km * chosenPaceSec) / 60.0));
            sessionType = "REGENERATIVO";
            hrZone = "ZONA 2";
            hrBpm = z2Hr;
            tss = 42;
            borg = 4;
            if (weekdayVariant == 1) {
                if (modUpper.equals("WALK") || modUpper.equals("HIKE")) {
                    title = modUpper.equals("HIKE") ? "Trilha Ritmada + Subidas Leves" : "Caminhada Ritmada + Passada";
                    stage2Desc = String.format("%.1f km em ritmo contínuo Z2 (%s) focando amplitude de passada e postura ativa.", km, formatPaceFromSec(z2PaceSec));
                } else if (weekNum % 2 == 0) {
                    title = "Fartlek Leve Z2 + 6×30s Acelerações";
                    stage2Desc = String.format("%.1f km em base Z2 (%s) intercalando 6 acelerações soltas de 30s (90s trote leve entre elas).", km, formatPaceFromSec(z2PaceSec));
                } else {
                    title = "Rodagem Técnica Z2 + 4×100m";
                    stage2Desc = String.format("%.1f km constantes em Z2 (%s) finalizando com 4×100m progressivos leves (pausa caminhando).", km, formatPaceFromSec(z2PaceSec));
                }
            } else if (weekdayVariant == 2) {
                if (modUpper.equals("WALK") || modUpper.equals("HIKE")) {
                    title = modUpper.equals("HIKE") ? "Trilha Curta Regenerativa" : "Caminhada Regenerativa Curta";
                    stage2Desc = String.format("Caminhada solta de %.1f km em Z1-Z2 (%s) para recuperação ativa.", km, formatPaceFromSec(z2PaceSec + 10));
                } else {
                    title = (weekNum % 2 == 0) ? "Rodagem Regenerativa Curta Z1-Z2" : "Soltura Aeróbia Leve Z1-Z2";
                    stage2Desc = String.format("Rodagem solta de %.1f km em ritmo bem leve (%s) para recuperação articular.", km, formatPaceFromSec(z2PaceSec + 10));
                }
            } else {
                if (modUpper.equals("WALK") || modUpper.equals("HIKE")) {
                    title = modUpper.equals("HIKE") ? "Trilha Aeróbia Contínua Z2" : "Caminhada Aeróbia Contínua";
                    stage2Desc = String.format("%.1f km contínuos em Z2 (%s) consolidando resistência aeróbia.", km, formatPaceFromSec(z2PaceSec));
                } else {
                    title = (weekNum % 2 == 0) ? "Rodagem Base Aeróbia Z2" : "Rodagem Contínua Cadência Z2";
                    stage2Desc = String.format("Rodagem constante de %.1f km em Z2 (%s) para construir lastro aeróbio.", km, formatPaceFromSec(z2PaceSec));
                }
            }
        }

        paceStr = formatPaceFromSec(chosenPaceSec);
        Map<String, Object> w = baseWorkoutMap(date, title, modality, sessionType,
                km, mins, paceStr, hrZone, hrBpm,
                modUpper.equals("WALK") ? 120 : (isPreLongSlot ? 182 : 180),
                tss, borg);

        w.put("plannedElevationGainM", (modUpper.equals("TRAILRUN") || modUpper.equals("HIKE")) ? Math.round(km * 35.0) : Math.round(km * 6.0));
        w.put("stage1Title", "Etapa 1: Aquecimento & Mobilidade");
        w.put("stage1Desc", stage1Desc);
        w.put("stage2Title", "Etapa 2: Bloco Principal");
        w.put("stage2Desc", stage2Desc);
        w.put("stage3Title", "Etapa 3: Desaquecimento & Soltura");
        w.put("stage3Desc", stage3Desc);
        w.put("systemDiagnosis", buildSafetyDiagnosis(safety,
                String.format("Fase %d • Semana %d • Meta: %s", phase, weekNum, formatPaceFromSec(targetPaceSec))));
        return w;
    }

    private Map<String, Object> buildMultisportBrickWorkout(
            LocalDate date, int weekNum, int phase, double cycleProgress, boolean isDeload, boolean isPenultimateTaper,
            int motif, double triBikeKm, double triRunKm, double factor, SafetyContext safety,
            int baseFtp, int targetFtp, int z2Hr, int z3Hr
    ) {
        double buildProgress = Math.min(1.0, Math.max(0.0, cycleProgress / 0.85));
        double bikeStart = Math.max(15.0, triBikeKm * 0.35);
        double bikePeak = Math.min(125.0, Math.max(20.0, triBikeKm * 0.72));
        double runStart = Math.max(3.0, triRunKm * 0.30);
        double runPeak = Math.min(18.0, Math.max(4.0, triRunKm * 0.55));

        double scaleMult = isPenultimateTaper ? 0.55 : (isDeload ? 0.72 : (0.92 + 0.14 * (motif % 2 == 0 ? 0.5 : 1.0)));
        double bikeKm = Math.round(Math.min(130.0, Math.max(15.0, (bikeStart + (bikePeak - bikeStart) * buildProgress) * scaleMult * Math.min(1.08, factor))) * 10.0) / 10.0;
        double runKm = Math.round(Math.min(18.0, Math.max(2.5, (runStart + (runPeak - runStart) * buildProgress) * scaleMult * Math.min(1.08, factor))) * 10.0) / 10.0;
        int bikeMins = Math.max(30, (int) Math.round((bikeKm / 30.0) * 60));
        int runMins = Math.max(14, (int) Math.round(runKm * 5.0));
        int totalMins = bikeMins + 3 + runMins;
        int interpolatedFtp = (int) Math.round(baseFtp + (targetFtp - baseFtp) * cycleProgress);

        String brickTitle;
        if (isPenultimateTaper) {
            brickTitle = "Brick Polimento Curto (Bike + T2 + Run)";
        } else if (isDeload) {
            brickTitle = (motif % 2 == 0) ? "Simulado Brick Regenerativo Z2 (Deload)" : "Brick Solto de Transição T2 (Deload)";
        } else if (phase == 1) {
            brickTitle = (motif % 2 == 0) ? "Simulado Brick Base Aeróbia (Bike + T2 + Run)" : "Brick Adaptação Cadência & Passada";
        } else if (phase == 2) {
            brickTitle = (motif % 2 == 0) ? "Simulado Brick Progressivo Z2-Z3" : "Brick Específico T2 + Ritmo de Prova";
        } else {
            brickTitle = (motif % 2 == 0) ? "Simulado Brick Pico Específico" : "Brick Simulação Estratégica Nutrição & T2";
        }

        List<Map<String, Object>> segments = List.of(
                Map.of("id", "seg-b-" + weekNum, "segmentType", "SPORT", "label", "Etapa 1: Ciclismo",
                        "modality", "Ride", "plannedDistance", String.valueOf(bikeKm),
                        "plannedDurationMinutes", String.valueOf(bikeMins), "plannedAvgSpeedKmh", "30.0",
                        "plannedPowerWatts", String.valueOf((int) Math.round(interpolatedFtp * 0.75)), "plannedCadence", "90"),
                Map.of("id", "seg-t-" + weekNum, "segmentType", "TRANSITION", "label", "Transição T2 (Bike → Run)",
                        "modality", "Transition", "plannedDurationMinutes", "3", "notes", "Troca rápida para tênis de corrida"),
                Map.of("id", "seg-r-" + weekNum, "segmentType", "SPORT", "label", "Etapa 2: Corrida Transição",
                        "modality", "Run", "plannedDistance", String.valueOf(runKm),
                        "plannedDurationMinutes", String.valueOf(runMins), "plannedPace", "04:50 /km", "plannedCadence", "180")
        );

        Map<String, Object> w = baseWorkoutMap(date, brickTitle, "Triathlon", "LONGO",
                Math.round((bikeKm + runKm) * 10.0) / 10.0, totalMins, null,
                (safety.restrictedHighIntensity || isDeload || isPenultimateTaper) ? "ZONA 2" : "ZONA 3",
                (safety.restrictedHighIntensity || isDeload || isPenultimateTaper) ? z2Hr : z3Hr,
                null, isDeload ? 68 : 95, isDeload ? 5 : 7);
        try {
            w.put("multisportSegmentsJson", objectMapper.writeValueAsString(segments));
        } catch (Exception ignored) {}
        w.put("stage1Title", "Ciclismo Base/Tempo (" + bikeKm + " km)");
        w.put("stage1Desc", "Manter cadência alta (90–95 rpm) nos últimos 10 min preparando pernas para T2.");
        w.put("stage2Title", "Transição T2 + Corrida (" + runKm + " km)");
        w.put("stage2Desc", "Sair controlado nos primeiros 2 km ajustando passada e respiração pós-bike.");
        w.put("stage3Title", "Hidratação & Soltura");
        w.put("stage3Desc", "Reposição eletrolítica e carboidratos pós-simulado.");
        w.put("systemDiagnosis", buildSafetyDiagnosis(safety, String.format("Fase %d • Semana %d • Brick multiesporte", phase, weekNum)));
        return w;
    }

    private Map<String, Object> buildRaceDayWorkout(
            String eventName, LocalDate targetDate, String modality, String distanceLabel,
            Double eventDistanceKm, GoalAnalysis goalAnalysis, int z3Hr, int z4Hr, SafetyContext safety
    ) {
        double distKm = eventDistanceKm != null && eventDistanceKm > 0 ? eventDistanceKm : 10.0;
        int mins = goalAnalysis.targetTotalSeconds > 0
                ? Math.max(10, (int) Math.round(goalAnalysis.targetTotalSeconds / 60.0))
                : 90;
        String pace = goalAnalysis.targetPaceSecPerKm > 0 ? formatPaceFromSec(goalAnalysis.targetPaceSecPerKm) : null;
        String modUpper = modality != null ? modality.toUpperCase() : "RUN";
        Integer raceCadence = 182;
        if (modUpper.contains("RIDE") || modUpper.equals("CICLISMO")) {
            raceCadence = 90;
        } else if (modUpper.contains("SWIM") || modUpper.equals("NATACAO") || modUpper.equals("TRIATHLON") || modUpper.equals("MULTISPORT")) {
            raceCadence = null;
        }

        Map<String, Object> w = baseWorkoutMap(
                targetDate,
                "PROVA ALVO: " + eventName,
                modality,
                "LONGO",
                distKm,
                mins,
                pace,
                safety.restrictedHighIntensity ? "ZONA 3" : "ZONA 4",
                safety.restrictedHighIntensity ? z3Hr : z4Hr,
                raceCadence,
                120,
                9
        );
        if (goalAnalysis.targetWatts > 0) w.put("plannedPowerWatts", goalAnalysis.targetWatts);
        if (goalAnalysis.targetSpeedKmh > 0) w.put("plannedAvgSpeedKmh", goalAnalysis.targetSpeedKmh);
        w.put("stage1Title", "Pré-Prova & Aquecimento");
        w.put("stage1Desc", "Check-list de equipamentos, hidratação e aquecimento progressivo 15 min antes da largada.");
        w.put("stage2Title", "Execução Estratégica: " + (distanceLabel.isBlank() ? formatDistLabel(distKm) : distanceLabel));
        w.put("stage2Desc", pace != null
                ? "Executar ritmo alvo de " + pace + " buscando fechar em " + formatDurationSec(goalAnalysis.targetTotalSeconds > 0 ? goalAnalysis.targetTotalSeconds : mins * 60) + " com negativo no terço final."
                : "Controlar saída nos primeiros 20% da prova e manter pacing progressivo.");
        w.put("stage3Title", "Pós-Prova & Recuperação");
        w.put("stage3Desc", "Reposição de carboidratos, proteínas e hidratação imediata.");
        w.put("systemDiagnosis", "Dia da Prova Principal: " + eventName + (goalAnalysis.summaryLine.isBlank() ? "" : " • " + goalAnalysis.summaryLine));
        return w;
    }

    // ==================== GOAL & PACE MATH HELPERS ====================

    private GoalAnalysis analyzeGoal(
            String modality, Double distanceKm, String goalMetricType, String goalTargetValue,
            String currentBaselineValue, AthleteBiometrics bio, AthleteAnamnesis anamnesis
    ) {
        GoalAnalysis ga = new GoalAnalysis();
        double dist = (distanceKm != null && distanceKm > 0) ? distanceKm : 5.0;
        String modUpper = modality.toUpperCase();
        boolean isCycling = modUpper.contains("RIDE") || modUpper.equals("CICLISMO");

        if (isCycling) {
            int curW = parseWatts(currentBaselineValue);
            if (curW <= 0 && bio != null && bio.getFtpCycling() != null) curW = bio.getFtpCycling();
            int tgtW = parseWatts(goalTargetValue);
            double tgtSpd = parseSpeed(goalTargetValue);
            if (tgtSpd <= 0 && "TIME".equalsIgnoreCase(goalMetricType)) {
                int tgtSec = parseDurationToSeconds(goalTargetValue);
                if (tgtSec > 0) tgtSpd = Math.round((dist / (tgtSec / 3600.0)) * 10.0) / 10.0;
            }
            ga.currentWatts = curW;
            ga.targetWatts = tgtW > 0 ? tgtW : curW;
            ga.targetSpeedKmh = tgtSpd;

            if (tgtW > 0 && curW > 0) {
                ga.summaryLine = String.format("Meta de Potência: evoluir de %dW para %dW (+%dW).", curW, tgtW, tgtW - curW);
            } else if (tgtSpd > 0) {
                ga.summaryLine = String.format("Meta de Velocidade Média: %.1f km/h em %.1f km.", tgtSpd, dist);
            } else if (!goalTargetValue.isBlank()) {
                ga.summaryLine = "Objetivo principal: " + goalTargetValue + ".";
            }
            return ga;
        }

        // Running / Walking / Swimming time & pace resolution
        int targetSecTotal = 0;
        int targetPaceSec = 0;

        if ("PACE".equalsIgnoreCase(goalMetricType)) {
            targetPaceSec = parsePaceToSec(goalTargetValue, 0);
            if (targetPaceSec > 0) {
                targetSecTotal = (int) Math.round(targetPaceSec * dist);
            }
        } else if ("TIME".equalsIgnoreCase(goalMetricType) && !goalTargetValue.isBlank()) {
            targetSecTotal = parseDurationToSeconds(goalTargetValue);
            if (targetSecTotal > 0) {
                targetPaceSec = (int) Math.round(targetSecTotal / dist);
            }
        }

        int currentSecTotal = 0;
        int currentPaceSec = 0;
        if (!currentBaselineValue.isBlank()) {
            if (currentBaselineValue.contains("/")) {
                currentPaceSec = parsePaceToSec(currentBaselineValue, 0);
                if (currentPaceSec > 0) currentSecTotal = (int) Math.round(currentPaceSec * dist);
            } else {
                currentSecTotal = parseDurationToSeconds(currentBaselineValue);
                if (currentSecTotal > 0) currentPaceSec = (int) Math.round(currentSecTotal / dist);
                // If user typed something like "4:24" with 5km, check if it looks like a pace vs total time
                if (dist >= 3.0 && currentSecTotal > 0 && currentSecTotal < 360 && !currentBaselineValue.toLowerCase().contains("min")) {
                    currentPaceSec = currentSecTotal;
                    currentSecTotal = (int) Math.round(currentPaceSec * dist);
                }
            }
        }

        if (currentPaceSec <= 0 && bio != null && bio.getLactateThresholdPace() != null) {
            currentPaceSec = parsePaceToSec(bio.getLactateThresholdPace(), 270) + 15;
            currentSecTotal = (int) Math.round(currentPaceSec * dist);
        }

        ga.targetTotalSeconds = targetSecTotal;
        ga.targetPaceSecPerKm = targetPaceSec;
        ga.currentTotalSeconds = currentSecTotal;
        ga.currentPaceSecPerKm = currentPaceSec;

        if (targetPaceSec > 0 && currentPaceSec > 0) {
            int gap = currentPaceSec - targetPaceSec;
            double pct = (gap / (double) currentPaceSec) * 100.0;
            ga.summaryLine = String.format(
                    "Objetivo: %s em %s (%s) partindo da marca atual de %s (%s) — ajuste de %ds/km (%.1f%%).",
                    formatDistLabel(dist),
                    formatDurationSec(targetSecTotal),
                    formatPaceFromSec(targetPaceSec),
                    formatDurationSec(currentSecTotal),
                    formatPaceFromSec(currentPaceSec),
                    gap,
                    pct
            );
            if (pct > 15.0) {
                ga.feasibilityNote = "Meta ambiciosa (>15% de ganho): o plano prioriza adaptação gradual para evitar lesão por sobrecarga.";
            }
        } else if (targetPaceSec > 0) {
            ga.summaryLine = String.format(
                    "Objetivo: %s em %s (ritmo alvo de %s).",
                    formatDistLabel(dist), formatDurationSec(targetSecTotal), formatPaceFromSec(targetPaceSec)
            );
        } else if (!goalTargetValue.isBlank()) {
            ga.summaryLine = "Objetivo principal informado: " + goalTargetValue + ".";
        }

        return ga;
    }

    private Double resolveEventDistanceKm(Object explicitDistObj, String distanceLabel, String modality) {
        Double explicit = toDouble(explicitDistObj);
        if (explicit != null && explicit > 0) return explicit;

        if (distanceLabel != null && !distanceLabel.isBlank()) {
            String low = distanceLabel.toLowerCase().replace(",", ".").trim();
            Matcher m = Pattern.compile("(\\d+(?:\\.\\d+)?)").matcher(low);
            if (m.find()) {
                double val = Double.parseDouble(m.group(1));
                if (low.contains("m") && !low.contains("km") && !low.contains("maratona")) {
                    return val / 1000.0;
                }
                return val;
            }
        }

        if (modality != null) {
            String up = modality.toUpperCase();
            if (up.equals("TRIATHLON")) return 113.0;
            if (up.contains("SWIM")) return 1.5;
            if (up.contains("RIDE")) return 60.0;
        }
        return 10.0;
    }

    private int parseDurationToSeconds(String input) {
        if (input == null || input.isBlank()) return 0;
        String s = input.trim().toLowerCase();
        // e.g. "20 min" or "22m"
        Matcher minOnly = Pattern.compile("^(\\d+(?:\\.\\d+)?)\\s*(?:min|m|minutos?)$").matcher(s);
        if (minOnly.matches()) {
            return (int) Math.round(Double.parseDouble(minOnly.group(1)) * 60);
        }
        // e.g. "1h30" or "1h 30m"
        Matcher hm = Pattern.compile("^(\\d+)\\s*h(?:\\s*(\\d+))?").matcher(s);
        if (hm.find() && s.contains("h")) {
            int h = Integer.parseInt(hm.group(1));
            int m = hm.group(2) != null ? Integer.parseInt(hm.group(2)) : 0;
            return h * 3600 + m * 60;
        }
        // hh:mm:ss or mm:ss
        String digits = s.replaceAll("[^0-9:]", "");
        String[] parts = digits.split(":");
        try {
            if (parts.length == 3) {
                return Integer.parseInt(parts[0]) * 3600 + Integer.parseInt(parts[1]) * 60 + Integer.parseInt(parts[2]);
            }
            if (parts.length == 2) {
                return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
            }
            if (parts.length == 1 && !parts[0].isEmpty()) {
                return Integer.parseInt(parts[0]) * 60;
            }
        } catch (Exception ignored) {}
        return 0;
    }

    private int parsePaceToSec(String input, int fallback) {
        if (input == null || input.isBlank()) return fallback;
        String clean = input.replaceAll("/km|/100m|min", "").trim();
        String[] parts = clean.replaceAll("[^0-9:]", "").split(":");
        try {
            if (parts.length == 2) {
                return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
            }
        } catch (Exception ignored) {}
        return fallback;
    }

    private int parseWatts(String input) {
        if (input == null || input.isBlank()) return 0;
        Matcher m = Pattern.compile("(\\d+)").matcher(input);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    private double parseSpeed(String input) {
        if (input == null || input.isBlank() || !input.toLowerCase().contains("km/h")) return 0.0;
        Matcher m = Pattern.compile("(\\d+(?:\\.\\d+)?)").matcher(input.replace(",", "."));
        return m.find() ? Double.parseDouble(m.group(1)) : 0.0;
    }

    private String formatPaceFromSec(int totalSec) {
        int sec = Math.max(120, totalSec);
        return String.format("%02d:%02d /km", sec / 60, sec % 60);
    }

    private String formatPace100m(int totalSec) {
        int sec = Math.max(60, totalSec);
        return String.format("%02d:%02d /100m", sec / 60, sec % 60);
    }

    private String formatDurationSec(int totalSec) {
        if (totalSec >= 3600) {
            int h = totalSec / 3600;
            int m = (totalSec % 3600) / 60;
            int s = totalSec % 60;
            return String.format("%d:%02d:%02d", h, m, s);
        }
        return String.format("%02d:%02d", totalSec / 60, totalSec % 60);
    }

    private String formatDistLabel(double km) {
        if (km < 1.0) return Math.round(km * 1000) + "m";
        if (km == Math.floor(km)) return ((int) km) + " km";
        return String.format(Locale.US, "%.1f km", km);
    }

    private Map<String, Object> baseWorkoutMap(
            LocalDate date, String title, String modality, String sessionType,
            Double distKm, Integer mins, String pace, String hrZone, Integer hrBpm,
            Integer cadence, Integer tss, Integer borg
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("date", date.toString());
        m.put("dayOfWeek", PT_DAYS[date.getDayOfWeek().getValue() - 1]);
        m.put("title", title);
        m.put("modality", modality);
        m.put("sessionType", sessionType);
        m.put("plannedDistanceKm", distKm);
        m.put("plannedDurationMinutes", mins);
        m.put("plannedPace", pace);
        m.put("plannedHeartRateZone", hrZone);
        m.put("plannedHeartRateBpm", hrBpm);
        m.put("plannedCadence", cadence);
        m.put("plannedTss", tss);
        m.put("plannedBorgScale", borg);
        return m;
    }

    private void applyStrengthStagesAndBlocks(
            Map<String, Object> w, String modUpper, String title, int mins,
            boolean isTaper, boolean isDeload, boolean isPreLongSlot
    ) {
        String lower = title != null ? title.toLowerCase() : "";
        boolean isYogaOrPilates = modUpper.equals("YOGA") || modUpper.equals("PILATES");
        boolean isCardioOrHiit = modUpper.equals("CARDIO") || modUpper.equals("HIIT");
        boolean isCrossfit = modUpper.equals("CROSSFIT");
        boolean isUpperCore = lower.contains("superiores");
        boolean isUnilateral = lower.contains("unilateral");
        boolean isEccentric = lower.contains("excêntrica");

        w.put("stage1Title", "Etapa 1: Aquecimento & Ativação (10 min)");
        w.put("stage3Title", "Etapa 3: Soltura & Respiração (5 min)");

        List<Map<String, String>> blocks;
        if (isTaper) {
            w.put("stage1Desc", "Mobilidade dinâmica leve de tornozelos, quadris e coluna torácica.");
            w.put("stage2Title", "Etapa 2: Bloco Principal (" + Math.max(10, mins - 15) + " min)");
            w.put("stage2Desc", "Séries submáximas de ativação neuromuscular e estabilidade de core sem gerar fadiga muscular.");
            w.put("stage3Desc", "Respiração diafragmática e alongamento suave pré-prova.");
            blocks = List.of(
                    Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Mobilidade Tornozelo & Quadril Dinâmica", "sets", "2", "reps", "45s", "loadKg", "0", "restSeconds", "30"),
                    Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Ponte Glúteo Unilateral + Prancha Leve", "sets", "2", "reps", "30s", "loadKg", "0", "restSeconds", "45")
            );
        } else if (isYogaOrPilates) {
            w.put("stage1Desc", "Respiração nasal consciente + mobilidade articular suave.");
            w.put("stage2Title", "Etapa 2: " + (modUpper.equals("YOGA") ? "Fluxo Postural & Mobilidade" : "Controle de Core & Estabilidade"));
            w.put("stage2Desc", lower.contains("fluxo")
                    ? "Sequência fluida conectando respiração, abertura de quadril e mobilidade de coluna."
                    : (lower.contains("postura")
                        ? "Sequência controlada de alinhamento postural, estabilidade lombar e fortalecimento profundo do core."
                        : "Sequência restaurativa focando flexibilidade posterior, quadril e recuperação articular."));
            w.put("stage3Desc", "Relaxamento guiado de 5 min reduzindo frequência cardíaca.");
            blocks = modUpper.equals("YOGA")
                    ? List.of(
                        Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Saudação ao Sol + Abertura de Quadril (Pigeon)", "sets", "3", "reps", "60s", "loadKg", "0", "restSeconds", "20"),
                        Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Mobilidade Torácica + Alongamento Cadeia Posterior", "sets", "3", "reps", "45s", "loadKg", "0", "restSeconds", "20")
                    )
                    : List.of(
                        Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Hundred + Dead Bug Controlado (Core)", "sets", "3", "reps", "12", "loadKg", "0", "restSeconds", "30"),
                        Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Swan Dive + Ponte com Extensão de Quadril", "sets", "3", "reps", "10", "loadKg", "0", "restSeconds", "30")
                    );
        } else if (isCardioOrHiit) {
            w.put("stage1Desc", "10 min cardio progressivo leve em Z1-Z2 + mobilidade articular.");
            w.put("stage2Title", "Etapa 2: Bloco Principal (" + Math.max(15, mins - 15) + " min)");
            if (lower.contains("hiit")) {
                w.put("stage2Desc", "8 blocos de 45s em alta intensidade metabólica (Z4) com 45s de recuperação ativa em Z1.");
                blocks = List.of(
                        Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Air Bike / Remo / Corrida Estacionária (45s forte / 45s leve)", "sets", "8", "reps", "45s", "loadKg", "0", "restSeconds", "45"),
                        Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Thruster com Halteres Leves + Mountain Climber", "sets", "4", "reps", "30s", "loadKg", "8", "restSeconds", "45")
                );
            } else if (lower.contains("fartlek")) {
                w.put("stage2Desc", "Cardio contínuo alternando 3 min em Z3 e 2 min soltos em Z2 com cadência fluida.");
                blocks = List.of(
                        Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Alternado Z2/Z3 no Ergômetro ou Pista (3' Z3 / 2' Z2)", "sets", "5", "reps", "5 min", "loadKg", "0", "restSeconds", "0"),
                        Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Prancha Isométrica Final", "sets", "3", "reps", "40s", "loadKg", "0", "restSeconds", "30")
                );
            } else {
                w.put("stage2Desc", "Cardio contínuo aeróbio em Z2 sustentada com controle respiratório e postura.");
                blocks = List.of(
                        Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Cardio Contínuo Z2 (Elíptico / Remo / Bike Erg)", "sets", "1", "reps", Math.max(20, mins - 20) + " min", "loadKg", "0", "restSeconds", "0"),
                        Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Mobilidade de Quadril & Core", "sets", "3", "reps", "45s", "loadKg", "0", "restSeconds", "30")
                );
            }
            w.put("stage3Desc", "5 min desaceleração em Z1 + alongamento leve.");
        } else if (isCrossfit) {
            w.put("stage1Desc", "Mobilidade de ombro/quadril + 2 rounds leves de ativação.");
            w.put("stage2Title", "Etapa 2: Condicionamento (" + Math.max(18, mins - 15) + " min)");
            w.put("stage2Desc", lower.contains("kettlebell")
                    ? "EMOM/Circuito aeróbio combinando Kettlebell Swing, Box Step-Up e Remada mantendo técnica constante."
                    : "Circuito funcional moderado focando resistência de core, tração e estabilidade sem falha muscular.");
            w.put("stage3Desc", "Soltura lombar, flexores de quadril e hidratação.");
            blocks = List.of(
                    Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Kettlebell Swing + Goblet Squat Controlado", "sets", "4", "reps", "12", "loadKg", "16", "restSeconds", "60"),
                    Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Remada Unilateral + Farmer Carry (Core)", "sets", "3", "reps", "10", "loadKg", "20", "restSeconds", "60"),
                    Map.of("id", "b3", "blockName", "Bloco 3", "exerciseName", "Prancha Lateral + Hollow Hold", "sets", "3", "reps", "35s", "loadKg", "0", "restSeconds", "45")
            );
        } else if (isPreLongSlot || isDeload || lower.contains("mobilidade")) {
            w.put("stage1Desc", "Liberação miofascial leve + aquecimento articular de quadril e tornozelo.");
            w.put("stage2Title", "Etapa 2: Bloco Core & Mobilidade (" + Math.max(15, mins - 15) + " min)");
            w.put("stage2Desc", "Trabalho regenerativo de estabilidade de core, glúteo médio e mobilidade sem desgaste para o treino principal.");
            w.put("stage3Desc", "Alongamento suave e respiração diafragmática.");
            blocks = List.of(
                    Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Ostra com Miniband + Ponte Unilateral Leve", "sets", "3", "reps", "12", "loadKg", "0", "restSeconds", "45"),
                    Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Prancha Frontal + Pallof Press Core", "sets", "3", "reps", "40s", "loadKg", "10", "restSeconds", "45")
            );
        } else if (isUpperCore) {
            w.put("stage1Desc", "Mobilidade escapular e rotação torácica (3×10) antes da carga.");
            w.put("stage2Title", "Etapa 2: Força Superiores & Core (" + Math.max(20, mins - 15) + " min)");
            w.put("stage2Desc", "Séries de postura, empurrar/puxar para membros superiores e estabilidade anti-rotacional de core.");
            w.put("stage3Desc", "Alongamento peitoral, dorsais e descompressão lombar.");
            blocks = List.of(
                    Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Remada Curvada / Baixa com Controle Escapular", "sets", "4", "reps", "10", "loadKg", "32", "restSeconds", "75"),
                    Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Supino com Halteres / Desenvolvimento Alternado", "sets", "3", "reps", "10", "loadKg", "16", "restSeconds", "75"),
                    Map.of("id", "b3", "blockName", "Bloco 3", "exerciseName", "Prancha com Toque no Ombro + Ab Wheel/Pallof", "sets", "3", "reps", "12", "loadKg", "0", "restSeconds", "45")
            );
        } else if (isUnilateral) {
            w.put("stage1Desc", "Ativação de glúteo médio e equilíbrio monopodal (8 min).");
            w.put("stage2Title", "Etapa 2: Potência Unilateral & Tornozelo/Quadril");
            w.put("stage2Desc", "Séries unilaterais para corrigir assimetrias, estabilizar pelve e melhorar rigidez elástica do tornozelo.");
            w.put("stage3Desc", "Alongamento de flexores de quadril e panturrilha.");
            blocks = List.of(
                    Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Step-Up Explosivo Controlado no Banco", "sets", "4", "reps", "8/lado", "loadKg", "16", "restSeconds", "75"),
                    Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Stiff Unilateral com Halter + Glúteo Médio", "sets", "3", "reps", "10/lado", "loadKg", "14", "restSeconds", "60"),
                    Map.of("id", "b3", "blockName", "Bloco 3", "exerciseName", "Saltos Contidos + Sóleo Unilateral", "sets", "3", "reps", "12", "loadKg", "10", "restSeconds", "45")
            );
        } else if (isEccentric) {
            w.put("stage1Desc", "Aquecimento progressivo com foco em extensão e flexão controlada de joelho.");
            w.put("stage2Title", "Etapa 2: Força Excêntrica & Prevenção");
            w.put("stage2Desc", "Ênfase em fase excêntrica lenta (3–4s na descida) para blindagem de tendão patelar, Aquiles e isquiotibiais.");
            w.put("stage3Desc", "Soltura leve de cadeia posterior.");
            blocks = List.of(
                    Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Agachamento Búlgaro (Fase Excêntrica 3s)", "sets", "4", "reps", "8/lado", "loadKg", "20", "restSeconds", "75"),
                    Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Panturrilha Excêntrica no Degrau + RDL", "sets", "3", "reps", "12", "loadKg", "24", "restSeconds", "60"),
                    Map.of("id", "b3", "blockName", "Bloco 3", "exerciseName", "Nordic Curl Assistido / Ponte Isquios", "sets", "3", "reps", "8", "loadKg", "0", "restSeconds", "60")
            );
        } else {
            w.put("stage1Desc", "Ativação de core, quadril e padrão de agachamento (8 min).");
            w.put("stage2Title", "Etapa 2: Força Preventiva & Membros Inferiores");
            w.put("stage2Desc", "Fortalecimento estrutural de quadríceps, posteriores, glúteos e panturrilha para suporte articular.");
            w.put("stage3Desc", "Soltura muscular leve + hidratação.");
            blocks = List.of(
                    Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Agachamento Goblet / Búlgaro", "sets", "4", "reps", "10", "loadKg", "24", "restSeconds", "75"),
                    Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Elevação Pélvica + Panturrilha Excêntrica", "sets", "3", "reps", "12", "loadKg", "30", "restSeconds", "60"),
                    Map.of("id", "b3", "blockName", "Bloco 3", "exerciseName", "Prancha & Anti-Rotação Core", "sets", "3", "reps", "40s", "loadKg", "0", "restSeconds", "45")
            );
        }

        try {
            w.put("strengthBlocksJson", objectMapper.writeValueAsString(blocks));
        } catch (Exception e) {
            w.put("strengthBlocksJson", "[]");
        }
    }

    private String buildDefaultStrengthJson(String modUpper) {
        try {
            List<Map<String, String>> blocks = modUpper.equals("YOGA") || modUpper.equals("PILATES")
                    ? List.of(
                        Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Mobilidade Torácica & Quadril", "sets", "3", "reps", "60s", "loadKg", "0", "restSeconds", "30"),
                        Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Prancha Isométrica + Ponte Glúteo", "sets", "4", "reps", "45s", "loadKg", "0", "restSeconds", "45")
                    )
                    : List.of(
                        Map.of("id", "b1", "blockName", "Bloco 1", "exerciseName", "Agachamento Goblet / Búlgaro", "sets", "4", "reps", "10", "loadKg", "24", "restSeconds", "75"),
                        Map.of("id", "b2", "blockName", "Bloco 2", "exerciseName", "Elevação Pélvica + Panturrilha Excêntrica", "sets", "3", "reps", "12", "loadKg", "30", "restSeconds", "60"),
                        Map.of("id", "b3", "blockName", "Bloco 3", "exerciseName", "Prancha & Anti-Rotação Core", "sets", "3", "reps", "40s", "loadKg", "0", "restSeconds", "45")
                    );
            return objectMapper.writeValueAsString(blocks);
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<DayOfWeek> selectTrainingDays(int freq, LocalDate targetDate) {
        if (freq == 3) {
            return (targetDate != null && targetDate.getDayOfWeek() == DayOfWeek.SATURDAY)
                    ? List.of(DayOfWeek.TUESDAY, DayOfWeek.THURSDAY, DayOfWeek.SATURDAY)
                    : List.of(DayOfWeek.TUESDAY, DayOfWeek.THURSDAY, DayOfWeek.SUNDAY);
        }
        return selectTrainingDays(freq);
    }

    private List<DayOfWeek> selectTrainingDays(int freq) {
        return switch (freq) {
            case 1 -> List.of(DayOfWeek.SATURDAY);
            case 2 -> List.of(DayOfWeek.WEDNESDAY, DayOfWeek.SATURDAY);
            case 3 -> List.of(DayOfWeek.TUESDAY, DayOfWeek.THURSDAY, DayOfWeek.SUNDAY);
            case 4 -> List.of(DayOfWeek.TUESDAY, DayOfWeek.THURSDAY, DayOfWeek.SATURDAY, DayOfWeek.SUNDAY);
            case 5 -> List.of(DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.SATURDAY, DayOfWeek.SUNDAY);
            case 6 -> List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.SATURDAY, DayOfWeek.SUNDAY);
            default -> List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY, DayOfWeek.SATURDAY, DayOfWeek.SUNDAY);
        };
    }

    private String resolveColor(String modality) {
        if (modality == null) return "LIME";
        return switch (modality.toUpperCase()) {
            case "CORRIDA", "RUN", "TREADMILLRUN", "TRAILRUN", "WALK", "HIKE" -> "CORAL";
            case "CICLISMO", "RIDE", "VIRTUALRIDE", "MOUNTAINBIKERIDE", "GRAVELRIDE", "EBIKERIDE" -> "LIME";
            case "NATACAO", "POOLSWIM", "OPENWATERSWIM" -> "CYAN";
            case "MUSCULACAO", "WEIGHTTRAINING", "CARDIO", "HIIT", "YOGA", "PILATES", "CROSSFIT", "MOBILIDADE" -> "AMBER";
            default -> "LIME";
        };
    }

    private SafetyContext evaluateSafetyContext(AthleteAnamnesis anamnesis) {
        SafetyContext ctx = new SafetyContext();
        if (anamnesis == null) return ctx;

        boolean hasSymptoms = Boolean.TRUE.equals(anamnesis.getHasExertionSymptoms());
        boolean hasFamily = Boolean.TRUE.equals(anamnesis.getHasFamilyCardiacHistory());
        boolean hasCardiac = Boolean.TRUE.equals(anamnesis.getHasCardiacOrChronicCondition());
        boolean hasClearance = Boolean.TRUE.equals(anamnesis.getHasMedicalClearance());

        if (hasSymptoms || hasFamily || (hasCardiac && !hasClearance)) {
            ctx.restrictedHighIntensity = true;
            ctx.alerts.add("PAR-Q+ com alerta: intensidade limitada a Z1-Z3 até liberação médica formal");
        }
        if (Boolean.TRUE.equals(anamnesis.getUsesBetaBlockers())) {
            ctx.usesBetaBlockers = true;
            ctx.alerts.add("Betabloqueador ativo: priorizar RPE, Pace e Watts sobre FC");
        }
        if (Boolean.TRUE.equals(anamnesis.getHadRecentInjury12m()) || Boolean.TRUE.equals(anamnesis.getHasCurrentDiscomfort())) {
            ctx.hasInjuryOrDiscomfort = true;
            ctx.alerts.add("Histórico de lesão/desconforto: volume inicial reduzido em 15%");
        }
        String cond = ((anamnesis.getCardiacConditionsList() != null ? anamnesis.getCardiacConditionsList() : "") + " " +
                (anamnesis.getAllergiesAndEnvironment() != null ? anamnesis.getAllergiesAndEnvironment() : "")).toLowerCase();
        if (cond.contains("asma") || cond.contains("bronco")) {
            ctx.hasAsthma = true;
            ctx.alerts.add("Protocolo AIE/Asma: aquecimento progressivo estendido");
        }
        return ctx;
    }

    private String buildSafetyDiagnosis(SafetyContext safety, String baseNote) {
        if (safety.alerts.isEmpty()) return baseNote;
        return baseNote + " • " + String.join("; ", safety.alerts);
    }

    private Double toDouble(Object v) {
        if (v == null) return null;
        if (v instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(String.valueOf(v)); } catch (Exception e) { return null; }
    }

    private Integer toInt(Object v) {
        if (v == null) return null;
        if (v instanceof Number n) return n.intValue();
        try { return (int) Math.round(Double.parseDouble(String.valueOf(v))); } catch (Exception e) { return null; }
    }

    private String toStr(Object v) {
        return v == null ? null : String.valueOf(v);
    }

    private DosingPlan computeOptimalWeeklyDose(
            int maxAvailableDays,
            String modality,
            AthleteAnamnesis anamnesis,
            SafetyContext safety,
            GoalAnalysis goalAnalysis
    ) {
        String modUpper = modality != null ? modality.toUpperCase() : "RUN";
        String exp = anamnesis != null && anamnesis.getExperienceLevel() != null
                ? anamnesis.getExperienceLevel().toLowerCase()
                : "intermediário";

        boolean isStrength = modUpper.equals("WEIGHTTRAINING") || modUpper.equals("HIIT")
                || modUpper.equals("CROSSFIT") || modUpper.equals("CARDIO")
                || modUpper.equals("YOGA") || modUpper.equals("PILATES");
        boolean isMulti = modUpper.equals("TRIATHLON") || modUpper.equals("MULTISPORT");
        boolean isHighImpactRun = modUpper.equals("RUN") || modUpper.equals("TRAILRUN") || modUpper.equals("TREADMILLRUN");

        int optimalCap;
        if (isMulti) {
            optimalCap = exp.contains("iniciante") ? 4 : (exp.contains("pro") || exp.contains("avançado") ? 6 : 5);
        } else if (isStrength) {
            optimalCap = exp.contains("iniciante") ? 3 : 4;
        } else if (isHighImpactRun) {
            optimalCap = exp.contains("iniciante") ? 3 : (exp.contains("pro") || exp.contains("avançado") ? 5 : 4);
        } else {
            // Cycling / Swimming / Walk / Hike
            optimalCap = exp.contains("iniciante") ? 4 : (exp.contains("pro") || exp.contains("avançado") ? 6 : 5);
        }

        // Factor in recovery capacity from Anamnesis (injuries, high stress, poor sleep)
        List<String> doseReasons = new ArrayList<>();
        if (safety.hasInjuryOrDiscomfort) {
            optimalCap = Math.max(2, optimalCap - 1);
            doseReasons.add("redução preventiva por lesão/desconforto");
        }
        if (anamnesis != null) {
            String stress = anamnesis.getDailyStressLevel() != null ? anamnesis.getDailyStressLevel().toLowerCase() : "";
            double sleep = anamnesis.getAvgSleepHours() != null ? anamnesis.getAvgSleepHours() : 7.5;
            if (stress.contains("alto") || sleep < 6.5) {
                optimalCap = Math.max(2, optimalCap - 1);
                doseReasons.add("ajuste por sono/estresse");
            }
        }

        int recommended = Math.min(maxAvailableDays, optimalCap);
        recommended = Math.max(1, recommended);
        int restDays = 7 - recommended;

        String rationale;
        if (recommended < maxAvailableDays) {
            rationale = String.format(
                    "Dosagem inteligente: mesmo com disponibilidade de %d dias/sem, a IA prescreveu %d sessões/sem e %d dias de descanso obrigatório (%s + semanas regenerativas a cada 4 semanas) para supercompensação e prevenção de overtraining.",
                    maxAvailableDays,
                    recommended,
                    restDays,
                    doseReasons.isEmpty() ? "equilíbrio estímulo/recuperação para " + modality : String.join(", ", doseReasons)
            );
        } else {
            rationale = String.format(
                    "Dosagem semanal: %d sessões/sem dentro da sua disponibilidade, preservando %d dias de descanso e semana regenerativa a cada 4 semanas.",
                    recommended, restDays
            );
        }

        return new DosingPlan(recommended, rationale);
    }

    private static class DosingPlan {
        final int recommendedDaysPerWeek;
        final String rationale;

        DosingPlan(int recommendedDaysPerWeek, String rationale) {
            this.recommendedDaysPerWeek = recommendedDaysPerWeek;
            this.rationale = rationale;
        }
    }

    private static class SafetyContext {
        boolean restrictedHighIntensity = false;
        boolean usesBetaBlockers = false;
        boolean hasInjuryOrDiscomfort = false;
        boolean hasAsthma = false;
        List<String> alerts = new ArrayList<>();
    }

    private static class GoalAnalysis {
        int targetTotalSeconds = 0;
        int targetPaceSecPerKm = 0;
        int currentTotalSeconds = 0;
        int currentPaceSecPerKm = 0;
        int currentWatts = 0;
        int targetWatts = 0;
        double targetSpeedKmh = 0.0;
        String summaryLine = "";
        String feasibilityNote = null;
    }

    private static class HistoricalAdaptation {
        int completedCount = 0;
        int partialCount = 0;
        int explicitMissedCount = 0;
        int overduePlannedCount = 0;
        int futurePlannedCount = 0;
        int totalPastEvaluated = 0;
        int adherencePct = 100;
        int distanceCompletionPct = 100;
        int durationCompletionPct = 100;
        int tssCompletionPct = 100;
        int daysSinceLastCompleted = 0;
        int recentMissedStreak = 0;
        int recentPreventionFlags = 0;
        LocalDate lastCompletedDate = null;
        double maxActualLongKm = 0.0;
        Double avgFeedbackRating = null;
        Double avgRpeDelta = null;
        List<String> detectedSignals = new ArrayList<>();

        String adaptationMode = "MANUTENCAO_CALIBRADA";
        String adaptationLabel = "Recalibração Alinhada ao Ciclo";
        double initialVolumeFactor = 1.0;
        double steadyVolumeFactor = 1.0;
        int paceAdjustmentSec = 0;
        int safeIntensityDays = 0;
        String diagnosisSummary = "";

        Map<String, Object> toSummaryMap() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("completedCount", completedCount);
            m.put("partialCount", partialCount);
            m.put("explicitMissedCount", explicitMissedCount);
            m.put("overduePlannedCount", overduePlannedCount);
            m.put("futurePlannedCount", futurePlannedCount);
            m.put("totalPastEvaluated", totalPastEvaluated);
            m.put("adherencePct", adherencePct);
            m.put("distanceCompletionPct", distanceCompletionPct);
            m.put("durationCompletionPct", durationCompletionPct);
            m.put("tssCompletionPct", tssCompletionPct);
            m.put("daysSinceLastCompleted", daysSinceLastCompleted);
            m.put("recentMissedStreak", recentMissedStreak);
            m.put("lastCompletedDate", lastCompletedDate != null ? lastCompletedDate.toString() : null);
            m.put("maxActualLongKm", Math.round(maxActualLongKm * 10.0) / 10.0);
            m.put("avgFeedbackRating", avgFeedbackRating);
            m.put("avgRpeDelta", avgRpeDelta);
            m.put("detectedSignals", detectedSignals);
            m.put("adaptationMode", adaptationMode);
            m.put("adaptationLabel", adaptationLabel);
            m.put("initialVolumePct", (int) Math.round(initialVolumeFactor * 100));
            m.put("paceAdjustmentSec", paceAdjustmentSec);
            m.put("safeIntensityDays", safeIntensityDays);
            m.put("adaptationDiagnosis", diagnosisSummary);
            return m;
        }
    }
}
