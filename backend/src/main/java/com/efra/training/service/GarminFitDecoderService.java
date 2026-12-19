package com.efra.training.service;

import com.efra.training.model.AthleteBiometrics;
import com.efra.training.model.WorkoutSession;
import com.efra.training.model.WorkoutTelemetry;
import com.efra.training.repository.WorkoutSessionRepository;
import com.efra.training.repository.WorkoutTelemetryRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.garmin.fit.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
@RequiredArgsConstructor
@Slf4j
public class GarminFitDecoderService {

    private static final double SEMICIRCLE_TO_DEG = 180.0 / 2147483648.0;
    private static final int MAX_SAMPLED_POINTS = 320;

    private final WorkoutTelemetryRepository telemetryRepository;
    private final WorkoutSessionRepository workoutRepository;
    private final ObjectMapper objectMapper;

    @Transactional
    public Map<String, Object> decodeAndPersistFitZip(
            byte[] payloadBytes,
            WorkoutSession session,
            AthleteBiometrics biometrics
    ) {
        byte[] fitBytes = extractFitBytes(payloadBytes);
        if (fitBytes == null || fitBytes.length < 14) {
            return null;
        }

        List<Map<String, Object>> rawPoints = new ArrayList<>();
        List<Map<String, Object>> laps = new ArrayList<>();
        long[] zoneSeconds = new long[5];

        int z1Max = (biometrics != null && biometrics.getZ1MaxBpm() != null) ? biometrics.getZ1MaxBpm() : 129;
        int z2Max = (biometrics != null && biometrics.getZ2MaxBpm() != null) ? biometrics.getZ2MaxBpm() : 144;
        int z3Max = (biometrics != null && biometrics.getZ3MaxBpm() != null) ? biometrics.getZ3MaxBpm() : 159;
        int z4Max = (biometrics != null && biometrics.getZ4MaxBpm() != null) ? biometrics.getZ4MaxBpm() : 171;
        int z5Max = (biometrics != null && biometrics.getZ5MaxBpm() != null) ? biometrics.getZ5MaxBpm() : 190;

        boolean isRunningModality = isRunningModality(session.getModality());
        final long[] firstTimestampSec = {-1L};
        final long[] prevTimestampSec = {-1L};
        final boolean[] hasGps = {false};

        Decode decode = new Decode();
        MesgBroadcaster broadcaster = new MesgBroadcaster(decode);

        broadcaster.addListener((RecordMesgListener) mesg -> {
            long tsSec = mesg.getTimestamp() != null ? mesg.getTimestamp().getTimestamp() : -1L;
            if (tsSec >= 0 && firstTimestampSec[0] < 0) {
                firstTimestampSec[0] = tsSec;
            }
            int elapsedSec = (tsSec >= 0 && firstTimestampSec[0] >= 0) ? (int) Math.max(0L, tsSec - firstTimestampSec[0]) : rawPoints.size();

            long dtSec = 1L;
            if (tsSec >= 0 && prevTimestampSec[0] >= 0) {
                dtSec = Math.max(1L, Math.min(10L, tsSec - prevTimestampSec[0]));
            }
            if (tsSec >= 0) {
                prevTimestampSec[0] = tsSec;
            }

            Short hrShort = mesg.getHeartRate();
            Integer hr = (hrShort != null && hrShort > 25 && hrShort < 250) ? hrShort.intValue() : null;
            if (hr != null) {
                if (hr <= z1Max) zoneSeconds[0] += dtSec;
                else if (hr <= z2Max) zoneSeconds[1] += dtSec;
                else if (hr <= z3Max) zoneSeconds[2] += dtSec;
                else if (hr <= z4Max) zoneSeconds[3] += dtSec;
                else zoneSeconds[4] += dtSec;
            }

            Double lat = null;
            Double lng = null;
            Integer latSemi = mesg.getPositionLat();
            Integer lngSemi = mesg.getPositionLong();
            if (latSemi != null && lngSemi != null
                    && !latSemi.equals(Integer.MAX_VALUE)
                    && !lngSemi.equals(Integer.MAX_VALUE)) {
                double candLat = round6(latSemi * SEMICIRCLE_TO_DEG);
                double candLng = round6(lngSemi * SEMICIRCLE_TO_DEG);
                if (Math.abs(candLat) <= 90.0 && Math.abs(candLng) <= 180.0 && (Math.abs(candLat) > 0.0001 || Math.abs(candLng) > 0.0001)) {
                    lat = candLat;
                    lng = candLng;
                    hasGps[0] = true;
                }
            }

            Float altRaw = mesg.getEnhancedAltitude() != null ? mesg.getEnhancedAltitude() : mesg.getAltitude();
            Double alt = (altRaw != null && !Float.isNaN(altRaw) && altRaw > -500f && altRaw < 9000f) ? round1(altRaw) : null;

            Float spdRaw = mesg.getEnhancedSpeed() != null ? mesg.getEnhancedSpeed() : mesg.getSpeed();
            Double spd = (spdRaw != null && !Float.isNaN(spdRaw) && spdRaw >= 0f && spdRaw < 50f) ? round2(spdRaw) : null;

            Float distRaw = mesg.getDistance();
            Double distKm = (distRaw != null && !Float.isNaN(distRaw) && distRaw >= 0f) ? round3(distRaw / 1000.0) : null;

            Short cadShort = mesg.getCadence();
            Integer cad = null;
            if (cadShort != null && cadShort > 0 && cadShort < 254) {
                int rawCad = cadShort.intValue();
                if (isRunningModality && rawCad < 125) {
                    rawCad = rawCad * 2;
                }
                cad = rawCad;
            }

            Integer pwr = (mesg.getPower() != null && mesg.getPower() >= 0 && mesg.getPower() < 3000) ? mesg.getPower() : null;
            Byte tempByte = mesg.getTemperature();
            Integer temp = (tempByte != null && tempByte != Byte.MAX_VALUE) ? tempByte.intValue() : null;

            Map<String, Object> pt = new LinkedHashMap<>();
            pt.put("t", elapsedSec);
            if (distKm != null) pt.put("d", distKm);
            if (hr != null) pt.put("hr", hr);
            if (spd != null) pt.put("spd", spd);
            if (alt != null) pt.put("alt", alt);
            if (cad != null) pt.put("cad", cad);
            if (pwr != null) pt.put("pwr", pwr);
            if (temp != null) pt.put("temp", temp);
            if (lat != null && lng != null) {
                pt.put("lat", lat);
                pt.put("lng", lng);
            }
            rawPoints.add(pt);
        });

        broadcaster.addListener((LapMesgListener) lap -> {
            int lapIdx = laps.size() + 1;
            Float lapDist = lap.getTotalDistance();
            Float lapTime = lap.getTotalTimerTime() != null ? lap.getTotalTimerTime() : lap.getTotalElapsedTime();
            if ((lapDist == null || lapDist <= 0f) && (lapTime == null || lapTime <= 0f)) {
                return;
            }
            double distKm = lapDist != null ? round2(lapDist / 1000.0) : 0.0;
            int durSec = lapTime != null ? Math.round(lapTime) : 0;
            Float avgSpdRaw = lap.getEnhancedAvgSpeed() != null ? lap.getEnhancedAvgSpeed() : lap.getAvgSpeed();
            double avgSpd = (avgSpdRaw != null && !Float.isNaN(avgSpdRaw) && avgSpdRaw > 0f)
                    ? round2(avgSpdRaw)
                    : (distKm > 0 && durSec > 0 ? round2((distKm * 1000.0) / durSec) : 0.0);

            Short avgHr = (lap.getAvgHeartRate() != null && lap.getAvgHeartRate() < 250) ? lap.getAvgHeartRate() : null;
            Short maxHr = (lap.getMaxHeartRate() != null && lap.getMaxHeartRate() < 250) ? lap.getMaxHeartRate() : null;
            Integer ascent = (lap.getTotalAscent() != null && lap.getTotalAscent() >= 0 && lap.getTotalAscent() < 20000) ? lap.getTotalAscent() : null;
            Short avgCadRaw = lap.getAvgCadence();
            Integer avgCad = null;
            if (avgCadRaw != null && avgCadRaw > 0 && avgCadRaw < 254) {
                int c = avgCadRaw.intValue();
                if (isRunningModality && c < 125) c *= 2;
                avgCad = c;
            }
            Integer avgPwr = (lap.getAvgPower() != null && lap.getAvgPower() > 0 && lap.getAvgPower() < 3000) ? lap.getAvgPower() : null;

            Map<String, Object> lapMap = new LinkedHashMap<>();
            lapMap.put("lap", lapIdx);
            lapMap.put("distanceKm", distKm);
            lapMap.put("durationSec", durSec);
            if (avgSpd > 0) lapMap.put("avgSpeedMps", avgSpd);
            if (avgHr != null) lapMap.put("avgHr", avgHr.intValue());
            if (maxHr != null) lapMap.put("maxHr", maxHr.intValue());
            if (ascent != null) lapMap.put("ascentM", ascent);
            if (avgCad != null) lapMap.put("avgCadence", avgCad);
            if (avgPwr != null) lapMap.put("avgPower", avgPwr);
            laps.add(lapMap);
        });

        try {
            decode.read(new ByteArrayInputStream(fitBytes), broadcaster, broadcaster);
        } catch (Exception ex) {
            log.warn("Erro ao decodificar FIT para workout {}: {}", session.getId(), ex.getMessage());
            if (rawPoints.isEmpty() && laps.isEmpty()) {
                return null;
            }
        }

        List<Map<String, Object>> sampled = downsample(rawPoints, MAX_SAMPLED_POINTS);
        List<Map<String, Object>> zones = buildZonesList(zoneSeconds, z1Max, z2Max, z3Max, z4Max, z5Max);

        // Atualiza segundos reais por zona no WorkoutSession se houve leitura de FC
        long totalZoneSec = Arrays.stream(zoneSeconds).sum();
        if (totalZoneSec > 0) {
            session.setZ1SecondsActual((int) zoneSeconds[0]);
            session.setZ2SecondsActual((int) zoneSeconds[1]);
            session.setZ3SecondsActual((int) zoneSeconds[2]);
            session.setZ4SecondsActual((int) zoneSeconds[3]);
            session.setZ5SecondsActual((int) zoneSeconds[4]);
            workoutRepository.save(session);
        }

        WorkoutTelemetry telemetry = telemetryRepository.findByWorkoutId(session.getId())
                .orElseGet(() -> WorkoutTelemetry.builder().workout(session).build());

        telemetry.setSource("GARMIN_FIT");
        telemetry.setRawPointCount(rawPoints.size());
        telemetry.setSampledPointCount(sampled.size());
        telemetry.setHasGps(hasGps[0]);
        telemetry.setUpdatedAt(Instant.now());
        try {
            telemetry.setSeriesJson(objectMapper.writeValueAsString(sampled));
            telemetry.setLapsJson(objectMapper.writeValueAsString(laps));
            telemetry.setZonesJson(objectMapper.writeValueAsString(zones));
        } catch (Exception ex) {
            log.error("Erro ao serializar telemetria FIT do treino {}: {}", session.getId(), ex.getMessage());
            return null;
        }
        telemetryRepository.save(telemetry);

        return toDto(session.getId(), telemetry, sampled, laps, zones);
    }

    @Transactional(readOnly = true)
    public Optional<Map<String, Object>> getStoredTelemetry(Long workoutId) {
        return telemetryRepository.findByWorkoutId(workoutId).map(t -> {
            List<Map<String, Object>> series = parseListSafe(t.getSeriesJson());
            List<Map<String, Object>> laps = parseListSafe(t.getLapsJson());
            List<Map<String, Object>> zones = parseListSafe(t.getZonesJson());
            return toDto(workoutId, t, series, laps, zones);
        });
    }

    private Map<String, Object> toDto(
            Long workoutId,
            WorkoutTelemetry t,
            List<Map<String, Object>> series,
            List<Map<String, Object>> laps,
            List<Map<String, Object>> zones
    ) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("workoutId", workoutId);
        dto.put("source", t.getSource());
        dto.put("hasGps", Boolean.TRUE.equals(t.getHasGps()));
        dto.put("rawPointCount", t.getRawPointCount());
        dto.put("sampledPointCount", t.getSampledPointCount());
        dto.put("updatedAt", t.getUpdatedAt() != null ? t.getUpdatedAt().toString() : null);
        dto.put("series", series);
        dto.put("laps", laps);
        dto.put("zones", zones);
        return dto;
    }

    private List<Map<String, Object>> buildZonesList(long[] sec, int z1Max, int z2Max, int z3Max, int z4Max, int z5Max) {
        long total = Math.max(1L, Arrays.stream(sec).sum());
        String[] labels = {
                "Z1 - Recuperação Ativa (< " + (z1Max + 1) + " bpm)",
                "Z2 - Base Aeróbia (" + (z1Max + 1) + " - " + z2Max + " bpm)",
                "Z3 - Ritmo Tempo (" + (z2Max + 1) + " - " + z3Max + " bpm)",
                "Z4 - Limiar de Lactato (" + (z3Max + 1) + " - " + z4Max + " bpm)",
                "Z5 - VO2 Máximo (> " + z4Max + " bpm)"
        };
        String[] codes = {"Z1", "Z2", "Z3", "Z4", "Z5"};
        List<Map<String, Object>> list = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("zone", codes[i]);
            m.put("label", labels[i]);
            m.put("seconds", sec[i]);
            m.put("percent", Math.round((sec[i] * 100.0) / total));
            list.add(m);
        }
        return list;
    }

    private List<Map<String, Object>> downsample(List<Map<String, Object>> points, int maxPoints) {
        if (points.size() <= maxPoints) return points;
        List<Map<String, Object>> sampled = new ArrayList<>(maxPoints);
        double step = (double) (points.size() - 1) / (maxPoints - 1);
        for (int i = 0; i < maxPoints; i++) {
            int idx = Math.min(points.size() - 1, (int) Math.round(i * step));
            sampled.add(points.get(idx));
        }
        return sampled;
    }

    private byte[] extractFitBytes(byte[] raw) {
        if (raw == null || raw.length < 4) return null;
        // ZIP signature: PK\x03\x04
        if (raw[0] == 0x50 && raw[1] == 0x4B) {
            try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(raw))) {
                ZipEntry entry;
                while ((entry = zis.getNextEntry()) != null) {
                    if (!entry.isDirectory() && entry.getName().toLowerCase(Locale.ROOT).endsWith(".fit")) {
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = zis.read(buf)) > 0) {
                            baos.write(buf, 0, n);
                        }
                        return baos.toByteArray();
                    }
                }
            } catch (Exception ex) {
                log.warn("Falha ao descompactar ZIP do arquivo FIT: {}", ex.getMessage());
                return null;
            }
        }
        return raw;
    }

    private List<Map<String, Object>> parseListSafe(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private boolean isRunningModality(String modality) {
        if (modality == null) return false;
        String upper = modality.toUpperCase(Locale.ROOT);
        return upper.contains("RUN") || upper.equals("CORRIDA") || upper.equals("WALK") || upper.equals("HIKE");
    }

    private double round1(double v) { return Math.round(v * 10.0) / 10.0; }
    private double round2(double v) { return Math.round(v * 100.0) / 100.0; }
    private double round3(double v) { return Math.round(v * 1000.0) / 1000.0; }
    private double round6(double v) { return Math.round(v * 1000000.0) / 1000000.0; }
}
