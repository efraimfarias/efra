package com.efra.training.controller;

import com.efra.training.service.CurrentAthleteService;
import com.efra.training.service.GarminSyncService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/garmin")
@RequiredArgsConstructor
public class GarminController {

    private final GarminSyncService garminSyncService;
    private final CurrentAthleteService currentAthleteService;

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getStatus(@RequestParam(required = false) Long athleteId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(garminSyncService.getStatus(verifiedId));
    }

    @PostMapping("/connect")
    public ResponseEntity<Map<String, Object>> connect(@RequestBody(required = false) Map<String, Object> body) {
        Long reqAthleteId = extractLong(body, "athleteId");
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(reqAthleteId);
        String apiKey = body != null && body.get("apiKey") != null ? String.valueOf(body.get("apiKey")) : null;
        return ResponseEntity.ok(garminSyncService.connectAndVerify(verifiedId, apiKey));
    }

    @PostMapping("/sync")
    public ResponseEntity<Map<String, Object>> sync(@RequestBody(required = false) Map<String, Object> body) {
        Long reqAthleteId = extractLong(body, "athleteId");
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(reqAthleteId);
        Integer daysBack = extractInt(body, "daysBack");
        Integer limit = extractInt(body, "limit");
        return ResponseEntity.ok(garminSyncService.syncActivities(verifiedId, daysBack, limit));
    }

    @DeleteMapping("/disconnect")
    public ResponseEntity<Map<String, Object>> disconnect(@RequestParam(required = false) Long athleteId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(garminSyncService.disconnect(verifiedId));
    }

    private Long extractLong(Map<String, Object> body, String key) {
        if (body == null || body.get(key) == null) return null;
        Object raw = body.get(key);
        if (raw instanceof Number n) return n.longValue();
        try {
            return Long.parseLong(String.valueOf(raw));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Integer extractInt(Map<String, Object> body, String key) {
        if (body == null || body.get(key) == null) return null;
        Object raw = body.get(key);
        if (raw instanceof Number n) return n.intValue();
        try {
            return Integer.parseInt(String.valueOf(raw));
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
