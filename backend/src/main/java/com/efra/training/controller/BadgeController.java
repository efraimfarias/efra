package com.efra.training.controller;

import com.efra.training.service.BadgeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/badges")
@RequiredArgsConstructor
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"})
public class BadgeController {

    private final BadgeService badgeService;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getBadges(@RequestParam(defaultValue = "1") Long athleteId) {
        return ResponseEntity.ok(badgeService.evaluateAndGetBadges(athleteId, false));
    }

    @PostMapping("/evaluate")
    public ResponseEntity<Map<String, Object>> evaluateBadges(@RequestParam(defaultValue = "1") Long athleteId) {
        return ResponseEntity.ok(badgeService.evaluateAndGetBadges(athleteId, true));
    }

    @PostMapping("/manual")
    public ResponseEntity<?> saveManualMark(
            @RequestParam(defaultValue = "1") Long athleteId,
            @RequestBody Map<String, Object> body) {
        try {
            return ResponseEntity.ok(badgeService.saveManualMarkAndGetBadges(athleteId, body));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @DeleteMapping("/record/{recordId}")
    public ResponseEntity<Map<String, Object>> clearManualMark(
            @RequestParam(defaultValue = "1") Long athleteId,
            @PathVariable Long recordId) {
        return ResponseEntity.ok(badgeService.clearManualMarkAndGetBadges(athleteId, recordId));
    }
}
