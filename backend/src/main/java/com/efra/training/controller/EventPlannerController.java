package com.efra.training.controller;

import com.efra.training.model.TargetGoal;
import com.efra.training.service.SmartCoachPlannerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"})
public class EventPlannerController {

    private final SmartCoachPlannerService plannerService;

    @GetMapping
    public ResponseEntity<List<TargetGoal>> getEvents(@RequestParam(defaultValue = "1") Long athleteId) {
        return ResponseEntity.ok(plannerService.getAthleteEvents(athleteId));
    }

    @PostMapping("/generate-plan")
    public ResponseEntity<?> generatePlanPreview(@RequestBody Map<String, Object> request) {
        try {
            return ResponseEntity.ok(plannerService.generateEventPlanPreview(request));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/confirm-plan")
    public ResponseEntity<Map<String, Object>> confirmAndSavePlan(@RequestBody Map<String, Object> request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(plannerService.confirmAndSavePlan(request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteEvent(
            @PathVariable Long id,
            @RequestParam(defaultValue = "true") boolean deletePlannedWorkouts) {
        plannerService.deleteEvent(id, deletePlannedWorkouts);
        return ResponseEntity.noContent().build();
    }
}
