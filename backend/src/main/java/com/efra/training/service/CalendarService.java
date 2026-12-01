package com.efra.training.service;

import com.efra.training.model.*;
import com.efra.training.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class CalendarService {

    private final WorkoutSessionRepository workoutRepository;
    private final WeeklyDiagnosisRepository diagnosisRepository;
    private final TargetGoalRepository goalRepository;
    private final AthleteRepository athleteRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> getWeeklyCalendar(Long athleteId, Integer weekNumber, Integer year) {
        Athlete athlete = athleteRepository.findById(athleteId)
                .orElseThrow(() -> new RuntimeException("Atleta não encontrado"));
        
        List<WorkoutSession> workouts = workoutRepository.findByAthleteIdAndWeekNumber(athleteId, weekNumber);
        Optional<WeeklyDiagnosis> diagnosisOpt = diagnosisRepository.findByAthleteIdAndWeekNumberAndYear(athleteId, weekNumber, year);

        Map<String, Object> response = new HashMap<>();
        response.put("athlete", athlete);
        response.put("weekNumber", weekNumber);
        response.put("year", year);
        response.put("workouts", workouts);
        response.put("weeklyDiagnosis", diagnosisOpt.orElse(null));
        return response;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getMonthlyCalendar(Long athleteId, Integer month, Integer year) {
        Athlete athlete = athleteRepository.findById(athleteId)
                .orElseThrow(() -> new RuntimeException("Atleta não encontrado"));

        LocalDate start = LocalDate.of(year, month, 1);
        LocalDate end = start.plusMonths(1).minusDays(1);

        List<WorkoutSession> workouts = workoutRepository.findByAthleteIdAndDateBetween(athleteId, start, end);
        List<TargetGoal> goals = goalRepository.findByAthleteIdOrderByTargetDateDesc(athleteId);
        LocalDate today = LocalDate.now();
        for (TargetGoal g : goals) {
            if (g.getTargetDate() != null) {
                long days = Math.max(0, ChronoUnit.DAYS.between(today, g.getTargetDate()));
                g.setDaysRemaining((int) days);
                g.setWeeksRemaining((int) Math.ceil(days / 7.0));
            }
        }

        // Agrupamento de métricas mensais
        double totalVolumeKm = workouts.stream()
                .mapToDouble(w -> w.getActualDistanceKm() != null ? w.getActualDistanceKm() : (w.getPlannedDistanceKm() != null ? w.getPlannedDistanceKm() : 0.0))
                .sum();

        int totalTss = workouts.stream()
                .mapToInt(w -> w.getActualTss() != null ? w.getActualTss() : (w.getPlannedTss() != null ? w.getPlannedTss() : 0))
                .sum();

        Map<String, Object> response = new HashMap<>();
        response.put("athlete", athlete);
        response.put("month", month);
        response.put("year", year);
        response.put("workouts", workouts);
        response.put("targetGoals", goals);
        response.put("totalVolumeKm", totalVolumeKm);
        response.put("totalTss", totalTss);
        response.put("monthlyTargetKm", 550.0);
        response.put("monthlyTargetTss", 2150);
        response.put("fatigueAtl", 68);
        response.put("formTsb", 5);
        return response;
    }
}
