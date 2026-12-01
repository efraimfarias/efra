package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "athlete_anamnesis")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AthleteAnamnesis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne
    @JoinColumn(name = "athlete_id", nullable = false, unique = true)
    @JsonIgnore
    private Athlete athlete;

    // 1. Triagem de Saúde e Segurança (Obrigatório / PAR-Q+)
    private Boolean hasCardiacOrChronicCondition;
    @Column(length = 500)
    private String cardiacConditionsList;
    @Column(length = 1500)
    private String cardiacHistoryDetails;

    private Boolean hasExertionSymptoms;
    @Column(length = 500)
    private String exertionSymptomsList;
    @Column(length = 1500)
    private String exertionSymptomsDetails;

    private Boolean hasFamilyCardiacHistory;
    @Column(length = 1000)
    private String familyHistoryDetails;

    private Boolean usesContinuousMedication;
    private Boolean usesBetaBlockers;
    @Column(length = 1500)
    private String continuousMedications;

    private Boolean hasMedicalClearance;
    private LocalDate lastCheckupDate;
    private String tueCertificateNumber;

    // 2. Histórico de Lesões e Limitações Mecânicas
    private Boolean hadRecentInjury12m;
    @Column(length = 6000)
    private String recentInjuriesJson;

    private Boolean hasCurrentDiscomfort;
    private Integer currentPainScoreEva;
    @Column(length = 1500)
    private String currentDiscomfortDetails;

    private Boolean hadPriorSurgery;
    @Column(length = 1500)
    private String priorSurgeriesDetails;

    @Column(length = 1000)
    private String biomechanicalNotes;

    // 3. Histórico Esportivo e Nível Atual
    private String primaryModality;
    private String practiceDuration;
    private String experienceLevel;
    private Integer weeklyFrequencyDays;
    private Double weeklyVolumeKm;
    private Double weeklyVolumeHours;

    private String pr5k;
    private String pr10k;
    private String pr21k;
    private String pr42k;
    private Integer baseFtpWatts;
    private String baseCssPace;

    @Column(length = 500)
    private String parallelActivities;
    @Column(length = 1000)
    private String parallelActivitiesDetails;

    // 4. Recuperação, Sono, Ambiente e Objetivos (Complementar)
    private Double avgSleepHours;
    private String sleepQuality;
    private String dailyStressLevel;
    @Column(length = 1000)
    private String allergiesAndEnvironment;
    @Column(length = 1000)
    private String nutritionHydrationNotes;
    @Column(length = 1000)
    private String mainGoalAndTimeline;
    private Boolean parqDeclarationAccepted;

    // 5. Wizard 5 Blocos — Dados Básicos, Objetivos, Histórico e Rotina/Equipamentos
    private Integer age;
    private String biologicalSex;
    private Double weightKg;
    private Double heightMeters;

    private String primaryGoalType;
    private Boolean hasTargetEvent;
    private String targetEventName;
    private String targetEventModality;
    private String targetEventDistance;
    private LocalDate targetEventDate;
    private String targetGoalTimeOrPace;

    @Column(length = 500)
    private String practicedModalities;
    private Integer knownRestingHrBpm;
    private Integer knownMaxHrBpm;

    @Column(length = 2000)
    private String weeklyScheduleJson;
    @Column(length = 500)
    private String runTerrains;
    private Boolean hasPoolAccess;
    private Boolean hasGymAccess;
    private Boolean hasBikeOrTrainer;
    private String gpsDeviceBrand;

    private LocalDateTime updatedAt;
}
