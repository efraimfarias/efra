package com.efra.training.controller;

import com.efra.training.model.WorkoutSession;
import com.efra.training.service.CurrentAthleteService;
import com.efra.training.service.GarminSyncService;
import com.efra.training.service.WorkoutService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

@RestController
@RequestMapping("/api/workouts")
@RequiredArgsConstructor
public class WorkoutController {

    private final WorkoutService workoutService;
    private final CurrentAthleteService currentAthleteService;
    private final GarminSyncService garminSyncService;

    private void verifyWorkoutOwnership(Long workoutId) {
        WorkoutSession existing = workoutService.getWorkoutById(workoutId);
        currentAthleteService.verifyOwnership(existing.getAthlete() != null ? existing.getAthlete().getId() : null);
    }

   //  Resolvido conflito de caminhos: Isolado com sub-rota específica
    @GetMapping("/calendar/weekly")
    public ResponseEntity<List<Map<String, Object>>> getWeeklyCalendar(
            @RequestParam(required = false) Long athleteId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate) {

        Long verifiedAthleteId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        LocalDate monday = (startDate != null) ? startDate : LocalDate.now().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate sunday = monday.plusDays(6);

        // 💡 Ajustado para chamar o método exato do seu service pronto
        List<WorkoutSession> dbSessions = workoutService.getWorkoutsByDateRange(verifiedAthleteId, monday, sunday);

        Map<LocalDate, List<WorkoutSession>> groupedByDate = new HashMap<>();
        for (WorkoutSession session : dbSessions) {
            groupedByDate.computeIfAbsent(session.getDate(), k -> new ArrayList<>()).add(session);
        }

        String[] dayNames = {"SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"};
        String[] dayIds = {"seg", "ter", "qua", "qui", "sex", "sab", "dom"};

        List<Map<String, Object>> calendarGrid = new ArrayList<>();

        for (int i = 0; i < 7; i++) {
            LocalDate currentDay = monday.plusDays(i);
            Map<String, Object> dayMap = new HashMap<>();
            
            dayMap.put("id", dayIds[i]);
            dayMap.put("dateNum", String.valueOf(currentDay.getDayOfMonth()));
            dayMap.put("month", currentDay.getMonth().name().substring(0, 3));
            dayMap.put("dayName", dayNames[i]);
            dayMap.put("isToday", currentDay.equals(LocalDate.now()));
            dayMap.put("badge", currentDay.equals(LocalDate.now()) ? "HOJE" : null);
            
            List<WorkoutSession> sessions = groupedByDate.getOrDefault(currentDay, Collections.emptyList());
            List<Map<String, Object>> frontendWorkouts = new ArrayList<>();

            for (WorkoutSession session : sessions) {
                Map<String, Object> wMap = new HashMap<>();
                wMap.put("id", session.getId());
                wMap.put("title", session.getTitle());
                wMap.put("modality", session.getModality());
                wMap.put("status", session.getStatus());
                
                String border = "border-l-4 border-l-slate-300";
                if ("LIME".equals(session.getBorderIndicatorColor())) border = "border-l-4 border-l-[#84CC16]";
                if ("CYAN".equals(session.getBorderIndicatorColor())) border = "border-l-4 border-l-[#06B6D4]";
                if ("AMBER".equals(session.getBorderIndicatorColor())) border = "border-l-4 border-l-[#F59E0B]";
                if ("CORAL".equals(session.getBorderIndicatorColor())) border = "border-l-4 border-l-[#F43F5E]";
                wMap.put("border", border);

                if (session.getActualDistanceKm() != null) {
                    wMap.put("distance", session.getActualDistanceKm() + " km");
                } else if (session.getPlannedDistanceKm() != null) {
                    wMap.put("distance", session.getPlannedDistanceKm() + " km");
                }

                if (session.getActualDurationMinutes() != null) {
                    wMap.put("duration", session.getActualDurationMinutes() + "m");
                } else if (session.getPlannedDurationMinutes() != null) {
                    wMap.put("duration", session.getPlannedDurationMinutes() + "m");
                }

                wMap.put("pace", session.getActualPace() != null ? session.getActualPace() : session.getPlannedPace());
                wMap.put("powerWatts", session.getActualHeartRateAvg() != null ? session.getActualHeartRateAvg() + " bpm" : null);
                wMap.put("heartRate", session.getActualHeartRateAvg());
                wMap.put("rpe", session.getActualRpe());
                wMap.put("sessionType", session.getSessionType());
                wMap.put("date", session.getDate() != null ? session.getDate().toString() : null);
                wMap.put("dayOfWeek", session.getDayOfWeek());
                wMap.put("plannedDistanceKm", session.getPlannedDistanceKm());
                wMap.put("plannedDurationMinutes", session.getPlannedDurationMinutes());
                wMap.put("plannedPace", session.getPlannedPace());
                wMap.put("plannedHeartRateZone", session.getPlannedHeartRateZone());
                wMap.put("plannedHeartRateBpm", session.getPlannedHeartRateBpm());
                wMap.put("plannedTss", session.getPlannedTss());
                wMap.put("plannedBorgScale", session.getPlannedBorgScale());

                wMap.put("actualDistanceKm", session.getActualDistanceKm());
                wMap.put("actualDurationMinutes", session.getActualDurationMinutes());
                wMap.put("actualPace", session.getActualPace());
                wMap.put("actualHeartRateAvg", session.getActualHeartRateAvg());
                wMap.put("actualTss", session.getActualTss());

                wMap.put("stage1Title", session.getStage1Title());
                wMap.put("stage1Desc", session.getStage1Desc());
                wMap.put("stage2Title", session.getStage2Title());
                wMap.put("stage2Desc", session.getStage2Desc());
                wMap.put("stage3Title", session.getStage3Title());
                wMap.put("stage3Desc", session.getStage3Desc());
                wMap.put("athleteFeedbackNotes", session.getAthleteFeedbackNotes());
                wMap.put("feedbackRating", session.getFeedbackRating());

                wMap.put("plannedElevationGainM", session.getPlannedElevationGainM());
                wMap.put("actualElevationGainM", session.getActualElevationGainM());
                wMap.put("plannedAvgSpeedKmh", session.getPlannedAvgSpeedKmh());
                wMap.put("actualAvgSpeedKmh", session.getActualAvgSpeedKmh());
                wMap.put("plannedPowerWatts", session.getPlannedPowerWatts());
                wMap.put("actualPowerWatts", session.getActualPowerWatts());
                wMap.put("plannedFtpPercent", session.getPlannedFtpPercent());
                wMap.put("poolLengthMeters", session.getPoolLengthMeters());
                wMap.put("swimStroke", session.getSwimStroke());
                wMap.put("strengthBlocksJson", session.getStrengthBlocksJson());
                wMap.put("multisportSegmentsJson", session.getMultisportSegmentsJson());
                wMap.put("brokenRecordsJson", session.getBrokenRecordsJson());
                wMap.put("targetGoalId", session.getTargetGoalId());

                frontendWorkouts.add(wMap);
            }

            dayMap.put("workouts", frontendWorkouts);
            calendarGrid.add(dayMap);
        }

        return ResponseEntity.ok(calendarGrid);
    }

    // 📋 Mantém as rotas originais da sua aplicação intactas
    @GetMapping
    public ResponseEntity<List<WorkoutSession>> getWorkouts(@RequestParam(required = false) Long athleteId) {
        Long verifiedAthleteId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(workoutService.getWorkouts(verifiedAthleteId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<WorkoutSession> getWorkoutById(@PathVariable Long id) {
        verifyWorkoutOwnership(id);
        return ResponseEntity.ok(workoutService.getWorkoutById(id));
    }

    @GetMapping("/{id}/telemetry")
    public ResponseEntity<Map<String, Object>> getWorkoutTelemetry(@PathVariable Long id) {
        verifyWorkoutOwnership(id);
        return ResponseEntity.ok(garminSyncService.ensureTelemetryForWorkout(id));
    }

    @PostMapping
    public ResponseEntity<WorkoutSession> createWorkout(
            @RequestParam(required = false) Long athleteId,
            @RequestBody WorkoutSession session) {
        Long verifiedAthleteId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.status(HttpStatus.CREATED).body(workoutService.createWorkout(verifiedAthleteId, session));
    }

    @PutMapping("/{id}")
    public ResponseEntity<WorkoutSession> updateWorkout(
            @PathVariable Long id,
            @RequestBody WorkoutSession session) {
        verifyWorkoutOwnership(id);
        return ResponseEntity.ok(workoutService.updateWorkout(id, session));
    }

    @PatchMapping("/{id}/move")
    public ResponseEntity<WorkoutSession> moveWorkout(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        verifyWorkoutOwnership(id);
        String dateStr = body != null ? body.get("date") : null;
        if (dateStr == null || dateStr.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        LocalDate newDate = LocalDate.parse(dateStr.trim());
        return ResponseEntity.ok(workoutService.moveWorkoutDate(id, newDate));
    }

    @PostMapping("/{id}/complete-as-planned")
    public ResponseEntity<WorkoutSession> completeAsPlanned(@PathVariable Long id) {
        verifyWorkoutOwnership(id);
        return ResponseEntity.ok(workoutService.completeAsPlanned(id));
    }

    @PostMapping("/{id}/mark-missed")
    public ResponseEntity<WorkoutSession> markAsMissed(@PathVariable Long id) {
        verifyWorkoutOwnership(id);
        return ResponseEntity.ok(workoutService.markAsMissed(id));
    }

    @PatchMapping("/{id}/feedback")
    public ResponseEntity<?> updateFeedback(
            @PathVariable Long id,
            @RequestBody Map<String, Integer> body) {
        verifyWorkoutOwnership(id);
        Integer rating = body != null ? body.get("feedbackRating") : null;
        if (rating == null || rating < 1 || rating > 5) {
            return ResponseEntity.badRequest().body(Map.of("message", "feedbackRating deve estar entre 1 e 5"));
        }
        return ResponseEntity.ok(workoutService.updateFeedbackRating(id, rating));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteWorkout(@PathVariable Long id) {
        verifyWorkoutOwnership(id);
        workoutService.deleteWorkout(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/auto-adjust")
    public ResponseEntity<WorkoutSession> applyAutoAdjust(@PathVariable Long id) {
        verifyWorkoutOwnership(id);
        return ResponseEntity.ok(workoutService.applySmartAdjustment(id));
    }
}
