package com.efra.training.controller;

import com.efra.training.service.CalendarService;
import com.efra.training.service.CurrentAthleteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/calendar")
@RequiredArgsConstructor
public class CalendarController {

    private final CalendarService calendarService;
    private final CurrentAthleteService currentAthleteService;

    @GetMapping("/weekly")
    public ResponseEntity<Map<String, Object>> getWeeklyCalendar(
            @RequestParam(required = false) Long athleteId,
            @RequestParam(defaultValue = "36") Integer week,
            @RequestParam(defaultValue = "2018") Integer year) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(calendarService.getWeeklyCalendar(verifiedId, week, year));
    }

    @GetMapping("/monthly")
    public ResponseEntity<Map<String, Object>> getMonthlyCalendar(
            @RequestParam(required = false) Long athleteId,
            @RequestParam(defaultValue = "9") Integer month,
            @RequestParam(defaultValue = "2018") Integer year) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(calendarService.getMonthlyCalendar(verifiedId, month, year));
    }

    @GetMapping("/load-metrics")
    public ResponseEntity<Map<String, Object>> getLoadMetrics(
            @RequestParam(required = false) Long athleteId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(calendarService.computeLoadMetrics(verifiedId, java.time.LocalDate.now()));
    }
}
