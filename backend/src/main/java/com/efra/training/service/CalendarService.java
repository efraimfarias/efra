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

        // Agrupamento real de métricas mensais
        double totalVolumeKm = workouts.stream()
                .mapToDouble(w -> w.getActualDistanceKm() != null ? w.getActualDistanceKm() : (w.getPlannedDistanceKm() != null ? w.getPlannedDistanceKm() : 0.0))
                .sum();

        int totalTss = workouts.stream()
                .mapToInt(w -> w.getActualTss() != null ? w.getActualTss() : (w.getPlannedTss() != null ? w.getPlannedTss() : 0))
                .sum();

        double plannedMonthKm = workouts.stream()
                .mapToDouble(w -> w.getPlannedDistanceKm() != null ? w.getPlannedDistanceKm() : 0.0)
                .sum();
        int plannedMonthTss = workouts.stream()
                .mapToInt(w -> w.getPlannedTss() != null ? w.getPlannedTss() : 0)
                .sum();

        LocalDate loadRefDate = end.isBefore(today) ? end : today;
        Map<String, Object> loadMetrics = computeLoadMetrics(athleteId, loadRefDate);

        TargetGoal primaryGoal = goals.stream()
                .filter(g -> g.getTargetDate() != null && !g.getTargetDate().isBefore(today))
                .min(Comparator.comparing(TargetGoal::getTargetDate))
                .orElse(goals.isEmpty() ? null : goals.get(0));

        Map<String, Object> macrocycleTimeline = null;
        if (primaryGoal != null && primaryGoal.getTargetDate() != null) {
            LocalDate macroStart = primaryGoal.getMacroStartDate();
            if (macroStart == null) {
                List<WorkoutSession> linked = workoutRepository.findByTargetGoalId(primaryGoal.getId());
                macroStart = linked.stream()
                        .map(WorkoutSession::getDate)
                        .filter(Objects::nonNull)
                        .min(LocalDate::compareTo)
                        .orElse(primaryGoal.getTargetDate().minusWeeks(Math.max(4, primaryGoal.getWeeksRemaining() != null ? primaryGoal.getWeeksRemaining() : 6)));
            }
            int transWeeks = primaryGoal.getTransitionWeeks() != null ? primaryGoal.getTransitionWeeks() : 1;
            String model = primaryGoal.getPeriodizationModel() != null ? primaryGoal.getPeriodizationModel() : "LINEAR";
            LocalDate timelineRef = (year == today.getYear() && month == today.getMonthValue()) ? today : start.plusDays(14);
            macrocycleTimeline = PeriodizationSupport.buildMacrocycleTimeline(
                    macroStart, primaryGoal.getTargetDate(), transWeeks, model, timelineRef
            );
            macrocycleTimeline.put("eventTitle", primaryGoal.getTitle());
            macrocycleTimeline.put("eventId", primaryGoal.getId());
        }

        Map<String, Object> response = new HashMap<>();
        response.put("athlete", athlete);
        response.put("month", month);
        response.put("year", year);
        response.put("workouts", workouts);
        response.put("targetGoals", goals);
        response.put("totalVolumeKm", totalVolumeKm);
        response.put("totalTss", totalTss);
        response.put("monthlyTargetKm", plannedMonthKm > 0 ? Math.round(plannedMonthKm * 10.0) / 10.0 : 100.0);
        response.put("monthlyTargetTss", plannedMonthTss > 0 ? plannedMonthTss : 400);
        response.putAll(loadMetrics);
        if (macrocycleTimeline != null) {
            response.put("macrocycleTimeline", macrocycleTimeline);
        }
        return response;
    }

    /**
     * Calculates real Acute Training Load (ATL 7d), Chronic Training Load (CTL 28d),
     * Training Stress Balance (TSB = CTL - ATL), and Acute:Chronic Workload Ratio (ACWR = ATL / CTL)
     * from executed sessions in PostgreSQL using Banister EWMA.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> computeLoadMetrics(Long athleteId, LocalDate referenceDate) {
        LocalDate ref = referenceDate != null ? referenceDate : LocalDate.now();
        LocalDate windowStart = ref.minusDays(84);
        List<WorkoutSession> history = workoutRepository.findByAthleteIdAndDateBetween(athleteId, windowStart, ref);

        Map<LocalDate, Double> dailyTssMap = new HashMap<>();
        int executedSessions28d = 0;
        boolean hasPriorBaseline = false;
        LocalDate last28Start = ref.minusDays(27);
        LocalDate last7Start = ref.minusDays(6);

        for (WorkoutSession w : history) {
            if (w.getDate() == null || !isExecutedSession(w)) continue;
            double sessionTss = resolveExecutedTss(w);
            if (sessionTss <= 0) continue;
            dailyTssMap.merge(w.getDate(), sessionTss, Double::sum);
            if (!w.getDate().isBefore(last28Start)) {
                executedSessions28d++;
            }
            if (w.getDate().isBefore(last7Start)) {
                hasPriorBaseline = true;
            }
        }

        double atl = 0.0;
        double ctl = 0.0;
        LocalDate cursor = windowStart;
        while (!cursor.isAfter(ref)) {
            double dayLoad = dailyTssMap.getOrDefault(cursor, 0.0);
            atl = atl + (dayLoad - atl) / 7.0;
            ctl = ctl + (dayLoad - ctl) / 28.0;
            cursor = cursor.plusDays(1);
        }

        int fatigueAtl = (int) Math.round(atl);
        int fitnessCtl = (int) Math.round(ctl);
        int formTsb = fitnessCtl - fatigueAtl;

        double acwrRatio = 0.0;
        String acwrStatus = "NO_DATA";
        if (ctl >= 1.0) {
            acwrRatio = Math.round((atl / ctl) * 100.0) / 100.0;
        }
        boolean hasValidBaseline = hasPriorBaseline && executedSessions28d >= 4 && ctl >= 5.0;
        if (executedSessions28d == 0 && atl <= 0.0) {
            acwrStatus = "NO_DATA";
        } else if (!hasValidBaseline) {
            // Cold-start guard: without prior-week history / CTL base, ATL/CTL spikes artificially
            acwrStatus = "CALIBRATING";
        } else if (acwrRatio < 0.8) {
            acwrStatus = "UNDERTRAINING";
        } else if (acwrRatio <= 1.3) {
            acwrStatus = "OPTIMAL";
        } else if (acwrRatio <= 1.5) {
            acwrStatus = "WARNING";
        } else {
            acwrStatus = "HIGH_RISK";
        }

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("fatigueAtl", fatigueAtl);
        metrics.put("fitnessCtl", fitnessCtl);
        metrics.put("formTsb", formTsb);
        metrics.put("acwrRatio", acwrRatio);
        metrics.put("acwrStatus", acwrStatus);
        metrics.put("executedSessions28d", executedSessions28d);
        return metrics;
    }

    private boolean isExecutedSession(WorkoutSession w) {
        String st = w.getStatus() != null ? w.getStatus().toUpperCase() : "PLANNED";
        if ("MISSED".equals(st)) return false;
        if ("COMPLETED".equals(st) || "PARTIAL".equals(st)) return true;
        return (w.getActualDurationMinutes() != null && w.getActualDurationMinutes() > 0)
                || (w.getActualDistanceKm() != null && w.getActualDistanceKm() > 0)
                || (w.getActualTss() != null && w.getActualTss() > 0);
    }

    private double resolveExecutedTss(WorkoutSession w) {
        if (w.getActualTss() != null && w.getActualTss() > 0) {
            return w.getActualTss();
        }
        String st = w.getStatus() != null ? w.getStatus().toUpperCase() : "PLANNED";
        if ("COMPLETED".equals(st) && w.getPlannedTss() != null && w.getPlannedTss() > 0) {
            return w.getPlannedTss();
        }
        int dur = w.getActualDurationMinutes() != null && w.getActualDurationMinutes() > 0
                ? w.getActualDurationMinutes()
                : ("COMPLETED".equals(st) && w.getPlannedDurationMinutes() != null ? w.getPlannedDurationMinutes() : 0);
        if (dur > 0) {
            return dur * 0.85;
        }
        return 0.0;
    }
}
