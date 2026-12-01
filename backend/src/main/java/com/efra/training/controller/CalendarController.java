package com.efra.training.controller;

import com.efra.training.service.CalendarService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/calendar")
@RequiredArgsConstructor
public class CalendarController {

    private final CalendarService calendarService;

    @GetMapping("/weekly")
    public ResponseEntity<Map<String, Object>> getWeeklyCalendar(
            @RequestParam(defaultValue = "1") Long athleteId,
            @RequestParam(defaultValue = "36") Integer week,
            @RequestParam(defaultValue = "2018") Integer year) {
        return ResponseEntity.ok(calendarService.getWeeklyCalendar(athleteId, week, year));
    }

    @GetMapping("/monthly")
    public ResponseEntity<Map<String, Object>> getMonthlyCalendar(
            @RequestParam(defaultValue = "1") Long athleteId,
            @RequestParam(defaultValue = "9") Integer month,
            @RequestParam(defaultValue = "2018") Integer year) {
        return ResponseEntity.ok(calendarService.getMonthlyCalendar(athleteId, month, year));
    }
}
