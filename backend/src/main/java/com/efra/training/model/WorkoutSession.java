package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;

@Entity
@Table(name = "workout_sessions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkoutSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "athlete_id", nullable = false)
    @JsonIgnore
    private Athlete athlete;

    @Column(nullable = false)
    private String title; // "Corrida Tiros Z5", "Natação Fartlek", etc.

    @Column(nullable = false)
    private LocalDate date;

    private String dayOfWeek; // "SEGUNDA", "TERÇA", "QUARTA", etc.
    private Integer weekNumber; // 36

    @Column(nullable = false)
    private String modality; // "CORRIDA", "CICLISMO", "NATACAO", "MUSCULACAO", "TRANSICAO", "MOBILIDADE"

    private String sessionType; // "INTERVALADO_Z5", "FARTLEK", "LONGO", "TEMPO_RUN", "REGENERATIVO", "CORE"
    private String status; // "COMPLETED", "PARTIAL", "MISSED", "PLANNED"
    private String borderIndicatorColor; // "LIME", "CYAN", "AMBER", "CORAL", "SLATE"

    // Prescrição Auto-Gerenciada (Target)
    private Double plannedDistanceKm;
    private Integer plannedDurationMinutes;
    private String plannedPace; // "03:45 /km"
    private String plannedHeartRateZone; // "ZONA 5"
    private Integer plannedHeartRateBpm; // 172
    private Integer plannedCadence; // 184
    private Integer plannedTss; // 84
    private Integer plannedBorgScale; // 8
    private String plannedBorgLabel; // "MUITO DIFÍCIL"

    // Telemetria Real Executada (Garmin Connect)
    private Double actualDistanceKm;
    private Integer actualDurationMinutes;
    private Integer actualDurationSeconds;
    private String actualPace; // "03:48 /km"
    private String actualBestKmPace; // "03:22"
    private Integer actualHeartRateAvg; // 168
    private Integer actualHeartRateMax; // 181
    private Integer actualCadence; // 182
    private Integer actualTss; // 63
    private Integer actualRpe; // 9
    private String actualRpeLabel; // "Exaustão / Fadiga Extrema"

    // Estrutura Detalhada da Sessão
    private String stage1Title;
    @Column(length = 1000)
    private String stage1Desc;

    private String stage2Title;
    @Column(length = 1000)
    private String stage2Desc;

    private String stage3Title;
    @Column(length = 1000)
    private String stage3Desc;

    // Relato Subjetivo do Atleta
    @Column(length = 1500)
    private String athleteFeedbackNotes;
    private String athleteFeedbackTime; // "05/09 às 21:05"
    private Integer feedbackRating; // 1=Ruim, 2=Mais ou menos, 3=Ok, 4=Bom, 5=Muito bom
    private Boolean preventionFlag; // true se interrupção preventiva
    private String syncSource; // "Garmin Connect 07:42"
    private String deviceName; // "Garmin Forerunner 955"

    // Distribuição por Zonas Cardíacas (segundos)
    private Integer z5SecondsPlanned;
    private Integer z5SecondsActual;
    private Integer z4SecondsPlanned;
    private Integer z4SecondsActual;
    private Integer z3SecondsPlanned;
    private Integer z3SecondsActual;
    private Integer z2SecondsPlanned;
    private Integer z2SecondsActual;
    private Integer z1SecondsPlanned;
    private Integer z1SecondsActual;

    // Ajuste Inteligente & Feedback do Sistema
    @Column(length = 1500)
    private String systemDiagnosis;
    private Boolean autoAdjustSuggested;
    private Boolean autoAdjustApplied;
    private String aiEngineVersion; // "Motor IA v2.4"

    // Campos Dinâmicos por Grupo de Modalidade (Schema-Driven)
    private Double plannedElevationGainM;
    private Double actualElevationGainM;
    private Double plannedAvgSpeedKmh;
    private Double actualAvgSpeedKmh;
    private Integer plannedPowerWatts;
    private Integer actualPowerWatts;
    private Integer plannedFtpPercent;
    private Integer poolLengthMeters;
    private String swimStroke;

    @Column(length = 8000)
    private String strengthBlocksJson;

    @Column(length = 12000)
    private String multisportSegmentsJson;

    @Column(length = 2000)
    private String brokenRecordsJson;

    private Long targetGoalId;
}
