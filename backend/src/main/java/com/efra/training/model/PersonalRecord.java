package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(
        name = "personal_records",
        uniqueConstraints = @UniqueConstraint(columnNames = {"athlete_id", "recordKey"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PersonalRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false)
    @JsonIgnore
    private Athlete athlete;

    @Column(nullable = false)
    private String recordKey; // e.g., RUN_5K, BIKE_PWR_20M_FTP, SWIM_100M, GYM_SQUAT_1RM, CONSISTENCY_WEEK_KM

    @Column(nullable = false)
    private String modalityGroup; // RUN_WALK, CYCLING, SWIMMING, GYM_STRENGTH, CONSISTENCY

    @Column(nullable = false)
    private String subCategory; // CLASSIC_DISTANCE, SHORT_INTERVAL, ENDURANCE, PACE, SPEED, POWER, SWIM_TIME, STRENGTH_1RM, BODYWEIGHT_REPS, VOLUME, STREAK

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String metricType; // TIME_ASC, PACE_ASC, VALUE_DESC

    private Double numericValue; // canonical numeric value (seconds, km, min, W, kg, m, reps, days)
    private String displayValue; // formatted string (e.g. "19:42", "278 W", "120 kg")
    private String unitLabel;

    private Double previousValue;
    private String previousDisplayValue;

    private LocalDate achievedDate;
    private Long workoutId;
    private String sourceType; // AUTO_WORKOUT, AUTO_CONSISTENCY, MANUAL

    @Column(length = 500)
    private String notes;
}
