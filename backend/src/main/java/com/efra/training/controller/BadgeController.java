package com.efra.training.controller;

import com.efra.training.service.BadgeService;
import com.efra.training.service.CurrentAthleteService;
import com.efra.training.service.PersonalRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/badges")
@RequiredArgsConstructor
public class BadgeController {

    private final BadgeService badgeService;
    private final CurrentAthleteService currentAthleteService;
    private final PersonalRecordService personalRecordService;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getBadges(@RequestParam(required = false) Long athleteId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(badgeService.evaluateAndGetBadges(verifiedId, false));
    }

    @PostMapping("/evaluate")
    public ResponseEntity<Map<String, Object>> evaluateBadges(@RequestParam(required = false) Long athleteId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(badgeService.evaluateAndGetBadges(verifiedId, true));
    }

    @PostMapping("/manual")
    public ResponseEntity<?> saveManualMark(
            @RequestParam(required = false) Long athleteId,
            @RequestBody Map<String, Object> body) {
        try {
            Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
            return ResponseEntity.ok(badgeService.saveManualMarkAndGetBadges(verifiedId, body));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @DeleteMapping("/record/{recordId}")
    public ResponseEntity<Map<String, Object>> clearManualMark(
            @RequestParam(required = false) Long athleteId,
            @PathVariable Long recordId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        currentAthleteService.verifyOwnership(personalRecordService.getRecordOwnerId(recordId));
        return ResponseEntity.ok(badgeService.clearManualMarkAndGetBadges(verifiedId, recordId));
    }
}
