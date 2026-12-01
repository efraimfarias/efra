package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;

@Entity
@Table(name = "weekly_diagnoses")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WeeklyDiagnosis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "athlete_id", nullable = false)
    @JsonIgnore
    private Athlete athlete;

    private Integer weekNumber; // 36
    private Integer year; // 2018 / 2026
    private LocalDate startDate;
    private LocalDate endDate;

    // Métricas de Volume
    private Double totalDistanceKm; // 215.0
    private String totalDurationFormatted; // "12h 45m"
    private Integer compliancePercentage; // 84

    // Acumulador Semanal Detalhado
    private Double executedHours; // 51.6
    private Double plannedHours; // 63.5
    private Integer executedTss; // 1350
    private Integer plannedTss; // 1650

    // Por Modalidade
    private Integer swimCompliance; // 95%
    private Double swimDoneDistanceKm; // 3.8
    private Double swimTargetDistanceKm; // 4.0
    private String swimTimeFormatted; // "1h 35m / 1h 40m"

    private Integer bikeCompliance; // 89%
    private Double bikeDoneDistanceKm; // 47.0
    private Double bikeTargetDistanceKm; // 122.0
    private String bikeTimeFormatted; // "1h 30m / 4h 15m"

    private Integer runCompliance; // 0%
    private Integer runMissedCount; // 1
    private Double runDoneDistanceKm; // 0.0
    private Double runTargetDistanceKm; // 60.0
    private String runTimeFormatted; // "0h 00m / 4h 45m"

    private Integer strengthCompliance; // 80%
    private Integer strengthDoneSessions; // 1
    private Integer strengthTargetSessions; // 2
    private String strengthTimeFormatted; // "0h 30m / 1h 30m"

    // Diagnóstico do Treinador
    @Column(length = 2000)
    private String coachDiagnosisNotes;
}
