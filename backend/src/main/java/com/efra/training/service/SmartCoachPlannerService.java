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
            LocalDate wDate = LocalDate.parse(String.valueOf(wm.get("date")));
            String wMod = String.valueOf(wm.getOrDefault("modality", modality));
            String ptDay = PT_DAYS[wDate.getDayOfWeek().getValue() - 1];
            int isoWeek = wDate.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR);

            WorkoutSession session = WorkoutSession.builder()
                    .athlete(athlete)
                    .targetGoalId(goal.getId())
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
            toSave.add(session);
        }

        List<WorkoutSession> savedSessions = workoutRepository.saveAll(toSave);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("event", goal);
        result.put("workoutsSaved", savedSessions.size());
        return result;
    }

    @Transactional(readOnly = true)
    public List<TargetGoal> getAthleteEvents(Long athleteId) {
        List<TargetGoal> goals = goalRepository.findByAthleteIdOrderByTargetDateDesc(athleteId);
        LocalDate today = LocalDate.now();
        for (TargetGoal g : goals) {
            if (g.getTargetDate() != null) {
                long days = Math.max(0, ChronoUnit.DAYS.between(today, g.getTargetDate()));
                g.setDaysRemaining((int) days);
                g.setWeeksRemaining((int) Math.ceil(days / 7.0));
            }
        }
        return goals;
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
        LocalDate horizonEnd = weeksRemaining <= 16 ? targetDate : today.plusWeeks(16);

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
            - Gerar treinos entre %s e %s (máximo 55 treinos).

            REGRAS:
            - Use somente datas ISO (YYYY-MM-DD) entre %s e %s.
            - Faça progressão realista do ritmo/carga atual (%s) rumo ao ritmo/carga alvo (%s).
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

    // ==================== BUILT-IN INTELLIGENT PERIODIZATION ENGINE ====================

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
        int weeksToGenerate = Math.min(weeksRemaining, 16);
        if (weeksToGenerate < 1) weeksToGenerate = 1;

        int effectiveWeeklyFreq = dosingPlan.recommendedDaysPerWeek;
        List<DayOfWeek> normalTrainingDays = selectTrainingDays(effectiveWeeklyFreq);
        List<DayOfWeek> deloadTrainingDays = selectTrainingDays(Math.max(1, effectiveWeeklyFreq - 1));
        List<DayOfWeek> taperTrainingDays = selectTrainingDays(Math.min(3, Math.max(1, effectiveWeeklyFreq - 1)));
        LocalDate endHorizon = (weeksRemaining <= 16) ? targetDate : today.plusWeeks(weeksToGenerate);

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

        LocalDate cursor = today;
        int sessionCounter = 0;

        while (!cursor.isAfter(endHorizon)) {
            long daysFromStart = ChronoUnit.DAYS.between(today, cursor);
            int weekIndex = (int) (daysFromStart / 7);
            double cycleProgress = weeksToGenerate > 1 ? Math.min(1.0, weekIndex / (double) (weeksToGenerate - 1)) : 1.0;
            boolean isTaperWeek = (weeksRemaining <= 16 && ChronoUnit.DAYS.between(cursor, targetDate) <= 6);
            boolean isDeloadWeek = !isTaperWeek && ((weekIndex + 1) % 4 == 0);
            boolean isEventDay = cursor.equals(targetDate);

            List<DayOfWeek> activeWeekDays = isTaperWeek ? taperTrainingDays : (isDeloadWeek ? deloadTrainingDays : normalTrainingDays);

            double progressionFactor = isTaperWeek
                    ? 0.65
                    : (isDeloadWeek ? 0.75 : (1.0 + Math.min(weekIndex, 6) * 0.06));
            double factor = startVolumeFactor * progressionFactor;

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
                        cursor, weekIndex + 1, cycleProgress, slotInWeek, activeWeekDays.size(), isTaperWeek,
                        modality, eventDistanceKm, goalAnalysis, factor, safety,
                        baseFtp, targetFtp, z2Hr, z3Hr, z4Hr, z5Hr, baseCss, sessionCounter
                );
                workouts.add(w);
                sessionCounter++;
            }
            cursor = cursor.plusDays(1);
        }

        String currentPhase = weeksRemaining <= 2
                ? "Polimento (Taper) • Ritmo de Prova"
                : (weeksRemaining <= 6 ? "Fase Específica • Evolução de Limiar" : "Fase Base → Construção Progressiva");

        StringBuilder summary = new StringBuilder();
        summary.append(String.format(
                "Plano periodizado para %s (%s) em %s (%d semanas • %d sessões geradas%s). ",
                eventName,
                eventDistanceKm != null ? formatDistLabel(eventDistanceKm) : modality,
                targetDate,
                weeksRemaining,
                workouts.size(),
                weeksRemaining > 16 ? " para as primeiras 16 semanas" : " até o dia da prova"
        ));
        summary.append(dosingPlan.rationale).append(" ");
        if (!goalAnalysis.summaryLine.isBlank()) {
            summary.append(goalAnalysis.summaryLine).append(" ");
        }
        if (goalAnalysis.feasibilityNote != null) {
            summary.append(goalAnalysis.feasibilityNote).append(" ");
        }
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
        boolean isLastSlotOfWeek = (slotIndex == weeklyFreq - 1) || date.getDayOfWeek() == DayOfWeek.SUNDAY || date.getDayOfWeek() == DayOfWeek.SATURDAY;
        boolean isQualitySlot = !isTaper && !isLastSlotOfWeek && (slotIndex % 2 == 1 || (weeklyFreq == 3 && slotIndex == 1));

        // MULTISPORT / TRIATHLON
        if (modUpper.equals("TRIATHLON") || modUpper.equals("MULTISPORT")) {
            if (isLastSlotOfWeek) {
                return buildMultisportBrickWorkout(date, weekNum, factor, safety, baseFtp, z2Hr, z3Hr);
            }
            String[] cycleMods = {"PoolSwim", "Ride", "Run", "WeightTraining"};
            String chosen = cycleMods[counter % cycleMods.length];
            if (chosen.equals("WeightTraining") && weeklyFreq <= 3) chosen = "Ride";
            return buildSmartWorkoutForSlot(date, weekNum, cycleProgress, slotIndex, weeklyFreq, isTaper,
                    chosen, null, goalAnalysis, factor, safety, baseFtp, targetFtp, z2Hr, z3Hr, z4Hr, z5Hr, baseCss, counter);
        }

        // SWIMMING
        if (modUpper.equals("POOLSWIM") || modUpper.equals("OPENWATERSWIM") || modUpper.equals("NATACAO")) {
            double targetEventMeters = eventDistanceKm != null ? eventDistanceKm * 1000.0 : 2000.0;
            int baseMeters = (int) Math.max(1200, Math.min(4000, targetEventMeters * (isLastSlotOfWeek ? 1.15 : 0.9)));
            int meters = (int) (Math.round(baseMeters * factor / 100.0) * 100);
            int paceSec100 = goalAnalysis.targetPaceSecPerKm > 0
                    ? (int) Math.round(goalAnalysis.targetPaceSecPerKm) // if user entered /100m directly
                    : parsePaceToSec(baseCss, 105);
            if (paceSec100 > 180) paceSec100 = 105; // sanity check for 100m pace
            int mins = Math.max(30, (int) Math.round((meters / 100.0) * (paceSec100 / 60.0) * 1.15));

            String title = isLastSlotOfWeek ? "Natação Fundo Aeróbio" : (isQualitySlot && !safety.restrictedHighIntensity ? "Natação Séries CSS / Ritmo Alvo" : "Natação Técnica & Educativos");
            String zone = isQualitySlot && !safety.restrictedHighIntensity ? "ZONA 4" : "ZONA 2";
            int hr = isQualitySlot && !safety.restrictedHighIntensity ? z4Hr : z2Hr;
            String paceLabel = formatPace100m(isQualitySlot ? paceSec100 : paceSec100 + 8);

            Map<String, Object> w = baseWorkoutMap(date, title, modality, isQualitySlot ? "INTERVALADO_Z5" : "LONGO",
                    meters / 1000.0, mins, paceLabel, zone, hr, null, isQualitySlot ? 58 : 42, isQualitySlot ? 7 : 5);
            if (modUpper.equals("POOLSWIM") || modUpper.equals("NATACAO")) {
                w.put("poolLengthMeters", 25);
            }
            w.put("swimStroke", isQualitySlot ? "Crawl / Livre" : "Educativos + Crawl");
            w.put("stage1Title", "Etapa 1: Aquecimento Técnico (400m)");
            w.put("stage1Desc", "200m crawl solto + 4x50m educativos (pegada e respiração bilateral).");
            w.put("stage2Title", "Etapa 2: Bloco Principal (" + Math.max(400, meters - 600) + "m)");
            w.put("stage2Desc", isQualitySlot ? "Séries de 100m/200m no ritmo alvo (" + paceLabel + ") com 20s descanso." : "Nado contínuo em ritmo confortável Z2 focando eficiência de braçada.");
            w.put("stage3Title", "Etapa 3: Soltura (200m)");
            w.put("stage3Desc", "200m costas/crawl regenerativo.");
            w.put("systemDiagnosis", buildSafetyDiagnosis(safety, "Bloco aquático calibrado para Semana " + weekNum));
            return w;
        }

        // CYCLING
        if (modUpper.contains("RIDE") || modUpper.equals("CICLISMO")) {
            double refDist = eventDistanceKm != null ? eventDistanceKm : 60.0;
            double baseKm = isLastSlotOfWeek ? Math.min(110.0, Math.max(35.0, refDist * 0.9)) : (isQualitySlot ? Math.min(55.0, Math.max(25.0, refDist * 0.6)) : Math.min(45.0, Math.max(20.0, refDist * 0.5)));
            double km = Math.round(baseKm * factor * 10.0) / 10.0;
            boolean allowHigh = isQualitySlot && !safety.restrictedHighIntensity;
            int interpolatedFtp = (int) Math.round(baseFtp + (targetFtp - baseFtp) * cycleProgress);
            int ftpPct = allowHigh ? 88 : (isLastSlotOfWeek ? 74 : 68);
            int watts = (int) Math.round(interpolatedFtp * (ftpPct / 100.0));
            double avgSpeed = goalAnalysis.targetSpeedKmh > 0
                    ? Math.round((goalAnalysis.targetSpeedKmh * (allowHigh ? 0.96 : 0.88)) * 10.0) / 10.0
                    : (allowHigh ? 31.5 : 28.5);
            int mins = Math.max(35, (int) Math.round((km / avgSpeed) * 60));
            String title = isLastSlotOfWeek ? "Ciclismo Longão Endurance" : (allowHigh ? "Ciclismo Sweet Spot / Limiar" : "Ciclismo Cadência & Base Z2");
            double elev = modUpper.equals("MOUNTAINBIKERIDE") || modUpper.equals("GRAVELRIDE") ? Math.round(km * 16) : Math.round(km * 9);

            Map<String, Object> w = baseWorkoutMap(date, title, modality, allowHigh ? "TEMPO_RUN" : (isLastSlotOfWeek ? "LONGO" : "REGENERATIVO"),
                    km, mins, null, allowHigh ? "ZONA 4" : "ZONA 2", allowHigh ? z4Hr : z2Hr, 90, allowHigh ? 85 : (isLastSlotOfWeek ? 105 : 52), allowHigh ? 8 : 5);
            w.put("plannedAvgSpeedKmh", avgSpeed);
            w.put("plannedPowerWatts", watts);
            w.put("plannedFtpPercent", ftpPct);
            w.put("plannedElevationGainM", elev);
            w.put("stage1Title", "Etapa 1: Aquecimento Progressivo (15 min)");
            w.put("stage1Desc", "Giro leve 90-95 rpm em Z1/Z2 preparando articulações.");
            w.put("stage2Title", "Etapa 2: Bloco Principal");
            w.put("stage2Desc", allowHigh ? "3x10 min a " + ftpPct + "% FTP (" + watts + "W) com 4 min giro leve." : "Manter cadência estável ~90 rpm em Z2 (" + watts + "W).");
            w.put("stage3Title", "Etapa 3: Desaquecimento (10 min)");
            w.put("stage3Desc", "Giro solto Z1 + hidratação.");
            w.put("systemDiagnosis", buildSafetyDiagnosis(safety, "Potência progressiva rumo a " + targetFtp + "W na Semana " + weekNum));
            return w;
        }

        // GYM / STRENGTH / HIIT
        if (modUpper.equals("WEIGHTTRAINING") || modUpper.equals("CARDIO") || modUpper.equals("HIIT")
                || modUpper.equals("YOGA") || modUpper.equals("PILATES") || modUpper.equals("CROSSFIT")) {
            int mins = modUpper.equals("YOGA") || modUpper.equals("PILATES") ? 45 : 55;
            String title = switch (modUpper) {
                case "HIIT" -> safety.restrictedHighIntensity ? "Cardio Intervalado Moderado Z2-Z3" : "HIIT Metabólico Controlado";
                case "YOGA" -> "Yoga Mobilidade & Recuperação";
                case "PILATES" -> "Pilates Core & Estabilidade";
                case "CROSSFIT" -> "Condicionamento Funcional / Core";
                case "CARDIO" -> "Cardio Base Aeróbia";
                default -> "Força Preventiva & Potência";
            };
            Map<String, Object> w = baseWorkoutMap(date, title, modality, "CORE",
                    null, mins, null, safety.restrictedHighIntensity ? "ZONA 2" : "ZONA 3", z2Hr, null, 48, 6);
            w.put("strengthBlocksJson", buildDefaultStrengthJson(modUpper));
            w.put("systemDiagnosis", buildSafetyDiagnosis(safety, "Sessão estruturada de força/condicionamento na Semana " + weekNum));
            return w;
        }

        // RUN / WALK / HIKE / TRAILRUN / TREADMILLRUN (Pace & Distance Goal-Driven!)
        double targetRaceKm = eventDistanceKm != null && eventDistanceKm > 0 ? eventDistanceKm : 10.0;

        // Progressive pace calculation from Current Pace -> Target Pace!
        int targetPaceSec = goalAnalysis.targetPaceSecPerKm > 0 ? goalAnalysis.targetPaceSecPerKm : 280; // default 4:40 /km
        int currentPaceSec = goalAnalysis.currentPaceSecPerKm > 0 ? goalAnalysis.currentPaceSecPerKm : (targetPaceSec + 25);

        // Current interpolated threshold/goal pace for this week of the cycle
        int weekGoalPaceSec = (int) Math.round(currentPaceSec - (currentPaceSec - targetPaceSec) * cycleProgress);
        int easyZ2PaceSec = currentPaceSec + 35; // comfortable aerobic pace
        int longPaceSec = currentPaceSec + 25;   // long run steady pace
        int intervalPaceSec = Math.max(targetPaceSec - 8, weekGoalPaceSec - 6); // slightly faster than week target for VO2/speed

        if (modUpper.equals("WALK")) {
            easyZ2PaceSec = Math.max(easyZ2PaceSec, 480);
            longPaceSec = easyZ2PaceSec;
        } else if (modUpper.equals("HIKE")) {
            easyZ2PaceSec = Math.max(easyZ2PaceSec, 540);
            longPaceSec = easyZ2PaceSec;
        }

        // Scale workout distances around targetRaceKm!
        double easyKm = Math.max(3.5, Math.min(12.0, targetRaceKm * 0.9));
        double qualityKm = Math.max(4.0, Math.min(14.0, targetRaceKm * 1.15));
        double longKm = Math.max(5.0, Math.min(28.0, targetRaceKm <= 5.5 ? targetRaceKm * 1.6 : (targetRaceKm <= 12.0 ? targetRaceKm * 1.35 : targetRaceKm * 0.95)));

        double baseKm = isLastSlotOfWeek ? longKm : (isQualitySlot ? qualityKm : easyKm);
        double km = Math.round(baseKm * factor * 10.0) / 10.0;
        if (isTaper) km = Math.round(Math.max(3.0, targetRaceKm * 0.7) * 10.0) / 10.0;

        boolean allowHigh = isQualitySlot && !safety.restrictedHighIntensity && !modUpper.equals("WALK");
        boolean isModerateQuality = isQualitySlot && safety.restrictedHighIntensity && !modUpper.equals("WALK");
        int chosenPaceSec = allowHigh ? intervalPaceSec : (isModerateQuality ? weekGoalPaceSec + 10 : (isLastSlotOfWeek ? longPaceSec : easyZ2PaceSec));
        String paceStr = formatPaceFromSec(chosenPaceSec);
        int mins = Math.max(20, (int) Math.round((km * chosenPaceSec) / 60.0));

        String title;
        String stage2Desc;
        if (isTaper) {
            title = "Ativação Leve Pré-Prova";
            stage2Desc = String.format("Rodagem solta com 3x200m progressivos no ritmo alvo (%s) apenas para manter responsividade.", formatPaceFromSec(targetPaceSec));
        } else if (allowHigh) {
            int reps = targetRaceKm <= 6.0 ? 5 : 6;
            String repDist = targetRaceKm <= 6.0 ? "800m" : "1000m";
            title = String.format("Tiros %sx%s (Rumo a %s)", reps, repDist, formatPaceFromSec(targetPaceSec));
            stage2Desc = String.format("%d séries de %s no ritmo alvo de %s (progressão da semana %d rumo à meta %s), com 90s de trote leve entre tiros.",
                    reps, repDist, formatPaceFromSec(intervalPaceSec), weekNum, formatPaceFromSec(targetPaceSec));
        } else if (isModerateQuality) {
            title = String.format("Tempo Controlado Z3 (Rumo a %s)", formatPaceFromSec(targetPaceSec));
            stage2Desc = String.format("Blocos contínuos em Z3 (%s) com controle respiratório, evoluindo progressivamente sem exceder Z3 por segurança clínica.", paceStr);
        } else if (isLastSlotOfWeek) {
            title = modUpper.equals("TRAILRUN") ? "Longão Trail / Altimetria" : (modUpper.equals("HIKE") ? "Trilha Longa Base" : "Longão Progressivo Aeróbio");
            stage2Desc = String.format("Volume contínuo de %.1f km em %s, fechando os últimos 20%% próximos ao ritmo de prova (%s).",
                    km, paceStr, formatPaceFromSec(weekGoalPaceSec));
        } else {
            title = modUpper.equals("WALK") ? "Caminhada Aeróbia Contínua" : "Rodagem Base Aeróbia Z2";
            stage2Desc = String.format("Rodagem constante de %.1f km em ritmo confortável (%s) para construir lastro sem fadiga articular.", km, paceStr);
        }

        Map<String, Object> w = baseWorkoutMap(date, title, modality,
                allowHigh ? "INTERVALADO_Z5" : (isModerateQuality ? "TEMPO_RUN" : (isLastSlotOfWeek ? "LONGO" : "REGENERATIVO")),
                km, mins, paceStr,
                allowHigh ? "ZONA 4" : (isModerateQuality ? "ZONA 3" : "ZONA 2"),
                allowHigh ? z4Hr : (isModerateQuality ? z3Hr : z2Hr),
                modUpper.equals("WALK") ? 120 : 180,
                allowHigh ? 74 : (isModerateQuality ? 62 : (isLastSlotOfWeek ? 82 : 45)),
                allowHigh ? 8 : (isModerateQuality ? 6 : 5));

        w.put("plannedElevationGainM", (modUpper.equals("TRAILRUN") || modUpper.equals("HIKE")) ? Math.round(km * 35.0) : Math.round(km * 6.0));
        w.put("stage1Title", "Etapa 1: Aquecimento Gradual");
        w.put("stage1Desc", safety.hasAsthma
                ? "20 min aquecimento progressivo em Z1 + protocolo respiratório preventivo."
                : "10-12 min trote leve Z1 + 4 retas de aceleração de 60m.");
        w.put("stage2Title", "Etapa 2: Bloco Principal");
        w.put("stage2Desc", stage2Desc);
        w.put("stage3Title", "Etapa 3: Desaquecimento & Soltura");
        w.put("stage3Desc", "10 min trote regenerativo Z1 + soltura muscular.");
        w.put("systemDiagnosis", buildSafetyDiagnosis(safety,
                String.format("Semana %d • Ritmo alvo da semana: %s (Meta prova: %s)", weekNum, formatPaceFromSec(weekGoalPaceSec), formatPaceFromSec(targetPaceSec))));
        return w;
    }

    private Map<String, Object> buildMultisportBrickWorkout(
            LocalDate date, int weekNum, double factor, SafetyContext safety, int baseFtp, int z2Hr, int z3Hr
    ) {
        double bikeKm = Math.round(40.0 * factor * 10.0) / 10.0;
        double runKm = Math.round(6.0 * factor * 10.0) / 10.0;
        int bikeMins = (int) Math.round((bikeKm / 30.0) * 60);
        int runMins = (int) Math.round(runKm * 4.8);
        int totalMins = bikeMins + 3 + runMins;

        List<Map<String, Object>> segments = List.of(
                Map.of("id", "seg-b-" + weekNum, "segmentType", "SPORT", "label", "Etapa 1: Ciclismo",
                        "modality", "Ride", "plannedDistance", String.valueOf(bikeKm),
                        "plannedDurationMinutes", String.valueOf(bikeMins), "plannedAvgSpeedKmh", "30.0",
                        "plannedPowerWatts", String.valueOf((int) Math.round(baseFtp * 0.75)), "plannedCadence", "90"),
                Map.of("id", "seg-t-" + weekNum, "segmentType", "TRANSITION", "label", "Transição T2 (Bike → Run)",
                        "modality", "Transition", "plannedDurationMinutes", "3", "notes", "Troca rápida para tênis de corrida"),
                Map.of("id", "seg-r-" + weekNum, "segmentType", "SPORT", "label", "Etapa 2: Corrida Transição",
                        "modality", "Run", "plannedDistance", String.valueOf(runKm),
                        "plannedDurationMinutes", String.valueOf(runMins), "plannedPace", "04:45 /km", "plannedCadence", "180")
        );

        Map<String, Object> w = baseWorkoutMap(date, "Simulado Brick (Bike + T2 + Run)", "Triathlon", "LONGO",
                Math.round((bikeKm + runKm) * 10.0) / 10.0, totalMins, null,
                safety.restrictedHighIntensity ? "ZONA 2" : "ZONA 3",
                safety.restrictedHighIntensity ? z2Hr : z3Hr,
                null, 95, 7);
        try {
            w.put("multisportSegmentsJson", objectMapper.writeValueAsString(segments));
        } catch (Exception ignored) {}
        w.put("stage1Title", "Ciclismo Base/Tempo (" + bikeKm + " km)");
        w.put("stage1Desc", "Manter cadência alta nos últimos 10 min preparando pernas para T2.");
        w.put("stage2Title", "Transição T2 + Corrida (" + runKm + " km)");
        w.put("stage2Desc", "Sair controlado nos primeiros 2 km ajustando passada.");
        w.put("stage3Title", "Hidratação & Soltura");
        w.put("stage3Desc", "Reposição eletrolítica pós-simulado.");
        w.put("systemDiagnosis", buildSafetyDiagnosis(safety, "Brick multiesporte Semana " + weekNum));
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
                182,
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
}
