package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;

@Entity
@Table(name = "target_goals")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TargetGoal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "athlete_id", nullable = false)
    @JsonIgnore
    private Athlete athlete;

    private String title; // "Ironman 70.3 Cascavel"
    private String subtitle; // "Triatlo de Média Distância"
    private String modality; // "Triathlon", "Run", "Ride", etc.
    private LocalDate targetDate;
    private Integer daysRemaining; // 42
    private Integer weeksRemaining; // 6
    private Integer weeklyFrequencyDays; // 1..7
    private String targetDistanceLabel; // "21.1 km", "70.3", etc.
    private Double eventDistanceKm; // 5.0, 21.1, 42.2, etc.
    private String goalMetricType; // "TIME", "PACE", "POWER_SPEED", "FINISH"
    private String goalTargetValue; // "20:00", "4:00 /km", "260 W"
    private String currentBaselineValue; // "22:00", "4:24 /km", "225 W"
    private String currentPhase; // "Fase Específica • Bloco 2"
    private String priority; // "A", "B", "C"
    private String periodizationModel; // "LINEAR", "REVERSE_LINEAR", "BLOCK", "UNDULATING"
    private Integer transitionWeeks; // 0, 1 ou 2 semanas leves pós-prova
    private LocalDate macroStartDate; // Início do macrociclo
    private String aiProviderUsed;
    @Column(length = 4000)
    private String aiPlanSummary;

    // Metas de Volume Mensal
    private Double cyclingTargetKm;
    private Double cyclingDoneKm;
    private Double runningTargetKm;
    private Double runningDoneKm;
    private Double swimmingTargetKm;
    private Double swimmingDoneKm;
    private Integer strengthTargetSessions;
    private Integer strengthDoneSessions;

    @Transient
    private Integer totalWorkoutsCount;
    @Transient
    private Integer completedWorkoutsCount;
    @Transient
    private Integer partialWorkoutsCount;
    @Transient
    private Integer missedWorkoutsCount;
    @Transient
    private Integer plannedRemainingCount;
    @Transient
    private Integer progressPct;
    @Transient
    private Double plannedTotalKm;
    @Transient
    private Double executedTotalKm;
    @Transient
    private Integer plannedTotalMinutes;
    @Transient
    private Integer executedTotalMinutes;
}
