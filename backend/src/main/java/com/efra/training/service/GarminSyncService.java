package com.efra.training.service;

import com.efra.training.model.Athlete;
import com.efra.training.model.AthleteBiometrics;
import com.efra.training.model.GarminConnection;
import com.efra.training.model.WorkoutSession;
import com.efra.training.repository.AthleteBiometricsRepository;
import com.efra.training.repository.AthleteRepository;
import com.efra.training.repository.GarminConnectionRepository;
import com.efra.training.repository.WorkoutSessionRepository;
import com.efra.training.repository.WorkoutTelemetryRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.time.temporal.WeekFields;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class GarminSyncService {

    private static final String GARMIN_BASE_URL = "https://personal.connectapi.garmin.com";
    private static final String TOKEN_EXCHANGE_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";
    private static final String ACTIVITIES_SEARCH_PATH = "/activitylist-service/activities/search/activities";
    private static final String FIT_DOWNLOAD_PATH = "/download-service/files/activity/";
    private static final String USER_SUMMARY_DAILY_PATH = "/usersummary-service/usersummary/daily";

    private static final String[] PT_DAYS = {
            "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"
    };

    private final GarminConnectionRepository connectionRepository;
    private final AthleteRepository athleteRepository;
    private final AthleteBiometricsRepository biometricsRepository;
    private final WorkoutSessionRepository workoutRepository;
    private final PersonalRecordService personalRecordService;
    private final BadgeService badgeService;
    private final WorkoutTelemetryRepository telemetryRepository;
    private final GarminFitDecoderService fitDecoderService;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(12))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private record TokenExchangeResult(String bearerToken, Instant expiresAt) {}

    @Transactional(readOnly = true)
    public Map<String, Object> getStatus(Long athleteId) {
        Optional<GarminConnection> opt = connectionRepository.findByAthleteId(athleteId);
        if (opt.isEmpty() || opt.get().getApiKey() == null || opt.get().getApiKey().isBlank()) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("connected", false);
            empty.put("maskedKey", null);
            empty.put("lastSyncStatus", "DISCONNECTED");
            empty.put("syncedActivitiesCount", 0);
            empty.put("recentActivities", List.of());
            return empty;
        }
        return toStatusDto(opt.get(), null, null, null);
    }

    @Transactional
    public Map<String, Object> connectAndVerify(Long athleteId, String rawApiKey) {
        Athlete athlete = athleteRepository.findById(athleteId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Atleta não encontrado."));

        GarminConnection conn = connectionRepository.findByAthleteId(athleteId)
                .orElseGet(() -> GarminConnection.builder().athlete(athlete).syncedActivitiesCount(0).build());

        String normalizedKey = (rawApiKey != null && !rawApiKey.isBlank())
                ? rawApiKey.trim()
                : conn.getApiKey();

        if (normalizedKey == null || normalizedKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe sua Garmin Personal API Key (GCDC_...).");
        }

        TokenExchangeResult exchanged = exchangeApiKeyForToken(normalizedKey);

        // Valida acesso real à lista de atividades da Garmin Connect
        HttpResponse<String> probeResp = callGarminGet(
                GARMIN_BASE_URL + ACTIVITIES_SEARCH_PATH + "?start=0&limit=3",
                exchanged.bearerToken()
        );
        if (probeResp.statusCode() < 200 || probeResp.statusCode() >= 300) {
            conn.setApiKey(normalizedKey);
            conn.setCachedBearerToken(exchanged.bearerToken());
            conn.setTokenExpiresAt(exchanged.expiresAt());
            conn.setLastSyncStatus("ERROR");
            conn.setLastSyncMessage("Token gerado, mas Garmin retornou HTTP " + probeResp.statusCode() + " ao consultar atividades.");
            connectionRepository.save(conn);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Garmin autenticou a chave, mas recusou a leitura de atividades (HTTP " + probeResp.statusCode() + ")."
            );
        }

        List<JsonNode> probeActivities = parseActivitiesArray(probeResp.body());
        String detectedDevice = extractDeviceName(probeActivities);

        conn.setApiKey(normalizedKey);
        conn.setCachedBearerToken(exchanged.bearerToken());
        conn.setTokenExpiresAt(exchanged.expiresAt());
        if (conn.getConnectedAt() == null) {
            conn.setConnectedAt(Instant.now());
        }
        if (detectedDevice != null) {
            conn.setLastDeviceName(detectedDevice);
        }
        conn.setLastSyncStatus("CONNECTED");
        conn.setLastSyncMessage("Conexão autenticada com Garmin Connect Personal API (" + probeActivities.size() + " atividade(s) recente(s) detectada(s)).");
        connectionRepository.save(conn);

        return toStatusDto(conn, null, null, null);
    }

    @Transactional
    public Map<String, Object> syncActivities(Long athleteId, Integer daysBackParam, Integer limitParam) {
        GarminConnection conn = connectionRepository.findByAthleteId(athleteId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Garmin não está conectado. Informe sua Personal API Key primeiro."
                ));

        if (conn.getApiKey() == null || conn.getApiKey().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Personal API Key não configurada.");
        }

        int limit = (limitParam != null) ? Math.min(Math.max(limitParam, 1), 100) : 30;
        int daysBack = (daysBackParam != null && daysBackParam >= 0) ? Math.min(daysBackParam, 3650) : 0;
        LocalDate cutoffDate = daysBack > 0 ? LocalDate.now().minusDays(daysBack) : LocalDate.of(2000, 1, 1);

        String bearer = getOrRefreshBearerToken(conn);
        String url = GARMIN_BASE_URL + ACTIVITIES_SEARCH_PATH + "?start=0&limit=" + limit;
        HttpResponse<String> response = callGarminGet(url, bearer);

        // Retry uma vez renovando o Bearer Token se Garmin retornar 401
        if (response.statusCode() == 401) {
            TokenExchangeResult refreshed = exchangeApiKeyForToken(conn.getApiKey());
            conn.setCachedBearerToken(refreshed.bearerToken());
            conn.setTokenExpiresAt(refreshed.expiresAt());
            bearer = refreshed.bearerToken();
            response = callGarminGet(url, bearer);
        }

        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            conn.setLastSyncStatus("ERROR");
            conn.setLastSyncMessage("Falha ao sincronizar com Garmin (HTTP " + response.statusCode() + ").");
            connectionRepository.save(conn);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Garmin Connect retornou erro HTTP " + response.statusCode() + " ao buscar atividades."
            );
        }

        List<JsonNode> rawActivities = parseActivitiesArray(response.body());
        Athlete athlete = conn.getAthlete();
        AthleteBiometrics biometrics = biometricsRepository.findByAthleteId(athleteId).orElse(null);

        int createdCount = 0;
        int matchedCount = 0;
        int updatedCount = 0;
        int skippedCount = 0;
        List<Map<String, Object>> syncedSummaries = new ArrayList<>();
        String latestDevice = conn.getLastDeviceName();

        for (JsonNode act : rawActivities) {
            long activityId = act.path("activityId").asLong(0L);
            if (activityId <= 0L) {
                skippedCount++;
                continue;
            }

            LocalDate activityDate = parseActivityDate(act);
            if (activityDate == null) {
                skippedCount++;
                continue;
            }
            if (activityDate.isBefore(cutoffDate)) {
                skippedCount++;
                continue;
            }

            String typeKey = act.path("activityType").path("typeKey").asText("running");
            String modality = mapGarminTypeToModality(typeKey);
            String title = buildActivityTitle(act.path("activityName").asText(null), modality, typeKey);
            String syncSource = "Garmin#" + activityId;
            String deviceName = resolveActivityDeviceName(act);
            if (deviceName != null) {
                latestDevice = deviceName;
            }

            double distanceKm = round2(act.path("distance").asDouble(0.0) / 1000.0);
            double durationSecDouble = firstPositiveDouble(
                    act.path("duration").asDouble(0.0),
                    act.path("movingDuration").asDouble(0.0),
                    act.path("elapsedDuration").asDouble(0.0)
            );
            int durationSec = (int) Math.round(durationSecDouble);
            int durationMin = durationSec > 0 ? Math.max(1, (int) Math.round(durationSec / 60.0)) : 0;

            Integer avgHr = positiveIntOrNull(act, "averageHR");
            Integer maxHr = positiveIntOrNull(act, "maxHR");
            Double avgSpeedMps = positiveDoubleOrNull(act, "averageSpeed");
            Double avgSpeedKmh = resolveSpeedKmh(avgSpeedMps, distanceKm, durationSec);
            String pace = formatPace(modality, distanceKm, durationSec, avgSpeedMps);
            Double elevationGainM = positiveDoubleOrNull(act, "elevationGain");
            Integer cadence = resolveCadence(act, modality);
            Integer powerWatts = firstPositiveIntOrNull(act, "avgPower", "normPower");
            Integer tss = resolveTss(act, durationMin, avgHr, biometrics);

            Optional<WorkoutSession> existingBySource = workoutRepository.findFirstByAthleteIdAndSyncSource(athleteId, syncSource);
            WorkoutSession session;
            String syncAction;

            if (existingBySource.isPresent()) {
                session = existingBySource.get();
                syncAction = "UPDATED";
                updatedCount++;
            } else {
                Optional<WorkoutSession> matchingPlanned = findMatchingPlannedWorkout(athleteId, activityDate, modality);
                if (matchingPlanned.isPresent()) {
                    session = matchingPlanned.get();
                    syncAction = "MATCHED";
                    matchedCount++;
                } else {
                    session = new WorkoutSession();
                    session.setAthlete(athlete);
                    session.setTitle(title);
                    session.setDate(activityDate);
                    session.setDayOfWeek(PT_DAYS[activityDate.getDayOfWeek().getValue() - 1]);
                    session.setWeekNumber(activityDate.get(WeekFields.ISO.weekOfWeekBasedYear()));
                    session.setModality(modality);
                    session.setSessionType(inferSessionType(durationMin, avgHr, biometrics));
                    session.setBorderIndicatorColor(resolveBorderIndicatorColor(modality));
                    syncAction = "IMPORTED";
                    createdCount++;
                }
            }

            session.setSyncSource(syncSource);
            session.setDeviceName(deviceName != null ? deviceName : "Garmin Connect");
            session.setStatus("COMPLETED");
            if (session.getTitle() == null || session.getTitle().isBlank()) {
                session.setTitle(title);
            }
            if (distanceKm > 0) {
                session.setActualDistanceKm(distanceKm);
            }
            if (durationMin > 0) {
                session.setActualDurationMinutes(durationMin);
            }
            if (durationSec > 0) {
                session.setActualDurationSeconds(durationSec);
            }
            if (pace != null) {
                session.setActualPace(pace);
            }
            if (avgSpeedKmh != null && avgSpeedKmh > 0) {
                session.setActualAvgSpeedKmh(round1(avgSpeedKmh));
            }
            if (avgHr != null) {
                session.setActualHeartRateAvg(avgHr);
            }
            if (maxHr != null) {
                session.setActualHeartRateMax(maxHr);
            }
            if (cadence != null) {
                session.setActualCadence(cadence);
            }
            if (powerWatts != null) {
                session.setActualPowerWatts(powerWatts);
            }
            if (elevationGainM != null) {
                session.setActualElevationGainM(round1(elevationGainM));
            }
            if (tss != null) {
                session.setActualTss(tss);
            }

            WorkoutSession saved = workoutRepository.save(session);
            try {
                personalRecordService.evaluateAndDetectForWorkout(saved);
                workoutRepository.save(saved);
            } catch (Exception ex) {
                log.warn("Falha ao avaliar recordes no treino Garmin {}: {}", activityId, ex.getMessage());
            }

            if (createdCount + matchedCount + updatedCount <= 8
                    && telemetryRepository.findByWorkoutId(saved.getId()).isEmpty()) {
                try {
                    byte[] fitBytes = downloadFitZip(conn, activityId);
                    if (fitBytes != null) {
                        fitDecoderService.decodeAndPersistFitZip(fitBytes, saved, biometrics);
                    }
                } catch (Exception ex) {
                    log.warn("Telemetria FIT opcional indisponível para atividade {}: {}", activityId, ex.getMessage());
                }
            }

            if (syncedSummaries.size() < 8) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("activityId", activityId);
                item.put("workoutId", saved.getId());
                item.put("title", saved.getTitle());
                item.put("date", activityDate.toString());
                item.put("modality", modality);
                item.put("distanceKm", distanceKm);
                item.put("durationMin", durationMin);
                item.put("pace", pace);
                item.put("avgHr", avgHr);
                item.put("action", syncAction);
                syncedSummaries.add(item);
            }
        }

        if (createdCount + matchedCount + updatedCount > 0) {
            try {
                badgeService.evaluateAndGetBadges(athleteId);
            } catch (Exception ex) {
                log.warn("Falha ao recalcular badges após sync Garmin para atleta {}: {}", athleteId, ex.getMessage());
            }
        }

        // Best-effort wellness (resting HR / VO2) without breaking activity sync
        Integer restingHr = fetchTodayRestingHr(bearer);
        if (restingHr != null) {
            conn.setLastRestingHr(restingHr);
        }

        int totalProcessed = createdCount + matchedCount + updatedCount;
        conn.setLastSyncAt(Instant.now());
        conn.setLastSyncStatus("SYNCED");
        conn.setSyncedActivitiesCount((conn.getSyncedActivitiesCount() != null ? conn.getSyncedActivitiesCount() : 0) + createdCount + matchedCount);
        if (latestDevice != null) {
            conn.setLastDeviceName(latestDevice);
        }
        conn.setLastSyncMessage(String.format(
                "Sincronização concluída: %d novo(s), %d pareado(s) com planejado, %d atualizado(s).",
                createdCount, matchedCount, updatedCount
        ));
        try {
            conn.setLastSyncedSummaryJson(objectMapper.writeValueAsString(syncedSummaries));
        } catch (Exception ignored) {
            // ignore serialization failure
        }
        connectionRepository.save(conn);

        return toStatusDto(conn, createdCount, matchedCount, updatedCount, syncedSummaries, totalProcessed);
    }

    @Transactional
    public Map<String, Object> disconnect(Long athleteId) {
        connectionRepository.findByAthleteId(athleteId).ifPresent(connectionRepository::delete);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("connected", false);
        resp.put("lastSyncStatus", "DISCONNECTED");
        resp.put("recentActivities", List.of());
        return resp;
    }

    @Transactional
    public Map<String, Object> ensureTelemetryForWorkout(Long workoutId) {
        Optional<Map<String, Object>> stored = fitDecoderService.getStoredTelemetry(workoutId);
        if (stored.isPresent()) {
            Map<String, Object> dto = new LinkedHashMap<>(stored.get());
            dto.put("available", true);
            return dto;
        }

        WorkoutSession session = workoutRepository.findById(workoutId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Treino não encontrado."));

        String syncSrc = session.getSyncSource();
        if (syncSrc != null && syncSrc.startsWith("Garmin#") && session.getAthlete() != null) {
            try {
                long garminActivityId = Long.parseLong(syncSrc.substring("Garmin#".length()).trim());
                Optional<GarminConnection> connOpt = connectionRepository.findByAthleteId(session.getAthlete().getId());
                if (connOpt.isPresent() && connOpt.get().getApiKey() != null && !connOpt.get().getApiKey().isBlank()) {
                    byte[] fitBytes = downloadFitZip(connOpt.get(), garminActivityId);
                    if (fitBytes != null) {
                        AthleteBiometrics bio = biometricsRepository.findByAthleteId(session.getAthlete().getId()).orElse(null);
                        Map<String, Object> decoded = fitDecoderService.decodeAndPersistFitZip(fitBytes, session, bio);
                        if (decoded != null) {
                            Map<String, Object> dto = new LinkedHashMap<>(decoded);
                            dto.put("available", true);
                            return dto;
                        }
                    }
                }
            } catch (Exception ex) {
                log.warn("Não foi possível carregar telemetria FIT sob demanda para treino {}: {}", workoutId, ex.getMessage());
            }
        }

        Map<String, Object> empty = new LinkedHashMap<>();
        empty.put("workoutId", workoutId);
        empty.put("available", false);
        empty.put("hasGps", false);
        empty.put("series", List.of());
        empty.put("laps", List.of());
        empty.put("zones", List.of());
        return empty;
    }

    private byte[] downloadFitZip(GarminConnection conn, long activityId) {
        try {
            String bearer = getOrRefreshBearerToken(conn);
            String url = GARMIN_BASE_URL + FIT_DOWNLOAD_PATH + activityId;
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(25))
                    .header("Authorization", "Bearer " + bearer)
                    .header("Accept", "*/*")
                    .header("User-Agent", "efra-training/1.0")
                    .GET()
                    .build();

            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() == 401) {
                TokenExchangeResult refreshed = exchangeApiKeyForToken(conn.getApiKey());
                conn.setCachedBearerToken(refreshed.bearerToken());
                conn.setTokenExpiresAt(refreshed.expiresAt());
                connectionRepository.save(conn);

                HttpRequest retry = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(25))
                        .header("Authorization", "Bearer " + refreshed.bearerToken())
                        .header("Accept", "*/*")
                        .header("User-Agent", "efra-training/1.0")
                        .GET()
                        .build();
                resp = httpClient.send(retry, HttpResponse.BodyHandlers.ofByteArray());
            }
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null && resp.body().length > 0) {
                return resp.body();
            }
        } catch (Exception ex) {
            log.warn("Erro ao baixar arquivo FIT da atividade Garmin {}: {}", activityId, ex.getMessage());
        }
        return null;
    }

    private TokenExchangeResult exchangeApiKeyForToken(String apiKey) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(GARMIN_BASE_URL + TOKEN_EXCHANGE_PATH))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "ApiKey " + apiKey.trim())
                    .header("Accept", "application/json, text/plain, */*")
                    .header("User-Agent", "efra-training/1.0")
                    .POST(HttpRequest.BodyPublishers.noBody())
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() == 401 || resp.statusCode() == 403) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Garmin Connect recusou a Personal API Key (HTTP " + resp.statusCode() + "). Verifique se a chave está ativa."
                );
            }
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Erro ao autenticar na Garmin Personal API (HTTP " + resp.statusCode() + ")."
                );
            }

            String token = extractBearerFromBody(resp.body());
            if (token == null || token.isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Garmin retornou resposta vazia ao gerar o Bearer token."
                );
            }
            Instant expiresAt = extractJwtExpiry(token).orElseGet(() -> Instant.now().plus(23, ChronoUnit.HOURS));
            return new TokenExchangeResult(token, expiresAt);
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (Exception ex) {
            log.error("Erro na comunicação com Garmin Personal API token endpoint: {}", ex.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Não foi possível conectar aos servidores da Garmin Connect: " + ex.getMessage()
            );
        }
    }

    private String getOrRefreshBearerToken(GarminConnection conn) {
        Instant threshold = Instant.now().plus(5, ChronoUnit.MINUTES);
        if (conn.getCachedBearerToken() != null
                && !conn.getCachedBearerToken().isBlank()
                && conn.getTokenExpiresAt() != null
                && conn.getTokenExpiresAt().isAfter(threshold)) {
            return conn.getCachedBearerToken();
        }
        TokenExchangeResult exchanged = exchangeApiKeyForToken(conn.getApiKey());
        conn.setCachedBearerToken(exchanged.bearerToken());
        conn.setTokenExpiresAt(exchanged.expiresAt());
        connectionRepository.save(conn);
        return exchanged.bearerToken();
    }

    private HttpResponse<String> callGarminGet(String url, String bearerToken) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(25))
                    .header("Authorization", "Bearer " + bearerToken)
                    .header("Accept", "application/json")
                    .header("User-Agent", "efra-training/1.0")
                    .GET()
                    .build();
            return httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Falha de rede ao consultar Garmin Connect: " + ex.getMessage()
            );
        }
    }

    private String extractBearerFromBody(String body) {
        if (body == null) return null;
        String trimmed = body.trim();
        if (trimmed.isEmpty()) return null;

        if (trimmed.startsWith("{")) {
            try {
                JsonNode node = objectMapper.readTree(trimmed);
                for (String field : List.of("access_token", "token", "jwt", "bearerToken")) {
                    if (node.hasNonNull(field) && !node.get(field).asText().isBlank()) {
                        return node.get(field).asText().trim();
                    }
                }
            } catch (Exception ignored) {
                // fallback to raw text
            }
        }
        if (trimmed.startsWith("\"") && trimmed.endsWith("\"") && trimmed.length() > 2) {
            trimmed = trimmed.substring(1, trimmed.length() - 1).trim();
        }
        return trimmed;
    }

    private Optional<Instant> extractJwtExpiry(String jwt) {
        try {
            String[] parts = jwt.split("\\.");
            if (parts.length < 2) return Optional.empty();
            byte[] decoded = Base64.getUrlDecoder().decode(parts[1]);
            JsonNode payload = objectMapper.readTree(new String(decoded, StandardCharsets.UTF_8));
            if (payload.hasNonNull("exp")) {
                long expSeconds = payload.get("exp").asLong(0L);
                if (expSeconds > 0L) {
                    return Optional.of(Instant.ofEpochSecond(expSeconds));
                }
            }
        } catch (Exception ignored) {
            // fallback to default 23h expiry
        }
        return Optional.empty();
    }

    private List<JsonNode> parseActivitiesArray(String body) {
        if (body == null || body.isBlank()) return List.of();
        try {
            JsonNode root = objectMapper.readTree(body);
            JsonNode arrayNode = root;
            if (root.isObject()) {
                if (root.has("activityList") && root.get("activityList").isArray()) {
                    arrayNode = root.get("activityList");
                } else if (root.has("activities") && root.get("activities").isArray()) {
                    arrayNode = root.get("activities");
                }
            }
            if (!arrayNode.isArray()) return List.of();
            List<JsonNode> list = new ArrayList<>();
            arrayNode.forEach(list::add);
            return list;
        } catch (Exception ex) {
            log.warn("Erro ao interpretar JSON de atividades Garmin: {}", ex.getMessage());
            return List.of();
        }
    }

    private Integer fetchTodayRestingHr(String bearerToken) {
        try {
            String todayStr = LocalDate.now().toString();
            String url = GARMIN_BASE_URL + USER_SUMMARY_DAILY_PATH + "?calendarDate=" + todayStr;
            HttpResponse<String> resp = callGarminGet(url, bearerToken);
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null) {
                JsonNode root = objectMapper.readTree(resp.body());
                Integer rhr = positiveIntOrNull(root, "restingHeartRate");
                if (rhr == null) rhr = positiveIntOrNull(root, "currentDayRestingHeartRate");
                return rhr;
            }
        } catch (Exception ignored) {
            // wellness endpoint is optional
        }
        return null;
    }

    private Optional<WorkoutSession> findMatchingPlannedWorkout(Long athleteId, LocalDate date, String modality) {
        List<WorkoutSession> sameDay = workoutRepository.findByAthleteIdAndDate(athleteId, date);
        String targetGroup = resolveModalityGroup(modality);

        return sameDay.stream()
                .filter(w -> w.getSyncSource() == null || !w.getSyncSource().startsWith("Garmin#"))
                .filter(w -> {
                    String status = w.getStatus() != null ? w.getStatus().toUpperCase() : "PLANNED";
                    return "PLANNED".equals(status) || "MISSED".equals(status) || "PARTIAL".equals(status);
                })
                .filter(w -> targetGroup.equals(resolveModalityGroup(w.getModality())))
                .findFirst();
    }

    private LocalDate parseActivityDate(JsonNode act) {
        for (String field : List.of("startTimeLocal", "startTimeGMT")) {
            String raw = act.path(field).asText(null);
            if (raw != null && raw.length() >= 10) {
                try {
                    if (raw.length() >= 19 && raw.charAt(10) == ' ') {
                        return LocalDateTime.parse(raw.substring(0, 19), DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")).toLocalDate();
                    }
                    return LocalDate.parse(raw.substring(0, 10));
                } catch (Exception ignored) {
                    // try next format
                }
            }
        }
        return null;
    }

    private String mapGarminTypeToModality(String typeKey) {
        if (typeKey == null) return "Run";
        String key = typeKey.toLowerCase(Locale.ROOT).trim();
        return switch (key) {
            case "running", "track_running", "street_running" -> "Run";
            case "treadmill_running", "indoor_running" -> "TreadmillRun";
            case "trail_running" -> "TrailRun";
            case "walking", "casual_walking", "speed_walking" -> "Walk";
            case "hiking", "mountaineering" -> "Hike";
            case "cycling", "road_biking", "bmx", "cyclocross" -> "Ride";
            case "indoor_cycling", "virtual_ride" -> "VirtualRide";
            case "mountain_biking" -> "MountainBikeRide";
            case "gravel_cycling" -> "GravelRide";
            case "e_bike_fitness", "e_bike_mountain" -> "EBikeRide";
            case "lap_swimming", "pool_swimming", "swimming" -> "PoolSwim";
            case "open_water_swimming" -> "OpenWaterSwim";
            case "strength_training", "indoor_rowing" -> "WeightTraining";
            case "indoor_cardio", "elliptical", "stair_climbing" -> "Cardio";
            case "hiit" -> "HIIT";
            case "yoga" -> "Yoga";
            case "pilates" -> "Pilates";
            case "multi_sport", "triathlon" -> "Triathlon";
            default -> key.contains("run") ? "Run"
                    : (key.contains("cycl") || key.contains("bik")) ? "Ride"
                    : key.contains("swim") ? "PoolSwim"
                    : "Cardio";
        };
    }

    private String resolveModalityGroup(String modality) {
        if (modality == null) return "OTHER";
        return switch (modality.toUpperCase(Locale.ROOT)) {
            case "RUN", "TREADMILLRUN", "TRAILRUN", "WALK", "HIKE", "CORRIDA" -> "RUN_WALK";
            case "RIDE", "VIRTUALRIDE", "MOUNTAINBIKERIDE", "GRAVELRIDE", "EBIKERIDE", "CICLISMO" -> "CYCLING";
            case "POOLSWIM", "OPENWATERSWIM", "NATACAO" -> "SWIMMING";
            case "WEIGHTTRAINING", "CARDIO", "HIIT", "YOGA", "PILATES", "CROSSFIT", "MUSCULACAO", "MOBILIDADE" -> "GYM_STRENGTH";
            case "TRIATHLON", "MULTISPORT", "TRANSICAO" -> "MULTISPORT";
            default -> "OTHER";
        };
    }

    private String resolveBorderIndicatorColor(String modality) {
        return switch (resolveModalityGroup(modality)) {
            case "RUN_WALK" -> "CORAL";
            case "CYCLING", "MULTISPORT" -> "LIME";
            case "SWIMMING" -> "CYAN";
            case "GYM_STRENGTH" -> "AMBER";
            default -> "LIME";
        };
    }

    private String buildActivityTitle(String garminName, String modality, String typeKey) {
        if (garminName != null && !garminName.isBlank() && !"Untitled".equalsIgnoreCase(garminName.trim())) {
            String trimmed = garminName.trim();
            return trimmed.length() > 200 ? trimmed.substring(0, 200) : trimmed;
        }
        return switch (modality) {
            case "Run" -> "Corrida Garmin";
            case "TreadmillRun" -> "Corrida na Esteira Garmin";
            case "TrailRun" -> "Trail Run Garmin";
            case "Ride" -> "Ciclismo Estrada Garmin";
            case "VirtualRide" -> "Rolo / Indoor Garmin";
            case "MountainBikeRide" -> "MTB Garmin";
            case "PoolSwim" -> "Natação Piscina Garmin";
            case "OpenWaterSwim" -> "Águas Abertas Garmin";
            case "WeightTraining" -> "Força / Musculação Garmin";
            default -> "Treino Garmin (" + (typeKey != null ? typeKey : modality) + ")";
        };
    }

    private String extractDeviceName(List<JsonNode> activities) {
        for (JsonNode act : activities) {
            String d = resolveActivityDeviceName(act);
            if (d != null) return d;
        }
        return null;
    }

    private String resolveActivityDeviceName(JsonNode act) {
        if (act.hasNonNull("deviceName") && !act.get("deviceName").asText().isBlank()) {
            return act.get("deviceName").asText().trim();
        }
        String manufacturer = act.path("manufacturer").asText(null);
        if (manufacturer != null && !manufacturer.isBlank()) {
            return manufacturer.trim();
        }
        if (act.hasNonNull("deviceId") && act.get("deviceId").asLong(0L) > 0L) {
            return "Garmin Device #" + act.get("deviceId").asLong();
        }
        return null;
    }

    private String formatPace(String modality, double distanceKm, int durationSec, Double avgSpeedMps) {
        String group = resolveModalityGroup(modality);
        if ("SWIMMING".equals(group)) {
            double distMeters = distanceKm * 1000.0;
            if (distMeters > 50 && durationSec > 0) {
                int secPer100m = (int) Math.round(durationSec / (distMeters / 100.0));
                return String.format("%d:%02d /100m", secPer100m / 60, secPer100m % 60);
            }
            return null;
        }
        if (!"RUN_WALK".equals(group)) {
            return null;
        }
        double secPerKm = 0;
        if (distanceKm > 0.05 && durationSec > 0) {
            secPerKm = durationSec / distanceKm;
        } else if (avgSpeedMps != null && avgSpeedMps > 0.2) {
            secPerKm = 1000.0 / avgSpeedMps;
        }
        if (secPerKm <= 0 || secPerKm > 3600) return null;
        int rounded = (int) Math.round(secPerKm);
        return String.format("%02d:%02d /km", rounded / 60, rounded % 60);
    }

    private Double resolveSpeedKmh(Double avgSpeedMps, double distanceKm, int durationSec) {
        if (avgSpeedMps != null && avgSpeedMps > 0.1) {
            return avgSpeedMps * 3.6;
        }
        if (distanceKm > 0 && durationSec > 0) {
            return distanceKm / (durationSec / 3600.0);
        }
        return null;
    }

    private Integer resolveCadence(JsonNode act, String modality) {
        if ("CYCLING".equals(resolveModalityGroup(modality))) {
            return firstPositiveIntOrNull(act, "averageBikingCadenceInRevPerMinute", "avgBikeCadence");
        }
        Integer runCadence = firstPositiveIntOrNull(act, "averageRunningCadenceInStepsPerMinute", "avgRunCadence");
        return runCadence;
    }

    private Integer resolveTss(JsonNode act, int durationMin, Integer avgHr, AthleteBiometrics bio) {
        Integer explicit = firstPositiveIntOrNull(act, "trainingStressScore", "tss");
        if (explicit != null) return explicit;
        if (durationMin <= 0) return null;

        double intensityFactor = 0.68;
        if (avgHr != null && avgHr > 0) {
            int maxHr = (bio != null && bio.getMaxHeartRate() != null && bio.getMaxHeartRate() > 100) ? bio.getMaxHeartRate() : 185;
            int restHr = (bio != null && bio.getRestingHeartRate() != null && bio.getRestingHeartRate() > 30) ? bio.getRestingHeartRate() : 60;
            double hrReserveRatio = Math.max(0.35, Math.min(1.05, (double) (avgHr - restHr) / Math.max(60, maxHr - restHr)));
            intensityFactor = 0.45 + (hrReserveRatio * 0.60);
        }
        return Math.max(5, (int) Math.round((durationMin / 60.0) * intensityFactor * intensityFactor * 100.0));
    }

    private String inferSessionType(int durationMin, Integer avgHr, AthleteBiometrics bio) {
        int thresholdHr = (bio != null && bio.getLactateThresholdHr() != null) ? bio.getLactateThresholdHr() : 165;
        if (avgHr != null && avgHr >= thresholdHr) return "INTERVALADO_Z5";
        if (durationMin >= 75) return "LONGO";
        if (avgHr != null && avgHr >= thresholdHr - 15) return "TEMPO_RUN";
        return "RODAGEM_Z2";
    }

    private Map<String, Object> toStatusDto(
            GarminConnection conn,
            Integer createdCount,
            Integer matchedCount,
            Integer updatedCount
    ) {
        List<Map<String, Object>> recent = List.of();
        if (conn.getLastSyncedSummaryJson() != null && !conn.getLastSyncedSummaryJson().isBlank()) {
            try {
                recent = objectMapper.readValue(conn.getLastSyncedSummaryJson(), new TypeReference<>() {});
            } catch (Exception ignored) {
                recent = List.of();
            }
        }
        return toStatusDto(conn, createdCount, matchedCount, updatedCount, recent, null);
    }

    private Map<String, Object> toStatusDto(
            GarminConnection conn,
            Integer createdCount,
            Integer matchedCount,
            Integer updatedCount,
            List<Map<String, Object>> recentActivities,
            Integer totalProcessed
    ) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("connected", conn.getApiKey() != null && !conn.getApiKey().isBlank());
        dto.put("maskedKey", maskApiKey(conn.getApiKey()));
        dto.put("connectedAt", conn.getConnectedAt() != null ? conn.getConnectedAt().toString() : null);
        dto.put("lastSyncAt", conn.getLastSyncAt() != null ? conn.getLastSyncAt().toString() : null);
        dto.put("tokenExpiresAt", conn.getTokenExpiresAt() != null ? conn.getTokenExpiresAt().toString() : null);
        dto.put("lastSyncStatus", conn.getLastSyncStatus());
        dto.put("lastSyncMessage", conn.getLastSyncMessage());
        dto.put("syncedActivitiesCount", conn.getSyncedActivitiesCount() != null ? conn.getSyncedActivitiesCount() : 0);
        dto.put("lastDeviceName", conn.getLastDeviceName());
        dto.put("lastRestingHr", conn.getLastRestingHr());
        dto.put("recentActivities", recentActivities != null ? recentActivities : List.of());
        if (createdCount != null) dto.put("createdCount", createdCount);
        if (matchedCount != null) dto.put("matchedCount", matchedCount);
        if (updatedCount != null) dto.put("updatedCount", updatedCount);
        if (totalProcessed != null) dto.put("totalProcessed", totalProcessed);
        return dto;
    }

    private String maskApiKey(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String trimmed = raw.trim();
        if (trimmed.length() <= 14) return "GCDC_••••";
        return trimmed.substring(0, 10) + "••••••••" + trimmed.substring(trimmed.length() - 6);
    }

    private double firstPositiveDouble(double... values) {
        for (double v : values) {
            if (v > 0.0) return v;
        }
        return 0.0;
    }

    private Integer positiveIntOrNull(JsonNode node, String field) {
        if (node.hasNonNull(field)) {
            int val = (int) Math.round(node.get(field).asDouble(0.0));
            return val > 0 ? val : null;
        }
        return null;
    }

    private Integer firstPositiveIntOrNull(JsonNode node, String... fields) {
        for (String f : fields) {
            Integer val = positiveIntOrNull(node, f);
            if (val != null) return val;
        }
        return null;
    }

    private Double positiveDoubleOrNull(JsonNode node, String field) {
        if (node.hasNonNull(field)) {
            double val = node.get(field).asDouble(0.0);
            return val > 0.0 ? val : null;
        }
        return null;
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    private double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
