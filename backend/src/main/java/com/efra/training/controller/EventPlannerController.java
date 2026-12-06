package com.efra.training.controller;

import com.efra.training.model.TargetGoal;
import com.efra.training.service.CurrentAthleteService;
import com.efra.training.service.SmartCoachPlannerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
public class EventPlannerController {

    private final SmartCoachPlannerService plannerService;
    private final CurrentAthleteService currentAthleteService;

    private Map<String, Object> withVerifiedAthleteId(Map<String, Object> request) {
        Long requestedId = null;
        if (request != null && request.get("athleteId") != null) {
            requestedId = Long.valueOf(String.valueOf(request.get("athleteId")));
        }
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(requestedId);
        Map<String, Object> sanitized = request != null ? new LinkedHashMap<>(request) : new LinkedHashMap<>();
        sanitized.put("athleteId", verifiedId);
        return sanitized;
    }

    @GetMapping
    public ResponseEntity<List<TargetGoal>> getEvents(@RequestParam(required = false) Long athleteId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(plannerService.getAthleteEvents(verifiedId));
    }

    @PostMapping("/generate-plan")
    public ResponseEntity<?> generatePlanPreview(@RequestBody Map<String, Object> request) {
        try {
            return ResponseEntity.ok(plannerService.generateEventPlanPreview(withVerifiedAthleteId(request)));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/confirm-plan")
    public ResponseEntity<Map<String, Object>> confirmAndSavePlan(@RequestBody Map<String, Object> request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(plannerService.confirmAndSavePlan(withVerifiedAthleteId(request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteEvent(
            @PathVariable Long id,
            @RequestParam(defaultValue = "true") boolean deletePlannedWorkouts) {
        currentAthleteService.verifyOwnership(plannerService.getEventOwnerId(id));
        plannerService.deleteEvent(id, deletePlannedWorkouts);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/workouts")
    public ResponseEntity<?> getEventWorkouts(@PathVariable Long id) {
        try {
            currentAthleteService.verifyOwnership(plannerService.getEventOwnerId(id));
            return ResponseEntity.ok(plannerService.getEventWorkoutsDetail(id));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @GetMapping("/{id}/replan-summary")
    public ResponseEntity<?> getReplanSummary(
            @PathVariable Long id,
            @RequestParam(required = false) String fromDate) {
        try {
            currentAthleteService.verifyOwnership(plannerService.getEventOwnerId(id));
            return ResponseEntity.ok(plannerService.getReplanSummary(id, fromDate));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/{id}/replan-preview")
    public ResponseEntity<?> generateReplanPreview(
            @PathVariable Long id,
            @RequestBody Map<String, Object> request) {
        try {
            currentAthleteService.verifyOwnership(plannerService.getEventOwnerId(id));
            return ResponseEntity.ok(plannerService.generateEventReplanPreview(id, request));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/{id}/replan-confirm")
    public ResponseEntity<?> confirmReplan(
            @PathVariable Long id,
            @RequestBody Map<String, Object> request) {
        try {
            currentAthleteService.verifyOwnership(plannerService.getEventOwnerId(id));
            return ResponseEntity.ok(plannerService.confirmEventReplan(id, request));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }
}
