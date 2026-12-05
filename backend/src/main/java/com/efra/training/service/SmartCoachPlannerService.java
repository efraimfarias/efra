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

        Map<String, Object> planResult = null;
        String aiProviderUsed = "Treinador Inteligente EFRA IA (Motor Periodizado)";

        if (!apiKey.isBlank()) {
            try {
                planResult = callGeminiPlanner(apiKey, athlete, biometrics, anamnesis, safety, goalAnalysis, dosingPlan,
                        eventName, targetDate, weeklyFreq, modality, targetDistanceLabel, eventDistanceKm,
                        goalMetricType, goalTargetValue, currentBaselineValue, coachPromptNotes, today, weeksRemaining);
                if (planResult != null) {
                    aiProviderUsed = "Google Gemini 2.5 Flash (Treinador IA)";
                    planResult = ensureFullHorizonToTargetDate(
                            planResult, biometrics, anamnesis, safety, goalAnalysis, dosingPlan,
                            eventName, targetDate, modality, targetDistanceLabel, eventDistanceKm, today, weeksRemaining
                    );
                }
            } catch (Exception ex) {
                log.warn("Gemini API indisponível ou falhou ({}). Acionando Motor Treinador Inteligente EFRA.", ex.getMessage());
            }
        }

        if (planResult == null) {
            planResult = generateLocalPeriodizedPlan(athlete, biometrics, anamnesis, safety, goalAnalysis, dosingPlan,
                    eventName, targetDate, weeklyFreq, modality, targetDistanceLabel, eventDistanceKm,
                    goalMetricType, goalTargetValue, currentBaselineValue, coachPromptNotes, today, weeksRemaining);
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

        List<Map<String, Object>> newWorkouts = generatePeriodizedWorkoutsRange(
                biometrics, anamnesis, safety, goalAnalysis, dosingPlan,
                goal.getTitle(), targetDate, goal.getModality(),
                goal.getTargetDistanceLabel() != null ? goal.getTargetDistanceLabel() : "",
                goal.getEventDistanceKm(),
                macroStart, effectiveFrom, totalMacroWeeks, initialSessionCounter,
                adaptation, occupiedExecutedDates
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
            int weeksRemaining
    ) throws Exception {
        LocalDate horizonEnd = weeksRemaining <= 14 ? targetDate : today.plusWeeks(14);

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
            int weeksRemaining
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
                    targetDistanceLabel, eventDistanceKm, today, resumeFrom, weeksRemaining, combined.size()
            );
            combined.addAll(tail);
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
            int initialSessionCounter
    ) {
        return generatePeriodizedWorkoutsRange(
                bio, anamnesis, safety, goalAnalysis, dosingPlan,
                eventName, targetDate, modality, targetDistanceLabel, eventDistanceKm,
                planStartDate, cursorStartDate, totalWeeks, initialSessionCounter,
                null, Set.of()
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
            Set<LocalDate> occupiedExecutedDates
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

            double progressionFactor = isTaperWeek
                    ? 0.65
                    : (isDeloadWeek ? 0.75 : (1.0 + cycleProgress * 0.35));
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
                }

                workouts.add(w);
                sessionCounter++;
            }
            cursor = cursor.plusDays(1);
        }

        return workouts;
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
            int weeksRemaining
    ) {
        List<Map<String, Object>> workouts = generatePeriodizedWorkoutsRange(
                bio, anamnesis, safety, goalAnalysis, dosingPlan,
                eventName, targetDate, modality, targetDistanceLabel, eventDistanceKm,
                today, today, weeksRemaining, 0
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
        summary.append("Estrutura em 4 Fases (Construção e Adaptação → Sobrecarga Específica → Pico e Simulação → Polimento Final). ");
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
            int paceSec100 = goalAnalysis.targetPaceSecPerKm > 0
                    ? (int) Math.round(goalAnalysis.targetPaceSecPerKm)
                    : parsePaceToSec(baseCss, 105);
            if (paceSec100 > 180) paceSec100 = 105;
            int mins = Math.max(25, (int) Math.round((meters / 100.0) * (paceSec100 / 60.0) * 1.15));

            boolean allowSwimHigh = isQualitySlot && !safety.restrictedHighIntensity;
            boolean isSwimModerateQuality = isQualitySlot && safety.restrictedHighIntensity;

            String title;
            String zone;
            int hr;
            String sessionType;
            int paceOffset;
            String stage2Desc;

            if (isTaper) {
                title = switch (slotIndex) {
                    case 0 -> "Natação Ativação + 4×50m Ritmo";
                    case 1 -> "Natação Solta Pré-Prova Z1-Z2";
                    case 2 -> "Natação Técnica & Deslizamento Z1";
                    default -> (slotIndex % 2 == 0) ? "Natação Relaxamento Aquático Z1" : "Natação Solta de Cadência Z1";
                };
                zone = "ZONA 2";
                hr = z2Hr;
                sessionType = "REGENERATIVO";
                paceOffset = 4;
                stage2Desc = "Volume leve mantendo sensibilidade de água com 4×50m progressivos no ritmo de prova.";
            } else if (isLastSlotOfWeek) {
                zone = "ZONA 2";
                hr = z2Hr;
                sessionType = "LONGO";
                paceOffset = isDeload ? 8 : 5;
                if (isPenultimateTaper) {
                    title = "Natação Fundo Polimento Leve Z2";
                    stage2Desc = String.format("Nado contínuo solto (%dm) priorizando eficiência e baixa fadiga pré-prova.", meters);
                } else if (isDeload) {
                    title = deloadVariant == 0 ? "Natação Fundo Regenerativo (Deload)"
                            : (deloadVariant == 1 ? "Natação Contínua Solta Z2 (Deload)" : "Natação Aeróbia Leve (Deload)");
                    stage2Desc = String.format("Sessão regenerativa (%dm) em Z2 com respiração bilateral confortável.", meters);
                } else if (phase == 1) {
                    title = (motif % 3 == 0) ? "Natação Fundo Aeróbio Base Z2"
                            : (motif % 3 == 1 ? "Natação Contínua Cadência Z2" : "Natação Resistência Aeróbia Z2");
                    stage2Desc = "Nado contínuo em blocos longos (400m/800m) focando deslize e constância de braçada.";
                } else if (phase == 2) {
                    title = (motif % 3 == 0) ? "Natação Fundo Construção Z2"
                            : (motif % 3 == 1 ? "Natação Progressiva em Águas Abertas/Piscina" : "Natação Volume Específico Z2");
                    stage2Desc = "Blocos progressivos sustentando ritmo estável em Z2 até o terço final firme.";
                } else {
                    title = (motif % 2 == 0) ? "Natação Simulado Específico Z2-Z3" : "Natação Fundo Sustentado Pré-Polimento";
                    stage2Desc = "Simulação de ritmo de prova com controle respiratório e viradas fluidas.";
                }
            } else if (isPreLongSlot) {
                zone = isDeload ? "ZONA 2" : "ZONA 3";
                hr = isDeload ? z2Hr : z3Hr;
                sessionType = isDeload ? "REGENERATIVO" : "TEMPO_RUN";
                paceOffset = 4;
                title = isDeload ? "Natação Solta & Mobilidade (Deload)"
                        : (weekNum % 2 == 0 ? "Natação Técnica, Viradas & Ritmo Z3" : "Natação Navegação & Respiração Z2-Z3");
                stage2Desc = "Blocos de 200m em ritmo controlado Z3 com foco em viradas, orientação e respiração bilateral.";
            } else if (allowSwimHigh) {
                zone = isDeload ? "ZONA 2" : "ZONA 4";
                hr = isDeload ? z2Hr : z4Hr;
                sessionType = isDeload ? "REGENERATIVO" : "INTERVALADO_Z5";
                paceOffset = isDeload ? 6 : 0;
                if (isDeload) {
                    title = deloadVariant == 0 ? "Natação Séries Leves 8×50m (Deload)" : "Natação Técnica & Tiros Soltos (Deload)";
                    stage2Desc = "Séries curtas em ritmo fluido com pausas generosas de 30s para recuperar.";
                } else {
                    title = switch (motif) {
                        case 0 -> "Natação Séries CSS 10×100m";
                        case 1 -> "Natação Limiar 5×200m Ritmo Prova";
                        case 2 -> "Natação Pirâmide CSS 100-200-300-200-100m";
                        case 3 -> "Natação Velocidade Crítica 8×150m";
                        case 4 -> "Natação Fracionado 4×300m Z4";
                        default -> "Natação Mista 3×200m + 6×50m CSS";
                    };
                    stage2Desc = "Séries no ritmo alvo CSS com pausas curtas de 15–25s mantendo qualidade de braçada.";
                }
            } else if (isSwimModerateQuality) {
                zone = isDeload ? "ZONA 2" : "ZONA 3";
                hr = isDeload ? z2Hr : z3Hr;
                sessionType = isDeload ? "REGENERATIVO" : "TEMPO_RUN";
                paceOffset = 3;
                if (isDeload) {
                    title = deloadVariant == 0 ? "Natação Regenerativa c/ Educativos (Deload)" : "Natação Fluidez Controlada Z2 (Deload)";
                    stage2Desc = "Blocos leves de 100m focando amplitude de braçada dentro da faixa segura PAR-Q+.";
                } else {
                    title = switch (motif) {
                        case 0 -> "Natação Pirâmide Progressiva Z2-Z3";
                        case 1 -> "Natação Escada Controlada 4×250m Z3";
                        case 2 -> "Natação Blocos Sub-Limiar 6×150m Z3";
                        case 3 -> "Natação Ritmo Constante 3×400m Z3";
                        case 4 -> "Natação Fartlek Aquático Z2-Z3";
                        default -> "Natação Sustentação Técnica 5×200m Z3";
                    };
                    stage2Desc = "Séries controladas evoluindo de Z2 para Z3 sem exceder limite respiratório seguro.";
                }
            } else if (isThresholdSlot) {
                zone = "ZONA 3";
                hr = z3Hr;
                sessionType = "TEMPO_RUN";
                paceOffset = 3;
                title = switch (motif % 4) {
                    case 0 -> "Natação Ritmo Cruzeiro 3×400m Z3";
                    case 1 -> "Natação Progressiva 2×600m (Z2→Z3)";
                    case 2 -> "Natação Tempo Contínuo 1000m Z3";
                    default -> "Natação Blocos 4×300m Pace Constante";
                };
                stage2Desc = "Sustentação aeróbia firme em Z3 buscando eficiência hidrodinâmica e contagem estável de braçadas.";
            } else if (weekdayVariant == 0) {
                title = (weekNum % 2 == 0) ? "Natação Técnica, Alinhamento & Educativos" : "Natação Pegada Alta & Controle Core";
                zone = "ZONA 2";
                hr = z2Hr;
                sessionType = "REGENERATIVO";
                paceOffset = 8;
                stage2Desc = "Ênfase em educativos de deslizamento, pegada alta e controle de pernada.";
            } else if (weekdayVariant == 1) {
                title = (weekNum % 2 == 0) ? "Natação Pullbuoy, Força & Respiração" : "Natação Palmar/Pullbuoy Resistência Z2";
                zone = "ZONA 2";
                hr = z2Hr;
                sessionType = "TEMPO_RUN";
                paceOffset = 6;
                stage2Desc = "Séries com pullbuoy (3×400m) focando tração subaquática e respiração bilateral 3×1.";
            } else {
                title = (weekNum % 2 == 0) ? "Natação Solta Regenerativa & Fluidez" : "Natação Recuperação Ativa & Pernada Leve";
                zone = "ZONA 1";
                hr = Math.max(115, z2Hr - 12);
                sessionType = "REGENERATIVO";
                paceOffset = 12;
                stage2Desc = "Sessão leve de recuperação ativa priorizando relaxamento e alongamento na água.";
            }

            String paceLabel = formatPace100m(paceSec100 + paceOffset);
            Map<String, Object> w = baseWorkoutMap(date, title, modality, sessionType,
                    meters / 1000.0, mins, paceLabel, zone, hr, null,
                    allowSwimHigh ? 58 : (isPreLongSlot || isSwimModerateQuality || isThresholdSlot ? 48 : 38),
                    allowSwimHigh ? 7 : (isPreLongSlot || isSwimModerateQuality || isThresholdSlot ? 6 : 4));
            if (modUpper.equals("POOLSWIM") || modUpper.equals("NATACAO")) {
                w.put("poolLengthMeters", 25);
            }
            w.put("swimStroke", allowSwimHigh ? "Crawl / Livre" : (weekdayVariant == 1 ? "Crawl c/ Pullbuoy" : "Educativos + Crawl"));
            w.put("stage1Title", "Etapa 1: Aquecimento Técnico (400m)");
            w.put("stage1Desc", "200m crawl solto + 4x50m educativos (pegada e respiração bilateral).");
            w.put("stage2Title", "Etapa 2: Bloco Principal (" + Math.max(400, meters - 600) + "m)");
            w.put("stage2Desc", stage2Desc);
            w.put("stage3Title", "Etapa 3: Soltura (200m)");
            w.put("stage3Desc", "200m costas/crawl regenerativo.");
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
                title = switch (slotIndex) {
                    case 0 -> "Ciclismo Ativação + 3×1 min Ritmo";
                    case 1 -> "Ciclismo Soltura Pré-Prova Z1-Z2";
                    case 2 -> "Ciclismo Giro Leve & Cadência Alta Z1";
                    default -> (slotIndex % 2 == 0) ? "Ciclismo Polimento Ultra Leve Z1" : "Ciclismo Giro Solto Pré-Largada";
                };
                ftpPct = 66;
                sessionType = "REGENERATIVO";
                zone = "ZONA 2";
                hr = z2Hr;
                cadence = 94;
                tss = 38;
                borg = 4;
                mainDesc = "Giro leve com acelerações curtas para manter tônus neuromuscular sem fadigar.";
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
                    mainDesc = "Giro aeróbio leve em Z2 consolidando volume sem desgaste.";
                } else if (phase == 1) {
                    title = (motif % 3 == 0) ? "Ciclismo Longão Endurance Base Z2"
                            : (motif % 3 == 1 ? "Ciclismo Fundo Cadência Constante Z2" : "Ciclismo Base Aeróbia Estrutural Z2");
                    mainDesc = "Volume contínuo em Z2 sustentada mantendo cadência redonda (85–90 rpm) e hidratação.";
                } else if (phase == 2) {
                    title = (motif % 3 == 0) ? "Ciclismo Longão Construção Z2"
                            : (motif % 3 == 1 ? "Ciclismo Longão c/ Blocos Tempo Z3" : "Ciclismo Endurance Sub-Limiar");
                    mainDesc = "Endurance longo intercalando 3 blocos de 15 min firmes em Z3 no terço médio.";
                } else {
                    title = (motif % 2 == 0) ? "Ciclismo Simulado Ritmo de Prova" : "Ciclismo Longão Específico Z2-Z3";
                    mainDesc = "Simulação de posição aero e nutrição em ritmo alvo de prova.";
                }
            } else if (isPreLongSlot) {
                ftpPct = isDeload ? 65 : 78;
                sessionType = isDeload ? "REGENERATIVO" : "TEMPO_RUN";
                zone = isDeload ? "ZONA 2" : "ZONA 3";
                hr = isDeload ? z2Hr : z3Hr;
                cadence = 96;
                tss = isDeload ? 45 : 68;
                borg = isDeload ? 4 : 6;
                title = isDeload ? "Ciclismo Giro Leve & Mobilidade (Deload)"
                        : (weekNum % 2 == 0 ? "Ciclismo Cadência Alta & Tempo Z3" : "Ciclismo Sprints Curtos 6×15s + Z2");
                mainDesc = isDeload ? "Giro regenerativo solto preparando pernas para domingo."
                        : "2×15 min em ritmo controlado Z3 (96 rpm) ativando cadência sem esgotar.";
            } else if (allowHigh) {
                ftpPct = isDeload ? 72 : 88;
                sessionType = isDeload ? "REGENERATIVO" : "INTERVALADO_Z5";
                zone = isDeload ? "ZONA 2" : "ZONA 4";
                hr = isDeload ? z2Hr : z4Hr;
                cadence = 92;
                tss = isDeload ? 48 : 85;
                borg = isDeload ? 5 : 8;
                if (isDeload) {
                    title = deloadVariant == 0 ? "Ciclismo Soltura c/ 4×2 min Z3 (Deload)" : "Ciclismo Técnica & Cadência (Deload)";
                    mainDesc = "Estímulos breves apenas para ativação sem acumular lactato.";
                } else {
                    title = switch (motif) {
                        case 0 -> "Ciclismo Sweet Spot 3×12 min (88% FTP)";
                        case 1 -> "Ciclismo Limiar Contínuo 2×20 min";
                        case 2 -> "Ciclismo Over-Under 4×8 min Z4";
                        case 3 -> "Ciclismo VO2máx 5×4 min (105% FTP)";
                        case 4 -> "Ciclismo Pirâmide FTP 4'-8'-10'-8'-4'";
                        default -> "Ciclismo Força em Subida 4×6 min Z4";
                    };
                    mainDesc = "Intervalos estruturados por potência em zona de limiar/VO2 com giro leve entre séries.";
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
                    title = deloadVariant == 0 ? "Ciclismo Regenerativo Z2-Z3 (Deload)" : "Ciclismo Cadência Suave (Deload)";
                    mainDesc = "Giro controlado respeitando limite seguro PAR-Q+ em semana regenerativa.";
                } else {
                    title = switch (motif) {
                        case 0 -> "Ciclismo Tempo Sub-Limiar 3×12 min Z3";
                        case 1 -> "Ciclismo Pirâmide Controlada 4'-6'-8'-6'-4' Z3";
                        case 2 -> "Ciclismo Blocos Constantes 4×8 min Z3";
                        case 3 -> "Ciclismo Progressivo 35 min (Z2→Z3)";
                        case 4 -> "Ciclismo Cadência & Ritmo 2×16 min Z3";
                        default -> "Ciclismo Torque Moderado 5×5 min Z3";
                    };
                    mainDesc = "Séries contínuas a ~80% FTP mantendo respiração controlada em Z3 (segurança PAR-Q+).";
                }
            } else if (isThresholdSlot) {
                ftpPct = 82;
                sessionType = "TEMPO_RUN";
                zone = "ZONA 3";
                hr = z3Hr;
                cadence = 90;
                tss = 74;
                borg = 7;
                title = switch (motif % 4) {
                    case 0 -> "Ciclismo Tempo Sustentado 30 min Z3";
                    case 1 -> "Ciclismo Sweet Spot Curto 3×10 min";
                    case 2 -> "Ciclismo Ritmo Contínuo 2×18 min Z3";
                    default -> "Ciclismo Progressivo Aeróbio 40 min";
                };
                mainDesc = "Ritmo constante em zona de tempo desenvolvendo resistência muscular específica.";
            } else if (weekdayVariant == 0) {
                title = (weekNum % 2 == 0) ? "Ciclismo Base Aeróbia & Técnica Z2" : "Ciclismo Eficiência de Pedalada Z2";
                ftpPct = 68;
                sessionType = "REGENERATIVO";
                zone = "ZONA 2";
                hr = z2Hr;
                cadence = 92;
                tss = 52;
                borg = 5;
                mainDesc = "Rodagem aeróbia estável em Z2 focando pedalada redonda e economia mecânica.";
            } else if (weekdayVariant == 1) {
                title = (weekNum % 2 == 0) ? "Ciclismo Força & Torque Baixa Cadência" : "Ciclismo Subidas Controladas 4×5 min Z2-Z3";
                ftpPct = 75;
                sessionType = "TEMPO_RUN";
                zone = "ZONA 2";
                hr = z2Hr;
                cadence = 72;
                tss = 62;
                borg = 6;
                mainDesc = "4×6 min em marcha pesada (70–75 rpm) em Z2-Z3 para ganho de força específica.";
            } else {
                title = (weekNum % 2 == 0) ? "Ciclismo Giro Regenerativo Solto Z1-Z2" : "Ciclismo Recuperação Ativa Cadência Livre";
                ftpPct = 60;
                sessionType = "REGENERATIVO";
                zone = "ZONA 1";
                hr = Math.max(115, z2Hr - 12);
                cadence = 94;
                tss = 36;
                borg = 3;
                mainDesc = "Recuperação ativa leve girando solto sem sobrecarga articular.";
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
            w.put("stage2Desc", mainDesc + " (" + watts + "W alvo)");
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
            w.put("strengthBlocksJson", buildDefaultStrengthJson(modUpper));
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
        } else if (isQualitySlot && !modUpper.equals("WALK")) {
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
        } else if (isThresholdSlot && !modUpper.equals("WALK")) {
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
            boolean satTempo = !modUpper.equals("WALK") && (weekNum % 2 == 1) && !isDeload;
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
                title = modUpper.equals("WALK") ? "Caminhada Técnica & Cadência Z2"
                        : ((weekNum / 2) % 2 == 0 ? "Rodagem Solta + 6×100m Retas" : "Rodagem Leve + Educativos Z2");
                sessionType = "REGENERATIVO";
                hrZone = "ZONA 2";
                hrBpm = z2Hr;
                tss = 46;
                borg = 5;
                stage2Desc = String.format("%.1f km confortáveis em Z2 (%s) finalizando com 6 acelerações curtas de 100m.", km, formatPaceFromSec(z2PaceSec));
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
                title = modUpper.equals("WALK") ? "Caminhada Ritmada + Passada"
                        : (weekNum % 2 == 0 ? "Fartlek Leve Z2 + 6×30s Acelerações" : "Rodagem Técnica Z2 + 4×100m");
                stage2Desc = String.format("%.1f km em base Z2 (%s) intercalando estímulos leves com recuperação solta.", km, formatPaceFromSec(z2PaceSec));
            } else if (weekdayVariant == 2) {
                title = modUpper.equals("WALK") ? "Caminhada Regenerativa Curta"
                        : (weekNum % 2 == 0 ? "Rodagem Regenerativa Curta Z1-Z2" : "Soltura Aeróbia Leve Z1-Z2");
                stage2Desc = String.format("Rodagem solta de %.1f km em ritmo bem leve (%s) para recuperação articular.", km, formatPaceFromSec(z2PaceSec + 10));
            } else {
                title = modUpper.equals("WALK") ? "Caminhada Aeróbia Contínua"
                        : (weekNum % 2 == 0 ? "Rodagem Base Aeróbia Z2" : "Rodagem Contínua Cadência Z2");
                stage2Desc = String.format("Rodagem constante de %.1f km em Z2 (%s) para construir lastro aeróbio.", km, formatPaceFromSec(z2PaceSec));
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
