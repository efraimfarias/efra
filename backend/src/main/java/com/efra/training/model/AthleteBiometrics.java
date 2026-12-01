package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "athlete_biometrics")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AthleteBiometrics {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne
    @JoinColumn(name = "athlete_id", nullable = false)
    @JsonIgnore
    private Athlete athlete;

    // Fisiologia & Limiares Cardiopulmonares
    private Double vo2Max; // ml/kg/min (58.4)
    private String vo2MaxClassification; // "Elite Amador (Percentil 95 Faixa Etária)"
    
    private Integer restingHeartRate; // 46 bpm
    private Integer maxHeartRate; // 188 bpm
    private String hrClinicalNotes; // "Bradicardia sinusal atlética fisiológica"

    private String lactateThresholdPace; // "3:55 min/km"
    private Integer lactateThresholdWatts; // 310 Watts
    private Integer lactateThresholdHr; // 172 bpm

    private Integer ftpCycling; // 265 Watts
    private Double ftpWattsPerKg; // 3.90 W/kg
    private String lastFtpTest; // "Ramp Test 12/08"

    private String cssSwimPace; // "1:38 / 100m"
    private String cssTestDetails; // "Teste 400m + 200m • Piscina 25m"

    private Double bodyFatPercentage; // 8.4 %
    private Double muscleMassKg; // 36.2 kg
    private String bodyCompositionProtocol; // "Dobra: Jackson-Pollock 7"

    // Nutrição & Hidratação Intra-Treino
    private Double sweatRatePerHour; // 1.15 L/h
    private Integer targetCarbsMinGrams; // 75
    private Integer targetCarbsMaxGrams; // 90

    // Espectro de Zonas Cardíacas (bpm)
    private Integer z1MaxBpm; // < 130 bpm
    private Integer z2MinBpm; // 130
    private Integer z2MaxBpm; // 144
    private Integer z3MinBpm; // 145
    private Integer z3MaxBpm; // 159
    private Integer z4MinBpm; // 160
    private Integer z4MaxBpm; // 171
    private Integer z5MinBpm; // 172
    private Integer z5MaxBpm; // 188

    private Integer pacing703MinBpm; // 154
    private Integer pacing703MaxBpm; // 162
}
