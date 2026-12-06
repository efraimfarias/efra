package com.efra.training.config;

import com.efra.training.model.*;
import com.efra.training.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import java.time.LocalDate;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final AthleteRepository athleteRepository;
    private final AthleteBiometricsRepository biometricsRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final TargetGoalRepository goalRepository;
    private final WeeklyAvailabilityRepository availabilityRepository;
    private final WorkoutSessionRepository workoutRepository;
    private final WeeklyDiagnosisRepository diagnosisRepository;
    private final SportModalityRepository modalityRepository;
    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) {
        dropObsoleteAthleteColumns();
        seedSportModalitiesIfMissing();

        if (athleteRepository.count() > 0) {
            log.info("Banco de dados já contém registros. Inicialização pulada.");
            return;
        }

        log.info("Inicializando dados base do EFRA Training System a partir das definições do Stitch...");

        // 1. Atleta Principal: Efraim Farias
        Athlete athlete = Athlete.builder()
                .name("Efraim Farias")
                .email("efraim.farias@email.com")
                .role("ATLETA PRO - ONLINE")
                .age(35)
                .height(1.80)
                .weight(68.0)
                .birthDate(LocalDate.of(1988, 4, 12))
                .category("TRIATLETA ELITE - FEDERAÇÃO PARASPORTO")
                .licenseNumber("AT-75899")
                .qualificationTag("SUB 3 PRO QM")
                .club("Cascavel Triatlo")
                .coachName("Yuri Wolff (Clube Wolfpack)")
                .city("Cascavel/PR")
                .avatarUrl("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80")
                .build();
        athlete = athleteRepository.save(athlete);

        // 2. Biometria & Limiares Cardiopulmonares
        AthleteBiometrics biometrics = AthleteBiometrics.builder()
                .athlete(athlete)
                .vo2Max(58.4)
                .vo2MaxClassification("Elite Amador (Percentil 95 Faixa Etária)")
                .restingHeartRate(46)
                .maxHeartRate(188)
                .hrClinicalNotes("Bradicardia sinusal atlética fisiológica")
                .lactateThresholdPace("3:55 min/km")
                .lactateThresholdWatts(310)
                .lactateThresholdHr(172)
                .ftpCycling(265)
                .ftpWattsPerKg(3.90)
                .lastFtpTest("Ramp Test 12/08")
                .cssSwimPace("1:38 / 100m")
                .cssTestDetails("Teste 400m + 200m • Piscina 25m")
                .bodyFatPercentage(8.4)
                .muscleMassKg(36.2)
                .bodyCompositionProtocol("Dobra: Jackson-Pollock 7")
                .z1MaxBpm(129)
                .z2MinBpm(130)
                .z2MaxBpm(144)
                .z3MinBpm(145)
                .z3MaxBpm(159)
                .z4MinBpm(160)
                .z4MaxBpm(171)
                .z5MinBpm(172)
                .z5MaxBpm(188)
                .pacing703MinBpm(154)
                .pacing703MaxBpm(162)
                .build();
        biometricsRepository.save(biometrics);

        // 3. Prontuário Médico & Anamnese
        MedicalRecord medicalRecord = MedicalRecord.builder()
                .athlete(athlete)
                .primaryConditionTitle("Asma Induzida por Esforço Físico (AIE) + Rinite Alérgica Sazonal")
                .primaryConditionStatus("ATENÇÃO MÉDICA")
                .primaryConditionDetails("Episódios de broncoespasmo leve registrados em treinos ao ar livre com umidade relativa do ar < 30% ou temperaturas abaixo de 14°C.")
                .primaryContingencyProtocol("Aquecimento progressivo estendido (mínimo 20 min), broncodilatador de resgate no cinto de hidratação.")
                .secondaryConditionTitle("Tendinopatia de Aquiles Esquerda (Histórico 2021)")
                .secondaryConditionStatus("RECUPERADO / COMPENSADO")
                .secondaryConditionDetails("Quadro de sobrecarga por transição brusca de drop de tênis. Concluídas 16 semanas de fisioterapia cinética e protocolo Alfredson. Atualmente sem dor (EVA 0/10). Manter trabalho preventivo de panturrilha e liberação miofascial semanal.")
                .recommendedShoeDrop("8mm a 10mm")
                .regularMedications("Sulfato de Salbutamol (Aerolin) 100mcg - 2 puffs inalatórios 15min pré-treino intenso; Furoato de Mometasona Spray 50mcg nasal diário matinal pré-estação seca.")
                .tueCertificateNumber("ABCD-TUE-2024-0391")
                .tueValid(true)
                .tueExpiryDate(LocalDate.of(2026, 12, 31))
                .tueAuthority("ABCD / WADA")
                .build();
        medicalRecordRepository.save(medicalRecord);

        // 4. Prova Alvo Principal (Ironman 70.3)
        TargetGoal goal = TargetGoal.builder()
                .athlete(athlete)
                .title("Ironman 70.3 Cascavel")
                .subtitle("Triatlo de Média Distância")
                .targetDate(LocalDate.of(2018, 10, 18))
                .daysRemaining(42)
                .weeksRemaining(6)
                .currentPhase("Fase Específica • Bloco 2")
                .priority("A")
                .cyclingTargetKm(350.0)
                .cyclingDoneKm(280.0)
                .runningTargetKm(160.0)
                .runningDoneKm(140.0)
                .swimmingTargetKm(40.0)
                .swimmingDoneKm(32.0)
                .strengthTargetSessions(10)
                .strengthDoneSessions(8)
                .build();
        goalRepository.save(goal);

        // 5. Matriz de Disponibilidade Semanal
        availabilityRepository.saveAll(List.of(
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("SEGUNDA").timeSlot("MANHA").modality("Natação").durationMinutes(60).notes("Foco técnica").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("SEGUNDA").timeSlot("NOITE").modality("Corrida Z1").durationMinutes(45).notes("Regenerativo").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("TERÇA").timeSlot("MANHA").modality("Bike R1").durationMinutes(90).notes("Intervalado").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("TERÇA").timeSlot("ALMOCO").modality("Musculação").durationMinutes(60).notes("Força membro inferior").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("QUARTA").timeSlot("MANHA").modality("Natação").durationMinutes(60).notes("Fartlek").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("QUARTA").timeSlot("NOITE").modality("Tiro Solo").durationMinutes(60).notes("Limiar Z5").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("QUINTA").timeSlot("MANHA").modality("Bike R2").durationMinutes(90).notes("Cadência").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("QUINTA").timeSlot("ALMOCO").modality("Musculação").durationMinutes(60).notes("Estabilidade Core").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("SEXTA").timeSlot("MANHA").modality("Natação").durationMinutes(60).notes("Fundo aeróbio").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("SEXTA").timeSlot("NOITE").modality("Mobilidade").durationMinutes(45).notes("Miofascial / Yoga").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("SÁBADO").timeSlot("MANHA").modality("Longão Ciclismo").durationMinutes(200).notes("Treino de Estrada T1").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("SÁBADO").timeSlot("NOITE").modality("Recuperação").durationMinutes(30).notes("Crioterapia / Descanso").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("DOMINGO").timeSlot("MANHA").modality("Longão Run").durationMinutes(140).notes("Simulado ritmo 70.3").build(),
                WeeklyAvailability.builder().athlete(athlete).dayOfWeek("DOMINGO").timeSlot("NOITE").modality("Descanso").durationMinutes(0).notes("Sono anabólico").build()
        ));

        // 6. Treinos da Semana 36 (03 Set a 09 Set 2018)
        // Segunda 03 Set
        WorkoutSession w1 = WorkoutSession.builder()
                .athlete(athlete).title("Natação Fartlek").date(LocalDate.of(2018, 9, 3)).dayOfWeek("SEGUNDA").weekNumber(36)
                .modality("NATACAO").sessionType("FARTLEK").status("COMPLETED").borderIndicatorColor("CYAN")
                .plannedDistanceKm(2.0).actualDistanceKm(2.0).plannedDurationMinutes(50).actualDurationMinutes(45)
                .plannedPace("1:45 /100m").actualPace("1:42 /100m").actualHeartRateAvg(142).actualRpe(22).actualTss(38)
                .build();

        WorkoutSession w2 = WorkoutSession.builder()
                .athlete(athlete).title("Fortalecimento").date(LocalDate.of(2018, 9, 3)).dayOfWeek("SEGUNDA").weekNumber(36)
                .modality("MUSCULACAO").sessionType("CORE").status("PARTIAL").borderIndicatorColor("AMBER")
                .plannedDurationMinutes(50).actualDurationMinutes(45).actualRpe(7)
                .stage1Title("Membros Superiores & Ombros").stage1Desc("5 séries de exercícios de estabilidade escapular.")
                .build();

        WorkoutSession w3 = WorkoutSession.builder()
                .athlete(athlete).title("Bike Regenerativo").date(LocalDate.of(2018, 9, 3)).dayOfWeek("SEGUNDA").weekNumber(36)
                .modality("CICLISMO").sessionType("REGENERATIVO").status("COMPLETED").borderIndicatorColor("LIME")
                .plannedDistanceKm(20.0).actualDistanceKm(20.5).plannedDurationMinutes(45).actualDurationMinutes(43)
                .actualCadence(92).actualHeartRateAvg(115).actualTss(28)
                .build();

        // Terça 04 Set
        WorkoutSession w4 = WorkoutSession.builder()
                .athlete(athlete).title("Bike Intervalos").date(LocalDate.of(2018, 9, 4)).dayOfWeek("TERÇA").weekNumber(36)
                .modality("CICLISMO").sessionType("INTERVALADO_Z5").status("COMPLETED").borderIndicatorColor("LIME")
                .plannedDistanceKm(45.0).actualDistanceKm(47.0).plannedDurationMinutes(90).actualDurationMinutes(92)
                .actualHeartRateAvg(158).actualCadence(94).actualTss(88).actualRpe(24)
                .build();

        // Quarta 05 Set (O treino comparativo com Garmin e IA da Tela 4)
        WorkoutSession w5 = WorkoutSession.builder()
                .athlete(athlete).title("Corrida Tiros Z5").date(LocalDate.of(2018, 9, 5)).dayOfWeek("QUARTA").weekNumber(36)
                .modality("CORRIDA").sessionType("INTERVALADO_Z5").status("PARTIAL").borderIndicatorColor("CORAL")
                .plannedDistanceKm(12.0).plannedDurationMinutes(60).plannedPace("03:45 /km").plannedHeartRateZone("ZONA 5")
                .plannedHeartRateBpm(172).plannedCadence(184).plannedTss(84).plannedBorgScale(8).plannedBorgLabel("MUITO DIFÍCIL")
                .actualDistanceKm(8.50).actualDurationMinutes(44).actualDurationSeconds(28).actualPace("03:48 /km")
                .actualBestKmPace("03:22").actualHeartRateAvg(168).actualHeartRateMax(181).actualCadence(182).actualTss(63)
                .actualRpe(9).actualRpeLabel("Exaustão / Fadiga Extrema")
                .stage1Title("Etapa 1: Aquecimento Gradual (3.0 Km)")
                .stage1Desc("3.0 km em 15 min (pace 5:00/km) + 4 retas dinâmicas de 60m para ativação neuromuscular.")
                .stage2Title("Etapa 2: Bloco Principal de 800m Tiros X6")
                .stage2Desc("6 séries de 800m no ritmo alvo (03:30/km previsto por volta), intervalos de 1min de trote ativo leve entre repetições.")
                .stage3Title("Etapa 3: Desaquecimento Regenerativo (1.5 Km)")
                .stage3Desc("1.5km trote leve Z1 (5:10/km) + 10 min de descompressão muscular na grama.")
                .athleteFeedbackNotes("Interrupção Preventiva no 5º Tiro. Senti um leve desconforto no posterior da coxa direita logo na transição do 5º para o 6º tiro. Os primeiros 5 saíram muito fortes (médio 3:34), mas a musculatura pesou subitamente. Preferi não forçar os últimos 2 tiros e fechar o treino em trote leve para segurança.")
                .athleteFeedbackTime("05/09 às 21:05").preventionFlag(true)
                .syncSource("Garmin Connect 07:42").deviceName("Garmin Forerunner 955")
                .z5SecondsPlanned(840).z5SecondsActual(1050)
                .z4SecondsPlanned(720).z4SecondsActual(825)
                .z3SecondsPlanned(240).z3SecondsActual(312)
                .z2SecondsPlanned(1080).z2SecondsActual(490)
                .z1SecondsPlanned(600).z1SecondsActual(240)
                .systemDiagnosis("Detectamos interrupção precoce no 6º tiro por fadiga/desconforto. O algoritmo recalibrou automaticamente o treino de amanhã para Natação Regenerativa Z1 + liberação miofascial. Cadência e ritmo nos primeiros 5 tiros mantiveram-se dentro da meta.")
                .autoAdjustSuggested(true).autoAdjustApplied(true).aiEngineVersion("Motor IA v2.4")
                .build();

        WorkoutSession w6 = WorkoutSession.builder()
                .athlete(athlete).title("Ciclismo Cadência").date(LocalDate.of(2018, 9, 5)).dayOfWeek("QUARTA").weekNumber(36)
                .modality("CICLISMO").sessionType("TEMPO_RUN").status("COMPLETED").borderIndicatorColor("CYAN")
                .plannedDistanceKm(35.0).actualDistanceKm(35.0).plannedDurationMinutes(75).actualDurationMinutes(72)
                .actualHeartRateAvg(132).actualCadence(96).actualTss(55)
                .build();

        WorkoutSession w7 = WorkoutSession.builder()
                .athlete(athlete).title("Core & Lombar").date(LocalDate.of(2018, 9, 5)).dayOfWeek("QUARTA").weekNumber(36)
                .modality("MUSCULACAO").sessionType("CORE").status("COMPLETED").borderIndicatorColor("LIME")
                .plannedDurationMinutes(30).actualDurationMinutes(30).actualRpe(6)
                .stage1Title("Estabilidade Lombar").stage1Desc("4 séries de pranchas e pontes com controle respiratório.")
                .build();

        // Quinta 06 Set (HOJE)
        WorkoutSession w8 = WorkoutSession.builder()
                .athlete(athlete).title("Natação Educativos").date(LocalDate.of(2018, 9, 6)).dayOfWeek("QUINTA").weekNumber(36)
                .modality("NATACAO").sessionType("FARTLEK").status("COMPLETED").borderIndicatorColor("CYAN")
                .plannedDistanceKm(1.8).actualDistanceKm(1.8).plannedDurationMinutes(45).actualDurationMinutes(45)
                .plannedPace("1:50 /100m").actualPace("1:48 /100m").actualHeartRateAvg(138).actualRpe(22).actualTss(34)
                .build();

        // Sexta 07 Set (FERIADO)
        WorkoutSession w9 = WorkoutSession.builder()
                .athlete(athlete).title("Tempo Run").date(LocalDate.of(2018, 9, 7)).dayOfWeek("SEXTA").weekNumber(36)
                .modality("CORRIDA").sessionType("TEMPO_RUN").status("PLANNED").borderIndicatorColor("SLATE")
                .plannedDistanceKm(14.0).plannedDurationMinutes(65).plannedPace("4:15 /km").plannedHeartRateBpm(158)
                .build();

        WorkoutSession w10 = WorkoutSession.builder()
                .athlete(athlete).title("Natação Fundo Z2").date(LocalDate.of(2018, 9, 7)).dayOfWeek("SEXTA").weekNumber(36)
                .modality("NATACAO").sessionType("LONGO").status("PLANNED").borderIndicatorColor("SLATE")
                .plannedDistanceKm(3.0).plannedDurationMinutes(50).plannedPace("1:40 /100m").plannedHeartRateBpm(135)
                .build();

        WorkoutSession w11 = WorkoutSession.builder()
                .athlete(athlete).title("Miofascial & Mobilidade").date(LocalDate.of(2018, 9, 7)).dayOfWeek("SEXTA").weekNumber(36)
                .modality("MOBILIDADE").sessionType("REGENERATIVO").status("PLANNED").borderIndicatorColor("SLATE")
                .plannedDurationMinutes(40)
                .build();

        // Sábado 08 Set (Sessão Dupla T1)
        WorkoutSession w12 = WorkoutSession.builder()
                .athlete(athlete).title("Ciclismo Rodagem").date(LocalDate.of(2018, 9, 8)).dayOfWeek("SÁBADO").weekNumber(36)
                .modality("CICLISMO").sessionType("LONGO").status("PLANNED").borderIndicatorColor("SLATE")
                .plannedDistanceKm(95.0).plannedDurationMinutes(195).plannedCadence(90).plannedHeartRateBpm(135)
                .build();

        WorkoutSession w13 = WorkoutSession.builder()
                .athlete(athlete).title("Corrida Transição T2").date(LocalDate.of(2018, 9, 8)).dayOfWeek("SÁBADO").weekNumber(36)
                .modality("TRANSICAO").sessionType("TEMPO_RUN").status("PLANNED").borderIndicatorColor("SLATE")
                .plannedDistanceKm(6.0).plannedDurationMinutes(30).plannedPace("4:20 /km").plannedHeartRateBpm(160)
                .build();

        // Domingo 09 Set (FOCO)
        WorkoutSession w14 = WorkoutSession.builder()
                .athlete(athlete).title("Long Run 28k").date(LocalDate.of(2018, 9, 9)).dayOfWeek("DOMINGO").weekNumber(36)
                .modality("CORRIDA").sessionType("LONGO").status("PLANNED").borderIndicatorColor("SLATE")
                .plannedDistanceKm(28.0).plannedDurationMinutes(140).plannedPace("4:45 /km").plannedHeartRateBpm(152)
                .build();

        workoutRepository.saveAll(List.of(w1, w2, w3, w4, w5, w6, w7, w8, w9, w10, w11, w12, w13, w14));

        // 7. Diagnóstico Semanal do Treinador (Semana 36)
        WeeklyDiagnosis diagnosis = WeeklyDiagnosis.builder()
                .athlete(athlete)
                .weekNumber(36)
                .year(2018)
                .startDate(LocalDate.of(2018, 9, 3))
                .endDate(LocalDate.of(2018, 9, 9))
                .totalDistanceKm(215.0)
                .totalDurationFormatted("12h 45m")
                .compliancePercentage(84)
                .executedHours(51.6)
                .plannedHours(63.5)
                .executedTss(1350)
                .plannedTss(1650)
                .swimCompliance(95)
                .swimDoneDistanceKm(3.8)
                .swimTargetDistanceKm(4.0)
                .swimTimeFormatted("1h 35m / 1h 40m")
                .bikeCompliance(89)
                .bikeDoneDistanceKm(47.0)
                .bikeTargetDistanceKm(122.0)
                .bikeTimeFormatted("1h 30m / 4h 15m")
                .runCompliance(0)
                .runMissedCount(1)
                .runDoneDistanceKm(0.0)
                .runTargetDistanceKm(60.0)
                .runTimeFormatted("0h 00m / 4h 45m")
                .strengthCompliance(80)
                .strengthDoneSessions(1)
                .strengthTargetSessions(2)
                .strengthTimeFormatted("0h 30m / 1h 30m")
                .coachDiagnosisNotes("Atenção ao broncoespasmo de quarta-feira. Reduzimos a intensidade do tiro para evitar gatilho asmático. Foco na cadência de bike e hidratação nos 28km de domingo.")
                .build();
        diagnosisRepository.save(diagnosis);

        log.info("Carga de dados de demonstração concluída com sucesso!");
    }

    private void seedSportModalitiesIfMissing() {
        List<SportModality> catalog = List.of(
            // Corrida/Caminhada
            SportModality.builder().code("Run").label("Corrida de Rua").groupCode("RUN_WALK").groupLabel("Corrida/Caminhada").colorToken("CORAL").displayOrder(1).active(true).build(),
            SportModality.builder().code("TreadmillRun").label("Corrida na Esteira").groupCode("RUN_WALK").groupLabel("Corrida/Caminhada").colorToken("CORAL").displayOrder(2).active(true).build(),
            SportModality.builder().code("TrailRun").label("Trail Run").groupCode("RUN_WALK").groupLabel("Corrida/Caminhada").colorToken("CORAL").displayOrder(3).active(true).build(),
            SportModality.builder().code("Walk").label("Caminhada").groupCode("RUN_WALK").groupLabel("Corrida/Caminhada").colorToken("CORAL").displayOrder(4).active(true).build(),
            SportModality.builder().code("Hike").label("Trilha / Hike").groupCode("RUN_WALK").groupLabel("Corrida/Caminhada").colorToken("CORAL").displayOrder(5).active(true).build(),

            // Ciclismo
            SportModality.builder().code("Ride").label("Ciclismo Estrada").groupCode("CYCLING").groupLabel("Ciclismo").colorToken("LIME").displayOrder(6).active(true).build(),
            SportModality.builder().code("VirtualRide").label("Ciclismo Virtual / Rolo").groupCode("CYCLING").groupLabel("Ciclismo").colorToken("LIME").displayOrder(7).active(true).build(),
            SportModality.builder().code("MountainBikeRide").label("Mountain Bike").groupCode("CYCLING").groupLabel("Ciclismo").colorToken("LIME").displayOrder(8).active(true).build(),
            SportModality.builder().code("GravelRide").label("Gravel").groupCode("CYCLING").groupLabel("Ciclismo").colorToken("LIME").displayOrder(9).active(true).build(),
            SportModality.builder().code("EBikeRide").label("E-Bike").groupCode("CYCLING").groupLabel("Ciclismo").colorToken("LIME").displayOrder(10).active(true).build(),

            // Academia/Condicionamento
            SportModality.builder().code("WeightTraining").label("Musculação / Força").groupCode("GYM_STRENGTH").groupLabel("Academia/Condicionamento").colorToken("AMBER").displayOrder(11).active(true).build(),
            SportModality.builder().code("Cardio").label("Cardio").groupCode("GYM_STRENGTH").groupLabel("Academia/Condicionamento").colorToken("AMBER").displayOrder(12).active(true).build(),
            SportModality.builder().code("HIIT").label("HIIT").groupCode("GYM_STRENGTH").groupLabel("Academia/Condicionamento").colorToken("AMBER").displayOrder(13).active(true).build(),
            SportModality.builder().code("Yoga").label("Yoga").groupCode("GYM_STRENGTH").groupLabel("Academia/Condicionamento").colorToken("AMBER").displayOrder(14).active(true).build(),
            SportModality.builder().code("Pilates").label("Pilates").groupCode("GYM_STRENGTH").groupLabel("Academia/Condicionamento").colorToken("AMBER").displayOrder(15).active(true).build(),
            SportModality.builder().code("Crossfit").label("Crossfit").groupCode("GYM_STRENGTH").groupLabel("Academia/Condicionamento").colorToken("AMBER").displayOrder(16).active(true).build(),

            // Aquáticos/Multiesporte
            SportModality.builder().code("PoolSwim").label("Natação Piscina").groupCode("SWIMMING").groupLabel("Aquáticos/Multiesporte").colorToken("CYAN").displayOrder(17).active(true).build(),
            SportModality.builder().code("OpenWaterSwim").label("Águas Abertas").groupCode("SWIMMING").groupLabel("Aquáticos/Multiesporte").colorToken("CYAN").displayOrder(18).active(true).build(),
            SportModality.builder().code("Triathlon").label("Triathlon").groupCode("MULTISPORT").groupLabel("Aquáticos/Multiesporte").colorToken("LIME").displayOrder(19).active(true).build(),
            SportModality.builder().code("Multisport").label("Multiesporte").groupCode("MULTISPORT").groupLabel("Aquáticos/Multiesporte").colorToken("LIME").displayOrder(20).active(true).build()
        );

        int inserted = 0;
        for (SportModality mod : catalog) {
            if (!modalityRepository.existsByCode(mod.getCode())) {
                modalityRepository.save(mod);
                inserted++;
            }
        }
        if (inserted > 0) {
            log.info("Modalidades inseridas no catálogo (sem duplicar existentes): {}", inserted);
        }
    }

    /** Removes deprecated columns from athletes and athlete_biometrics tables on startup. */
    private void dropObsoleteAthleteColumns() {
        List<String> obsoleteAthleteCols = List.of(
                "emergency_contact_name",
                "emergency_contact_phone",
                "doctor_contact_name",
                "doctor_contact_phone",
                "medical_support_phone",
                "blood_type",
                "donor_status"
        );
        dropColumns("athletes", obsoleteAthleteCols);

        List<String> obsoleteBiometricsCols = List.of(
                "sweat_rate_per_hour",
                "target_carbs_min_grams",
                "target_carbs_max_grams"
        );
        dropColumns("athlete_biometrics", obsoleteBiometricsCols);
    }

    private void dropColumns(String tableName, List<String> columns) {
        for (String col : columns) {
            try {
                jdbcTemplate.execute("ALTER TABLE " + tableName + " DROP COLUMN IF EXISTS " + col);
            } catch (Exception ex) {
                log.debug("Ignorando remoção de coluna {}.{}: {}", tableName, col, ex.getMessage());
            }
        }
    }
}
