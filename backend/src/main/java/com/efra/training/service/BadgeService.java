package com.efra.training.service;

import com.efra.training.model.*;
import com.efra.training.repository.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class BadgeService {

    private final AthleteBadgeRepository badgeRepository;
    private final AthleteRepository athleteRepository;
    private final WorkoutSessionRepository workoutRepository;
    private final PersonalRecordRepository recordRepository;
    private final PersonalRecordService personalRecordService;
    private final TargetGoalRepository goalRepository;
    private final ObjectMapper objectMapper;

    private record BadgeDef(
            String key,
            String title,
            String category,
            String tier,
            int xp,
            String icon,
            String objectiveText,
            double targetValue,
            String unit,
            String recordKey,
            boolean supportsManualRecord
    ) {}

    /**
     * Unified non-duplicated catalog combining all achievement Badges and all 46 Personal Record marks.
     */
    private static final List<BadgeDef> CATALOG = List.of(
            // 1. INÍCIO & ADESÃO (START)
            new BadgeDef("FIRST_WORKOUT", "Primeiro Passo", "START", "BRONZE", 50, "flag",
                    "Conclua seu 1º treino realizado na planilha.", 1, "treino", null, false),
            new BadgeDef("TEN_SESSIONS", "Ritmo Engrenado", "START", "BRONZE", 100, "bolt",
                    "Complete 10 treinos registrados como realizados.", 10, "treinos", null, false),
            new BadgeDef("FIFTY_SESSIONS", "Atleta Consistente", "START", "OURO", 400, "military_tech",
                    "Complete 50 treinos realizados no sistema.", 50, "treinos", null, false),
            new BadgeDef("CENTURY_SESSIONS", "Centurião EFRA", "START", "LENDARIO", 800, "workspace_premium",
                    "Complete 100 treinos realizados.", 100, "treinos", null, false),
            new BadgeDef("EVENT_PLANNER", "Foco no Alvo", "START", "BRONZE", 100, "target",
                    "Cadastre pelo menos 1 Evento Esportivo no calendário.", 1, "evento", null, false),
            new BadgeDef("TWENTY_FIVE_SESSIONS", "Embalado (25 Treinos)", "START", "BRONZE", 180, "bolt",
                    "Conclua 25 treinos registrados como realizados.", 25, "treinos", null, false),
            new BadgeDef("TWO_HUNDRED_SESSIONS", "Máquina de Treinar (200)", "START", "LENDARIO", 1200, "workspace_premium",
                    "Complete 200 treinos realizados no sistema.", 200, "treinos", null, false),
            new BadgeDef("TRIPLE_THREAT", "Atleta Completo (3 Modalidades)", "START", "PRATA", 220, "diversity_3",
                    "Realize treinos em pelo menos 3 pilares diferentes (Corrida, Bike, Natação ou Força).", 3, "mod", null, false),
            new BadgeDef("ALL_ROUNDER_4", "Polivalente (4 Frentes)", "START", "OURO", 400, "stars",
                    "Realize treinos em todos os 4 pilares: Corrida, Ciclismo, Natação e Força.", 4, "mod", null, false),
            new BadgeDef("VOICE_OF_ATHLETE", "Diário do Atleta", "START", "BRONZE", 100, "rate_review",
                    "Registre seu feedback ou anotações em 10 treinos realizados.", 10, "treinos", null, false),

            // 2. CORRIDA (RUN_WALK) — Tiros, Distâncias Clássicas, Pace & Longões (Zero Duplicatas)
            new BadgeDef("RUN_400M", "Tiro 400 m", "RUN_WALK", "BRONZE", 60, "sprint",
                    "Complete ou registre sua melhor marca nos 400 m.", 1, "marca", "RUN_400M", true),
            new BadgeDef("RUN_800M", "Tiro 800 m", "RUN_WALK", "BRONZE", 70, "sprint",
                    "Complete ou registre sua melhor marca nos 800 m.", 1, "marca", "RUN_800M", true),
            new BadgeDef("RUN_1000M", "Tiro 1.000 m", "RUN_WALK", "BRONZE", 80, "sprint",
                    "Complete ou registre sua melhor marca nos 1.000 m.", 1, "marca", "RUN_1000M", true),
            new BadgeDef("RUN_1K", "Melhor 1 km", "RUN_WALK", "BRONZE", 80, "timer",
                    "Complete 1 km contínuo e registre seu menor tempo.", 1, "km", "RUN_1K", true),
            new BadgeDef("RUN_3K", "Desafio 3 km", "RUN_WALK", "BRONZE", 100, "directions_run",
                    "Complete uma corrida de pelo menos 3 km.", 3, "km", "RUN_3K", true),
            new BadgeDef("RUN_5K", "Primeiros 5 km", "RUN_WALK", "BRONZE", 120, "directions_run",
                    "Complete 5 km em uma sessão e registre sua melhor marca.", 5, "km", "RUN_5K", true),
            new BadgeDef("RUN_10K", "Corredor 10 km", "RUN_WALK", "PRATA", 220, "directions_run",
                    "Complete 10 km em uma sessão e acompanhe seu recorde.", 10, "km", "RUN_10K", true),
            new BadgeDef("RUN_15K", "Resistência 15 km", "RUN_WALK", "PRATA", 300, "directions_run",
                    "Complete 15 km em uma sessão e registre seu tempo.", 15, "km", "RUN_15K", true),
            new BadgeDef("RUN_21K", "Meia Maratonista (21,1 km)", "RUN_WALK", "OURO", 450, "emoji_events",
                    "Complete a Meia Maratona (21,1 km) e salve sua marca.", 21.1, "km", "RUN_21K", true),
            new BadgeDef("RUN_42K", "Maratonista (42,2 km)", "RUN_WALK", "LENDARIO", 1000, "trophy",
                    "Complete a Maratona (42,2 km) e registre seu tempo histórico.", 42.2, "km", "RUN_42K", true),
            new BadgeDef("RUN_BEST_PACE_5K", "Melhor Pace (≥ 5 km)", "RUN_WALK", "OURO", 350, "speed",
                    "Registre seu melhor pace médio em corridas de 5 km ou mais.", 1, "marca", "RUN_BEST_PACE_5K", true),
            new BadgeDef("RUN_MAX_DIST", "Maior Distância (Longão)", "RUN_WALK", "PRATA", 200, "straighten",
                    "Superar seu recorde de distância máxima em uma corrida.", 1, "marca", "RUN_MAX_DIST", true),
            new BadgeDef("RUN_MAX_TIME", "Maior Tempo Correndo", "RUN_WALK", "PRATA", 180, "schedule",
                    "Registre a maior duração contínua em um treino de corrida.", 1, "marca", "RUN_MAX_TIME", true),
            new BadgeDef("RUN_MAX_ELEV", "Maior Elevação em Corrida", "RUN_WALK", "PRATA", 220, "terrain",
                    "Conquiste seu maior ganho de elevação em uma única corrida.", 1, "marca", "RUN_MAX_ELEV", true),
            new BadgeDef("RUN_100K_MONTH", "Centena no Asfalto", "RUN_WALK", "OURO", 350, "route",
                    "Acumule 100 km de corrida dentro de um único mês.", 100, "km", null, false),
            new BadgeDef("RUN_TOTAL_100K", "Primeiros 100 km na Rua", "RUN_WALK", "BRONZE", 150, "directions_run",
                    "Acumule 100 km totais somados em corridas e caminhadas realizadas.", 100, "km", null, false),
            new BadgeDef("RUN_TOTAL_500K", "Meio Milhar (500 km)", "RUN_WALK", "PRATA", 320, "route",
                    "Acumule 500 km totais em treinos de corrida realizados.", 500, "km", null, false),
            new BadgeDef("RUN_TOTAL_1000K", "Clube dos 1.000 km Corridos", "RUN_WALK", "OURO", 600, "emoji_events",
                    "Acumule 1.000 km totais em sessões de corrida no sistema.", 1000, "km", null, false),
            new BadgeDef("RUN_TRAIL_BLAZER", "Desbravador de Trilhas", "RUN_WALK", "BRONZE", 140, "terrain",
                    "Conclua 3 sessões realizadas de Trail Run ou Trilha / Hike.", 3, "treinos", null, false),
            new BadgeDef("RUN_200K_MONTH", "Mês Épico (200 km)", "RUN_WALK", "OURO", 450, "calendar_month",
                    "Acumule 200 km de corrida dentro de um único mês.", 200, "km", null, false),
            new BadgeDef("RUN_CLIMBER_1000M", "Cabra da Montanha (1.000 m+)", "RUN_WALK", "PRATA", 240, "landscape",
                    "Acumule 1.000 m de elevação positiva somada em corridas.", 1000, "m", null, false),
            new BadgeDef("RUN_SPEEDSTER_10", "Rei da Pista (10 Tiros)", "RUN_WALK", "PRATA", 220, "sprint",
                    "Conclua 10 sessões intervaladas ou de tiros em Z5 na corrida.", 10, "sess", null, false),
            new BadgeDef("RUN_SUB6_PACE", "Pace Sub-6:00/km", "RUN_WALK", "BRONZE", 120, "speed",
                    "Conclua uma corrida de ≥ 5 km com pace médio real abaixo de 06:00 /km.", 1, "marca", null, false),
            new BadgeDef("RUN_SUB5_PACE", "Barreira dos 5:00/km", "RUN_WALK", "PRATA", 240, "speed",
                    "Conclua uma corrida de ≥ 5 km com pace médio real abaixo de 05:00 /km.", 1, "marca", null, false),
            new BadgeDef("RUN_SUB430_PACE", "Expresso Sub-4:30/km", "RUN_WALK", "OURO", 420, "speed",
                    "Sustente pace médio real abaixo de 04:30 /km em uma corrida de ≥ 5 km.", 1, "marca", null, false),
            new BadgeDef("RUN_SUB4_PACE", "Foguete Sub-4:00/km", "RUN_WALK", "LENDARIO", 800, "flash_on",
                    "Sustente pace médio real abaixo de 04:00 /km em uma corrida de ≥ 5 km.", 1, "marca", null, false),
            new BadgeDef("RUN_SUB45_10K", "10K Sub-45 min", "RUN_WALK", "OURO", 500, "emoji_events",
                    "Corra ≥ 10 km sustentando pace médio real de até 04:30 /km.", 1, "marca", null, false),
            new BadgeDef("RUN_KM_FLASH_330", "Km Relâmpago (< 3:30)", "RUN_WALK", "LENDARIO", 650, "bolt",
                    "Registre um melhor quilômetro abaixo de 03:30 /km em uma corrida.", 1, "marca", null, false),
            new BadgeDef("RUN_CADENCE_180", "Metrônomo 180 spm", "RUN_WALK", "PRATA", 260, "directions_run",
                    "Conclua 5 corridas sustentando cadência ótima ≥ 180 spm.", 5, "sess", null, false),
            new BadgeDef("RUN_CADENCE_ELITE", "Cadência de Elite (185+ spm)", "RUN_WALK", "OURO", 380, "sprint",
                    "Complete uma corrida de ≥ 5 km com cadência média real ≥ 185 spm.", 1, "marca", null, false),
            new BadgeDef("RUN_Z2_MASTER", "Motor Aeróbio Puro (Z2)", "RUN_WALK", "BRONZE", 150, "favorite",
                    "Conclua 10 corridas regenerativas/base focadas em Zona 2.", 10, "sess", null, false),
            new BadgeDef("RUN_LOW_HR_HERO", "Coração Econômico (< 145 bpm)", "RUN_WALK", "PRATA", 240, "monitor_heart",
                    "Corra ≥ 10 km mantendo FC média real de até 145 bpm.", 1, "marca", null, false),
            new BadgeDef("RUN_TEMPO_MASTER", "Relógio Suíço no Limiar", "RUN_WALK", "PRATA", 250, "schedule",
                    "Conclua 10 treinos de Tempo Run / Limiar realizados na corrida.", 10, "sess", null, false),
            new BadgeDef("RUN_Z5_HUNTER", "Soprador de VO2máx (30 min Z5)", "RUN_WALK", "OURO", 360, "whatshot",
                    "Acumule 30 minutos reais em Zona 5 somados nas suas corridas.", 30, "min", null, false),
            new BadgeDef("RUN_Z4_ENGINE", "Trator de Limiar (120 min Z4)", "RUN_WALK", "OURO", 400, "local_fire_department",
                    "Acumule 120 minutos (2h) reais em Zona 4 nas corridas.", 120, "min", null, false),
            new BadgeDef("RUN_PACE_SNIPER", "Pace Sniper (±5s do Alvo)", "RUN_WALK", "PRATA", 260, "my_location",
                    "Acerte o pace planejado com margem de até ±5 seg/km em 5 corridas.", 5, "sess", null, false),
            new BadgeDef("RUN_LONG_STRONG", "Longão de Respeito (25 km+)", "RUN_WALK", "OURO", 480, "hiking",
                    "Complete um longão de corrida de pelo menos 25 km em uma sessão.", 25, "km", null, false),
            new BadgeDef("RUN_ULTRA_35K", "Além do Muro (35 km+)", "RUN_WALK", "LENDARIO", 850, "trophy",
                    "Corra 35 km ou mais em um único treino superando o muro da maratona.", 35, "km", null, false),
            new BadgeDef("RUN_FIVE_LONGS", "Fundo de Titânio (5× 15 km+)", "RUN_WALK", "OURO", 420, "route",
                    "Conclua 5 treinos longos de corrida com 15 km ou mais.", 5, "sess", null, false),
            new BadgeDef("RUN_TREADMILL_MASTER", "Domador da Esteira (10 Sessões)", "RUN_WALK", "BRONZE", 130, "directions_run",
                    "Conclua 10 corridas realizadas na esteira mantendo a consistência indoor.", 10, "sess", null, false),
            new BadgeDef("RUN_MOUNTAIN_KING", "Cabra Alfa (500 m+ em 1 Dia)", "RUN_WALK", "OURO", 380, "terrain",
                    "Conquiste 500 m ou mais de ganho de elevação em uma única corrida.", 500, "m", null, false),
            new BadgeDef("RUN_TRAIL_50K", "Ultra das Trilhas (50 km Trail)", "RUN_WALK", "PRATA", 300, "forest",
                    "Acumule 50 km totais realizados em Trail Run ou Trilha.", 50, "km", null, false),
            new BadgeDef("RUN_SESSIONS_25", "Corredor Assíduo (25 Corridas)", "RUN_WALK", "BRONZE", 160, "directions_run",
                    "Conclua 25 sessões de corrida realizadas.", 25, "sess", null, false),
            new BadgeDef("RUN_SESSIONS_75", "Viciado no Asfalto (75 Corridas)", "RUN_WALK", "OURO", 450, "directions_run",
                    "Conclua 75 sessões de corrida realizadas.", 75, "sess", null, false),
            new BadgeDef("RUN_TOTAL_2000K", "Volta no Estado (2.000 km)", "RUN_WALK", "LENDARIO", 1100, "public",
                    "Acumule 2.000 km totais somados em treinos de corrida no sistema.", 2000, "km", null, false),
            new BadgeDef("RUN_SUNDAY_CLUB", "Clube do Longão de Domingo", "RUN_WALK", "PRATA", 220, "wb_sunny",
                    "Realize 10 corridas aos Domingos mantendo o ritual do longão.", 10, "sess", null, false),
            new BadgeDef("RUN_ZERO_STOP", "Sensação Perfeita (10× Nota 5)", "RUN_WALK", "BRONZE", 150, "sentiment_very_satisfied",
                    "Finalize 10 corridas avaliando sua sensação com nota máxima (5/5).", 10, "sess", null, false),

            // 3. CICLISMO (CYCLING) — Distâncias, Elevação, Velocidade & Potência
            new BadgeDef("BIKE_40K", "Pelotão 40K", "CYCLING", "BRONZE", 100, "directions_bike",
                    "Pedale pelo menos 40 km em uma única sessão.", 40, "km", null, false),
            new BadgeDef("BIKE_100K", "Gran Fondo 100K", "CYCLING", "OURO", 450, "directions_bike",
                    "Conclua um pedal de 100 km ou mais no mesmo dia.", 100, "km", null, false),
            new BadgeDef("BIKE_MAX_DIST", "Maior Distância em 1 Dia", "CYCLING", "PRATA", 220, "route",
                    "Registre sua maior distância percorrida em um único pedal.", 1, "marca", "BIKE_MAX_DIST", true),
            new BadgeDef("BIKE_MAX_TIME", "Maior Tempo na Bicicleta", "CYCLING", "PRATA", 200, "schedule",
                    "Registre seu treino de ciclismo com maior duração.", 1, "marca", "BIKE_MAX_TIME", true),
            new BadgeDef("BIKE_MAX_ELEV", "Rei da Montanha (Elevação)", "CYCLING", "OURO", 350, "landscape",
                    "Alcance seu maior ganho de elevação acumulada no ciclismo.", 1, "marca", "BIKE_MAX_ELEV", true),
            new BadgeDef("BIKE_BEST_SPD_20K", "Vel. Média (> 20 km)", "CYCLING", "BRONZE", 140, "speed",
                    "Registre sua maior velocidade média em pedais acima de 20 km.", 1, "marca", "BIKE_BEST_SPD_20K", true),
            new BadgeDef("BIKE_BEST_SPD_40K", "Vel. Média (> 40 km)", "CYCLING", "OURO", 320, "speed",
                    "Registre sua maior velocidade média em pedais acima de 40 km.", 1, "marca", "BIKE_BEST_SPD_40K", true),
            new BadgeDef("BIKE_PWR_5S", "Potência 5 seg (Sprint)", "CYCLING", "BRONZE", 140, "bolt",
                    "Registre seu pico máximo de potência de sprint (5 s).", 1, "marca", "BIKE_PWR_5S", true),
            new BadgeDef("BIKE_PWR_1M", "Potência 1 min (Anaeróbio)", "CYCLING", "PRATA", 200, "bolt",
                    "Registre sua melhor potência anaeróbia sustentada em 1 min.", 1, "marca", "BIKE_PWR_1M", true),
            new BadgeDef("BIKE_PWR_5M", "Potência 5 min (VO2Max)", "CYCLING", "PRATA", 260, "bolt",
                    "Registre sua melhor potência aeróbia máxima em 5 min.", 1, "marca", "BIKE_PWR_5M", true),
            new BadgeDef("BIKE_PWR_20M_FTP", "Motor FTP (20 min)", "CYCLING", "OURO", 400, "electric_bolt",
                    "Registre sua maior potência média de 20 min / FTP no ciclismo.", 1, "marca", "BIKE_PWR_20M_FTP", true),
            new BadgeDef("BIKE_PWR_60M", "Potência 60 min (Limiar)", "CYCLING", "LENDARIO", 600, "electric_bolt",
                    "Registre sua melhor potência sustentada por 60 minutos.", 1, "marca", "BIKE_PWR_60M", true),
            new BadgeDef("BIKE_60K", "Pelotão 60K", "CYCLING", "BRONZE", 160, "directions_bike",
                    "Pedale pelo menos 60 km em uma única sessão.", 60, "km", null, false),
            new BadgeDef("BIKE_160K", "Century Ride (160 km)", "CYCLING", "LENDARIO", 750, "directions_bike",
                    "Conclua um pedal épico de 160 km ou mais no mesmo dia.", 160, "km", null, false),
            new BadgeDef("BIKE_TOTAL_500K", "500 km de Pedal", "CYCLING", "BRONZE", 180, "route",
                    "Acumule 500 km totais pedalados em treinos realizados.", 500, "km", null, false),
            new BadgeDef("BIKE_TOTAL_2000K", "Passista 2.000 km", "CYCLING", "OURO", 500, "route",
                    "Acumule 2.000 km totais em sessões de ciclismo realizadas.", 2000, "km", null, false),
            new BadgeDef("BIKE_TOTAL_5000K", "Lenda do Pelotão (5.000 km)", "CYCLING", "LENDARIO", 900, "trophy",
                    "Acumule 5.000 km totais pedalados no sistema.", 5000, "km", null, false),
            new BadgeDef("BIKE_ELEV_5000M", "Escalador HC (5.000 m D+)", "CYCLING", "OURO", 420, "landscape",
                    "Acumule 5.000 m de ganho de elevação em treinos de ciclismo.", 5000, "m", null, false),
            new BadgeDef("BIKE_VIRTUAL_10", "Mestre do Rolo (10 Sessões)", "CYCLING", "BRONZE", 130, "pedal_bike",
                    "Conclua 10 sessões realizadas de Ciclismo Virtual / Rolo indoor.", 10, "sess", null, false),
            new BadgeDef("BIKE_MTB_GRAVEL_5", "Alma Off-Road (MTB/Gravel)", "CYCLING", "BRONZE", 150, "terrain",
                    "Conclua 5 pedais realizados de Mountain Bike ou Gravel.", 5, "sess", null, false),

            // 4. NATAÇÃO (SWIMMING) — Provas Clássicas, Pace & Metragem
            new BadgeDef("SWIM_50M", "Velocidade 50 m", "SWIMMING", "BRONZE", 80, "pool",
                    "Registre seu melhor tempo nos 50 m de natação.", 1, "marca", "SWIM_50M", true),
            new BadgeDef("SWIM_100M", "Série 100 m", "SWIMMING", "BRONZE", 100, "pool",
                    "Registre seu melhor tempo nos 100 m de natação.", 1, "marca", "SWIM_100M", true),
            new BadgeDef("SWIM_200M", "Série 200 m", "SWIMMING", "BRONZE", 120, "pool",
                    "Registre seu melhor tempo nos 200 m de natação.", 1, "marca", "SWIM_200M", true),
            new BadgeDef("SWIM_400M", "Prova 400 m", "SWIMMING", "PRATA", 180, "pool",
                    "Nade 400 m ou mais e registre sua melhor marca.", 400, "m", "SWIM_400M", true),
            new BadgeDef("SWIM_800M", "Fundo 800 m", "SWIMMING", "PRATA", 220, "pool",
                    "Nade 800 m ou mais e registre seu melhor tempo.", 800, "m", "SWIM_800M", true),
            new BadgeDef("SWIM_1500M", "Águas Profundas (1.500 m)", "SWIMMING", "OURO", 320, "pool",
                    "Nade pelo menos 1.500 m em uma sessão e registre sua marca.", 1500, "m", "SWIM_1500M", true),
            new BadgeDef("SWIM_3000M", "Travessia 3.000 m", "SWIMMING", "LENDARIO", 500, "waves",
                    "Nade 3.000 m ou mais em uma única sessão.", 3000, "m", null, false),
            new BadgeDef("SWIM_BEST_PACE", "Melhor Pace (/100m)", "SWIMMING", "PRATA", 250, "speed",
                    "Mantenha seu ritmo mais rápido por 100 m em ≥ 300 m nadados.", 1, "marca", "SWIM_BEST_PACE", true),
            new BadgeDef("SWIM_MAX_METERS", "Maior Metragem na Sessão", "SWIMMING", "PRATA", 200, "waves",
                    "Registre seu recorde de volume máximo em uma sessão na água.", 1, "marca", "SWIM_MAX_METERS", true),
            new BadgeDef("SWIM_2000M", "Fundo 2.000 m", "SWIMMING", "OURO", 350, "pool",
                    "Nade pelo menos 2.000 m em uma única sessão na água.", 2000, "m", null, false),
            new BadgeDef("SWIM_5000M", "Maratonista Aquático (5.000 m)", "SWIMMING", "LENDARIO", 700, "waves",
                    "Nade 5.000 m ou mais em uma única sessão contínua.", 5000, "m", null, false),
            new BadgeDef("SWIM_TOTAL_10K", "Peixe d'Água (10 km Totais)", "SWIMMING", "BRONZE", 140, "waves",
                    "Acumule 10 km (10.000 m) nadados em treinos realizados.", 10, "km", null, false),
            new BadgeDef("SWIM_TOTAL_50K", "Golfinho 50 km", "SWIMMING", "PRATA", 300, "waves",
                    "Acumule 50 km totais nadados em sessões realizadas.", 50, "km", null, false),
            new BadgeDef("SWIM_TOTAL_100K", "Poseidon (100 km na Água)", "SWIMMING", "LENDARIO", 650, "trophy",
                    "Acumule 100 km totais nadados no sistema.", 100, "km", null, false),
            new BadgeDef("SWIM_OPEN_WATER", "Águas Abertas Sem Medo", "SWIMMING", "PRATA", 200, "sailing",
                    "Conclua pelo menos 3 treinos realizados de Natação em Águas Abertas.", 3, "sess", null, false),

            // 5. MUSCULAÇÃO & MULTIESPORTE (GYM_MULTI)
            new BadgeDef("GYM_5_SESSIONS", "Base Blindada", "GYM_MULTI", "BRONZE", 120, "fitness_center",
                    "Conclua 5 treinos de Musculação / Força.", 5, "sess", null, false),
            new BadgeDef("TRI_BRICK", "Espírito Multiesporte", "GYM_MULTI", "PRATA", 250, "sync_alt",
                    "Realize pelo menos 1 treino de Triathlon / Multiesporte.", 1, "sess", null, false),
            new BadgeDef("GYM_MAX_TONNAGE", "Titã de Aço (Tonelagem)", "GYM_MULTI", "OURO", 350, "fitness_center",
                    "Registre sua maior tonelagem acumulada em um treino de força.", 1, "marca", "GYM_MAX_TONNAGE", true),
            new BadgeDef("GYM_SQUAT_1RM", "Agachamento (Carga Máx.)", "GYM_MULTI", "PRATA", 200, "exercise",
                    "Registre sua carga máxima (1RM ou série máxima) no Agachamento.", 1, "marca", "GYM_SQUAT_1RM", true),
            new BadgeDef("GYM_DEADLIFT_1RM", "Levantamento Terra (Máx.)", "GYM_MULTI", "OURO", 250, "exercise",
                    "Registre sua carga máxima no Levantamento Terra.", 1, "marca", "GYM_DEADLIFT_1RM", true),
            new BadgeDef("GYM_BENCH_1RM", "Supino (Carga Máx.)", "GYM_MULTI", "PRATA", 200, "exercise",
                    "Registre sua carga máxima no Supino.", 1, "marca", "GYM_BENCH_1RM", true),
            new BadgeDef("GYM_OHP_1RM", "Desenvolvimento (Máx.)", "GYM_MULTI", "BRONZE", 150, "exercise",
                    "Registre sua carga máxima no Desenvolvimento de ombros.", 1, "marca", "GYM_OHP_1RM", true),
            new BadgeDef("GYM_ROW_1RM", "Remada (Carga Máx.)", "GYM_MULTI", "BRONZE", 150, "exercise",
                    "Registre sua carga máxima na Remada.", 1, "marca", "GYM_ROW_1RM", true),
            new BadgeDef("GYM_MAX_PUSHUPS", "Máximo de Flexões Seguidas", "GYM_MULTI", "BRONZE", 120, "accessibility_new",
                    "Registre seu recorde de repetições seguidas na Flexão de braço.", 1, "marca", "GYM_MAX_PUSHUPS", true),
            new BadgeDef("GYM_MAX_PULLUPS", "Máximo de Barras Fixas", "GYM_MULTI", "PRATA", 220, "accessibility_new",
                    "Registre seu recorde de repetições seguidas na Barra Fixa.", 1, "marca", "GYM_MAX_PULLUPS", true),
            new BadgeDef("GYM_MAX_CRUNCHES", "Máximo de Abdominais", "GYM_MULTI", "BRONZE", 120, "accessibility_new",
                    "Registre seu recorde máximo de repetições de Abdominais.", 1, "marca", "GYM_MAX_CRUNCHES", true),
            new BadgeDef("GYM_20_SESSIONS", "Corpo Blindado (20 Forças)", "GYM_MULTI", "PRATA", 240, "fitness_center",
                    "Conclua 20 treinos de Musculação, Força ou CrossFit.", 20, "sess", null, false),
            new BadgeDef("GYM_50_SESSIONS", "Colosso de Ferro (50 Forças)", "GYM_MULTI", "OURO", 450, "fitness_center",
                    "Conclua 50 treinos de força realizados.", 50, "sess", null, false),
            new BadgeDef("MOBILITY_ZEN_5", "Corpo & Mente (Yoga/Pilates)", "GYM_MULTI", "BRONZE", 120, "self_improvement",
                    "Conclua 5 sessões realizadas de Yoga, Pilates ou Mobilidade.", 5, "sess", null, false),
            new BadgeDef("HIIT_WARRIOR_5", "Motor Metabólico (5 HIITs)", "GYM_MULTI", "BRONZE", 140, "flash_on",
                    "Conclua 5 treinos realizados de HIIT ou Cardio.", 5, "sess", null, false),
            new BadgeDef("TRI_BRICK_5", "Engrenagem T2 (5 Multiesportes)", "GYM_MULTI", "PRATA", 320, "sync_alt",
                    "Complete 5 sessões de Triathlon ou Multiesporte realizados.", 5, "sess", null, false),
            new BadgeDef("TRI_BRICK_15", "Iron Athlete (15 Multiesportes)", "GYM_MULTI", "OURO", 550, "sync_alt",
                    "Complete 15 sessões de Triathlon / Multiesporte no sistema.", 15, "sess", null, false),
            new BadgeDef("FINISH_RACE_GOAL", "Cruzou a Linha de Chegada", "GYM_MULTI", "OURO", 500, "emoji_events",
                    "Conclua o treino do dia da prova de pelo menos 1 Evento cadastrado.", 1, "prova", null, false),

            // 6. CONSISTÊNCIA & VOLUME (CONSISTENCY)
            new BadgeDef("WEEK_WARRIOR", "Semana 100% Verde", "CONSISTENCY", "PRATA", 180, "verified",
                    "Feche semanas inteiras cumprindo todos os treinos planejados.", 1, "sem", "CONSISTENCY_GREEN_WEEKS_STREAK", false),
            new BadgeDef("CONSISTENCY_WEEK_KM", "Maior Volume Semanal (km)", "CONSISTENCY", "PRATA", 220, "calendar_view_week",
                    "Acumule sua maior quilometragem somada dentro de uma semana.", 1, "marca", "CONSISTENCY_WEEK_KM", false),
            new BadgeDef("CONSISTENCY_WEEK_HOURS", "Maior Volume Semanal (Horas)", "CONSISTENCY", "PRATA", 220, "hourglass_top",
                    "Acumule seu maior total de horas treinadas em uma semana.", 1, "marca", "CONSISTENCY_WEEK_HOURS", false),
            new BadgeDef("CONSISTENCY_MONTH_KM", "Maior Volume Mensal (km)", "CONSISTENCY", "OURO", 350, "calendar_month",
                    "Alcance sua maior quilometragem total dentro de um mês.", 1, "marca", "CONSISTENCY_MONTH_KM", false),
            new BadgeDef("CONSISTENCY_DAY_STREAK", "Sequência Máxima de Dias", "CONSISTENCY", "BRONZE", 120, "local_fire_department",
                    "Registre sua maior sequência consecutiva de dias treinando.", 1, "dias", "CONSISTENCY_DAY_STREAK", false),
            new BadgeDef("STREAK_7D", "Semana Imparável (7 dias)", "CONSISTENCY", "PRATA", 300, "local_fire_department",
                    "Treine 7 dias seguidos mantendo consistência máxima.", 7, "dias", null, false),
            new BadgeDef("STREAK_30D", "Hábito Inquebrável (30 dias)", "CONSISTENCY", "LENDARIO", 1000, "whatshot",
                    "Alcance uma sequência de 30 dias seguidos treinando.", 30, "dias", null, false),
            new BadgeDef("STREAK_14D", "Quinzena de Aço (14 dias)", "CONSISTENCY", "OURO", 500, "local_fire_department",
                    "Treine 14 dias consecutivos sem quebrar a sequência.", 14, "dias", null, false),
            new BadgeDef("WEEK_WARRIOR_4", "Mês Impecável (4 Semanas)", "CONSISTENCY", "OURO", 420, "verified",
                    "Feche 4 semanas inteiras cumprindo 100% dos treinos planejados.", 4, "sem", null, false),
            new BadgeDef("WEEK_WARRIOR_12", "Trimestre Perfeito (12 Semanas)", "CONSISTENCY", "LENDARIO", 900, "verified",
                    "Feche 12 semanas cumprindo todos os treinos programados.", 12, "sem", null, false),
            new BadgeDef("WEEKEND_WARRIOR_5", "Rei do Fim de Semana", "CONSISTENCY", "BRONZE", 150, "weekend",
                    "Treine no Sábado e no Domingo do mesmo fim de semana por 5 vezes.", 5, "fds", null, false),
            new BadgeDef("TOTAL_HOURS_25", "25 Horas no Relógio", "CONSISTENCY", "BRONZE", 140, "timer",
                    "Acumule 25 horas totais de treinos realizados.", 25, "h", null, false),
            new BadgeDef("TOTAL_HOURS_100", "Centena de Horas (100h)", "CONSISTENCY", "OURO", 420, "schedule",
                    "Acumule 100 horas totais de treinos realizados.", 100, "h", null, false),
            new BadgeDef("TOTAL_TSS_2000", "Motor de Carga (2.000 TSS)", "CONSISTENCY", "PRATA", 260, "electric_bolt",
                    "Acumule 2.000 pontos de TSS real em treinos executados.", 2000, "TSS", null, false),
            new BadgeDef("TOTAL_TSS_10000", "Potência Crônica (10.000 TSS)", "CONSISTENCY", "LENDARIO", 850, "electric_bolt",
                    "Acumule 10.000 pontos de TSS acumulado no sistema.", 10000, "TSS", null, false)
    );

    @Transactional
    public Map<String, Object> evaluateAndGetBadges(Long athleteId) {
        return evaluateAndGetBadges(athleteId, false);
    }

    @Transactional
    public Map<String, Object> evaluateAndGetBadges(Long athleteId, boolean recalculateRecordsFromHistory) {
        Athlete athlete = athleteRepository.findById(athleteId).orElse(null);
        List<PersonalRecord> prs = recalculateRecordsFromHistory
                ? personalRecordService.recalculateAllFromHistory(athleteId)
                : personalRecordService.ensureAndGetRecords(athleteId);

        Map<String, PersonalRecord> recordMap = new HashMap<>();
        for (PersonalRecord pr : prs) {
            recordMap.put(pr.getRecordKey(), pr);
        }

        List<WorkoutSession> sessions = workoutRepository.findByAthleteId(athleteId);
        List<TargetGoal> goals = goalRepository.findByAthleteId(athleteId);

        Map<String, AthleteBadge> persistedMap = new HashMap<>();
        for (AthleteBadge b : badgeRepository.findByAthleteId(athleteId)) {
            persistedMap.put(b.getBadgeKey(), b);
        }

        int realizedCount = 0;
        double maxRunDist = 0;
        double maxRunSingleElev = 0;
        double totalRunKm = 0;
        double totalRunElevM = 0;
        double totalTrailKm = 0;
        int runSessionsCount = 0;
        int trailRunCount = 0;
        int treadmillRunCount = 0;
        int runSpeedSessionsCount = 0;
        int runTempoSessionsCount = 0;
        int runZ2SessionsCount = 0;
        int runCadence180Count = 0;
        int runCadenceEliteHit = 0;
        int runSub6Hit = 0;
        int runSub5Hit = 0;
        int runSub430Hit = 0;
        int runSub4Hit = 0;
        int runSub45_10kHit = 0;
        int runBestKm330Hit = 0;
        int runLowHrHeroHit = 0;
        int runPaceSniperCount = 0;
        int runFiveLongsCount = 0;
        int runSundayCount = 0;
        int runMaxRatingCount = 0;
        int runZ5SecondsTotal = 0;
        int runZ4SecondsTotal = 0;
        Map<String, Double> runMonthKm = new HashMap<>();

        double maxBikeDist = 0;
        double totalBikeKm = 0;
        double totalBikeElevM = 0;
        int virtualBikeCount = 0;
        int mtbGravelCount = 0;

        double maxSwimMeters = 0;
        double totalSwimKm = 0;
        int openWaterSwimCount = 0;

        int gymSessionsCount = 0;
        int mobilityZenCount = 0;
        int hiitCardioCount = 0;
        int multiSessionsCount = 0;
        int feedbackSessionsCount = 0;
        int totalActualMinutes = 0;
        int totalActualTss = 0;
        int raceFinishCount = 0;
        Set<String> corePillars = new HashSet<>();

        Set<LocalDate> trainedDays = new TreeSet<>();
        Map<LocalDate, Boolean> weekHasWorkouts = new HashMap<>();
        Map<LocalDate, Boolean> weekAllRealized = new HashMap<>();

        Map<String, LocalDate> unlockDateHint = new HashMap<>();
        Map<String, Long> unlockWorkoutHint = new HashMap<>();

        List<WorkoutSession> sorted = new ArrayList<>(sessions);
        sorted.sort(Comparator.comparing(WorkoutSession::getDate, Comparator.nullsLast(Comparator.naturalOrder())));

        for (WorkoutSession s : sorted) {
            boolean realized = isRealized(s);
            if (s.getDate() != null) {
                LocalDate monday = s.getDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                weekHasWorkouts.put(monday, true);
                if (!realized) {
                    weekAllRealized.put(monday, false);
                } else {
                    weekAllRealized.putIfAbsent(monday, true);
                }
            }

            if (!realized) continue;

            realizedCount++;
            if (s.getDate() != null) trainedDays.add(s.getDate());
            LocalDate wDate = s.getDate() != null ? s.getDate() : LocalDate.now();
            if (s.getFeedbackRating() != null || (s.getAthleteFeedbackNotes() != null && !s.getAthleteFeedbackNotes().isBlank())) {
                feedbackSessionsCount++;
                if (feedbackSessionsCount == 10) {
                    unlockDateHint.putIfAbsent("VOICE_OF_ATHLETE", wDate);
                    unlockWorkoutHint.putIfAbsent("VOICE_OF_ATHLETE", s.getId());
                }
            }
            if (s.getActualDurationMinutes() != null) totalActualMinutes += s.getActualDurationMinutes();
            if (s.getActualTss() != null) totalActualTss += s.getActualTss();
            if (s.getTitle() != null && s.getTitle().toUpperCase().startsWith("PROVA ALVO:")) {
                raceFinishCount++;
                unlockDateHint.putIfAbsent("FINISH_RACE_GOAL", wDate);
                unlockWorkoutHint.putIfAbsent("FINISH_RACE_GOAL", s.getId());
            }

            String modUpper = s.getModality() != null ? s.getModality().toUpperCase() : "";
            String grp = resolveGroup(s.getModality());
            double dist = s.getActualDistanceKm() != null ? s.getActualDistanceKm() : 0.0;
            double elev = s.getActualElevationGainM() != null ? s.getActualElevationGainM() : 0.0;

            if ("RUN_WALK".equals(grp)) {
                corePillars.add("RUN_WALK");
                boolean isPureRun = !modUpper.equals("WALK") && !modUpper.equals("HIKE");
                if (dist > maxRunDist) maxRunDist = dist;
                if (elev > maxRunSingleElev) maxRunSingleElev = elev;
                totalRunKm += dist;
                totalRunElevM += elev;
                if (modUpper.equals("TRAILRUN") || modUpper.equals("HIKE")) {
                    trailRunCount++;
                    totalTrailKm += dist;
                }
                if (modUpper.equals("TREADMILLRUN")) treadmillRunCount++;

                if (isPureRun) {
                    runSessionsCount++;
                    if (dist >= 15.0) runFiveLongsCount++;
                    if (s.getDate() != null && s.getDate().getDayOfWeek() == DayOfWeek.SUNDAY) runSundayCount++;
                    if (s.getFeedbackRating() != null && s.getFeedbackRating() >= 5) runMaxRatingCount++;

                    if ("INTERVALADO_Z5".equalsIgnoreCase(s.getSessionType())
                            || (s.getTitle() != null && (s.getTitle().contains("Tiro") || s.getTitle().contains("Interval")))) {
                        runSpeedSessionsCount++;
                    }
                    if ("TEMPO_RUN".equalsIgnoreCase(s.getSessionType())) {
                        runTempoSessionsCount++;
                    }

                    int z2s = s.getZ2SecondsActual() != null ? s.getZ2SecondsActual() : 0;
                    int z4s = s.getZ4SecondsActual() != null ? s.getZ4SecondsActual() : 0;
                    int z5s = s.getZ5SecondsActual() != null ? s.getZ5SecondsActual() : 0;
                    runZ4SecondsTotal += z4s;
                    runZ5SecondsTotal += z5s;
                    int totalZSec = z2s + z4s + z5s
                            + (s.getZ1SecondsActual() != null ? s.getZ1SecondsActual() : 0)
                            + (s.getZ3SecondsActual() != null ? s.getZ3SecondsActual() : 0);
                    boolean mostlyZ2 = (totalZSec > 0 && z2s >= totalZSec * 0.60)
                            || ("REGENERATIVO".equalsIgnoreCase(s.getSessionType()) && (s.getActualHeartRateAvg() == null || s.getActualHeartRateAvg() <= 152))
                            || (s.getPlannedHeartRateZone() != null && s.getPlannedHeartRateZone().contains("2") && "COMPLETED".equalsIgnoreCase(s.getStatus()));
                    if (mostlyZ2) runZ2SessionsCount++;

                    Integer cad = s.getActualCadence();
                    if (cad != null) {
                        if (cad >= 180) runCadence180Count++;
                        if (cad >= 185 && dist >= 5.0) {
                            runCadenceEliteHit = 1;
                            unlockDateHint.putIfAbsent("RUN_CADENCE_ELITE", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_CADENCE_ELITE", s.getId());
                        }
                    }

                    if (dist >= 10.0 && s.getActualHeartRateAvg() != null && s.getActualHeartRateAvg() > 0 && s.getActualHeartRateAvg() <= 145) {
                        runLowHrHeroHit = 1;
                        unlockDateHint.putIfAbsent("RUN_LOW_HR_HERO", wDate);
                        unlockWorkoutHint.putIfAbsent("RUN_LOW_HR_HERO", s.getId());
                    }

                    Double paceSec = parsePaceSeconds(s.getActualPace());
                    if (paceSec == null && dist >= 1.0 && s.getActualDurationMinutes() != null && s.getActualDurationMinutes() > 0) {
                        double durSec = (s.getActualDurationSeconds() != null && s.getActualDurationSeconds() > 0)
                                ? s.getActualDurationSeconds()
                                : s.getActualDurationMinutes() * 60.0;
                        paceSec = durSec / dist;
                    }
                    if (paceSec != null && dist >= 5.0) {
                        if (paceSec < 360.0) {
                            runSub6Hit = 1;
                            unlockDateHint.putIfAbsent("RUN_SUB6_PACE", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_SUB6_PACE", s.getId());
                        }
                        if (paceSec < 300.0) {
                            runSub5Hit = 1;
                            unlockDateHint.putIfAbsent("RUN_SUB5_PACE", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_SUB5_PACE", s.getId());
                        }
                        if (paceSec < 270.0) {
                            runSub430Hit = 1;
                            unlockDateHint.putIfAbsent("RUN_SUB430_PACE", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_SUB430_PACE", s.getId());
                        }
                        if (paceSec < 240.0) {
                            runSub4Hit = 1;
                            unlockDateHint.putIfAbsent("RUN_SUB4_PACE", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_SUB4_PACE", s.getId());
                        }
                    }
                    if (paceSec != null && dist >= 10.0 && paceSec <= 270.0) {
                        runSub45_10kHit = 1;
                        unlockDateHint.putIfAbsent("RUN_SUB45_10K", wDate);
                        unlockWorkoutHint.putIfAbsent("RUN_SUB45_10K", s.getId());
                    }
                    Double bestKmSec = parsePaceSeconds(s.getActualBestKmPace());
                    if (bestKmSec != null && bestKmSec < 210.0) {
                        runBestKm330Hit = 1;
                        unlockDateHint.putIfAbsent("RUN_KM_FLASH_330", wDate);
                        unlockWorkoutHint.putIfAbsent("RUN_KM_FLASH_330", s.getId());
                    }
                    Double planPaceSec = parsePaceSeconds(s.getPlannedPace());
                    if (paceSec != null && planPaceSec != null && Math.abs(paceSec - planPaceSec) <= 5.0) {
                        runPaceSniperCount++;
                    }
                }

                if (s.getDate() != null) {
                    String ym = s.getDate().toString().substring(0, 7);
                    runMonthKm.merge(ym, dist, Double::sum);
                }
                if (dist >= 3.0) { unlockDateHint.putIfAbsent("RUN_3K", wDate); unlockWorkoutHint.putIfAbsent("RUN_3K", s.getId()); }
                if (dist >= 5.0) { unlockDateHint.putIfAbsent("RUN_5K", wDate); unlockWorkoutHint.putIfAbsent("RUN_5K", s.getId()); }
                if (dist >= 10.0) { unlockDateHint.putIfAbsent("RUN_10K", wDate); unlockWorkoutHint.putIfAbsent("RUN_10K", s.getId()); }
                if (dist >= 15.0) { unlockDateHint.putIfAbsent("RUN_15K", wDate); unlockWorkoutHint.putIfAbsent("RUN_15K", s.getId()); }
                if (dist >= 21.1) { unlockDateHint.putIfAbsent("RUN_21K", wDate); unlockWorkoutHint.putIfAbsent("RUN_21K", s.getId()); }
                if (dist >= 25.0) { unlockDateHint.putIfAbsent("RUN_LONG_STRONG", wDate); unlockWorkoutHint.putIfAbsent("RUN_LONG_STRONG", s.getId()); }
                if (dist >= 35.0) { unlockDateHint.putIfAbsent("RUN_ULTRA_35K", wDate); unlockWorkoutHint.putIfAbsent("RUN_ULTRA_35K", s.getId()); }
                if (dist >= 42.2) { unlockDateHint.putIfAbsent("RUN_42K", wDate); unlockWorkoutHint.putIfAbsent("RUN_42K", s.getId()); }
            } else if ("CYCLING".equals(grp)) {
                corePillars.add("CYCLING");
                if (dist > maxBikeDist) maxBikeDist = dist;
                totalBikeKm += dist;
                totalBikeElevM += elev;
                if (modUpper.equals("VIRTUALRIDE")) virtualBikeCount++;
                if (modUpper.equals("MOUNTAINBIKERIDE") || modUpper.equals("GRAVELRIDE")) mtbGravelCount++;
                if (dist >= 40.0) { unlockDateHint.putIfAbsent("BIKE_40K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_40K", s.getId()); }
                if (dist >= 60.0) { unlockDateHint.putIfAbsent("BIKE_60K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_60K", s.getId()); }
                if (dist >= 100.0) { unlockDateHint.putIfAbsent("BIKE_100K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_100K", s.getId()); }
                if (dist >= 160.0) { unlockDateHint.putIfAbsent("BIKE_160K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_160K", s.getId()); }
            } else if ("SWIMMING".equals(grp)) {
                corePillars.add("SWIMMING");
                double meters = dist * 1000.0;
                if (meters > maxSwimMeters) maxSwimMeters = meters;
                totalSwimKm += dist;
                if (modUpper.equals("OPENWATERSWIM")) openWaterSwimCount++;
                if (meters >= 400.0) { unlockDateHint.putIfAbsent("SWIM_400M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_400M", s.getId()); }
                if (meters >= 800.0) { unlockDateHint.putIfAbsent("SWIM_800M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_800M", s.getId()); }
                if (meters >= 1500.0) { unlockDateHint.putIfAbsent("SWIM_1500M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_1500M", s.getId()); }
                if (meters >= 2000.0) { unlockDateHint.putIfAbsent("SWIM_2000M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_2000M", s.getId()); }
                if (meters >= 3000.0) { unlockDateHint.putIfAbsent("SWIM_3000M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_3000M", s.getId()); }
                if (meters >= 5000.0) { unlockDateHint.putIfAbsent("SWIM_5000M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_5000M", s.getId()); }
            } else if ("GYM_STRENGTH".equals(grp)) {
                corePillars.add("GYM_STRENGTH");
                gymSessionsCount++;
                if (modUpper.equals("YOGA") || modUpper.equals("PILATES") || modUpper.equals("MOBILIDADE")) mobilityZenCount++;
                if (modUpper.equals("HIIT") || modUpper.equals("CARDIO")) hiitCardioCount++;
            } else if ("MULTISPORT".equals(grp)) {
                corePillars.add("CYCLING");
                corePillars.add("RUN_WALK");
                multiSessionsCount++;
                unlockDateHint.putIfAbsent("TRI_BRICK", wDate);
                unlockWorkoutHint.putIfAbsent("TRI_BRICK", s.getId());
            }

            if (realizedCount == 1) { unlockDateHint.putIfAbsent("FIRST_WORKOUT", wDate); unlockWorkoutHint.putIfAbsent("FIRST_WORKOUT", s.getId()); }
            if (realizedCount == 10) { unlockDateHint.putIfAbsent("TEN_SESSIONS", wDate); unlockWorkoutHint.putIfAbsent("TEN_SESSIONS", s.getId()); }
            if (realizedCount == 25) { unlockDateHint.putIfAbsent("TWENTY_FIVE_SESSIONS", wDate); unlockWorkoutHint.putIfAbsent("TWENTY_FIVE_SESSIONS", s.getId()); }
            if (realizedCount == 50) { unlockDateHint.putIfAbsent("FIFTY_SESSIONS", wDate); unlockWorkoutHint.putIfAbsent("FIFTY_SESSIONS", s.getId()); }
            if (realizedCount == 100) { unlockDateHint.putIfAbsent("CENTURY_SESSIONS", wDate); unlockWorkoutHint.putIfAbsent("CENTURY_SESSIONS", s.getId()); }
            if (realizedCount == 200) { unlockDateHint.putIfAbsent("TWO_HUNDRED_SESSIONS", wDate); unlockWorkoutHint.putIfAbsent("TWO_HUNDRED_SESSIONS", s.getId()); }
        }

        double maxRunMonthKm = runMonthKm.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);

        int greenWeeks = 0;
        for (LocalDate wk : weekHasWorkouts.keySet()) {
            if (Boolean.TRUE.equals(weekAllRealized.get(wk))) {
                greenWeeks++;
                unlockDateHint.putIfAbsent("WEEK_WARRIOR", wk);
            }
        }

        int maxDayStreak = 0;
        int cur = 0;
        LocalDate prev = null;
        for (LocalDate d : trainedDays) {
            if (prev != null && prev.plusDays(1).equals(d)) cur++;
            else cur = 1;
            if (cur > maxDayStreak) maxDayStreak = cur;
            prev = d;
        }

        int weekendDoubles = 0;
        Set<LocalDate> checkedWeekendMondays = new HashSet<>();
        for (LocalDate d : trainedDays) {
            LocalDate mon = d.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            if (checkedWeekendMondays.add(mon)) {
                if (trainedDays.contains(mon.plusDays(5)) && trainedDays.contains(mon.plusDays(6))) {
                    weekendDoubles++;
                }
            }
        }
        double totalHours = totalActualMinutes / 60.0;
        int eventsCount = goals.size();

        List<Map<String, Object>> badgeDtos = new ArrayList<>();
        List<AthleteBadge> newlyUnlocked = new ArrayList<>();
        int unlockedCount = 0;
        int xpTotal = 0;

        for (BadgeDef def : CATALOG) {
            PersonalRecord pr = def.recordKey() != null ? recordMap.get(def.recordKey()) : null;
            boolean prHasValue = pr != null && pr.getNumericValue() != null;

            double currentVal = switch (def.key()) {
                case "FIRST_WORKOUT", "TEN_SESSIONS", "TWENTY_FIVE_SESSIONS", "FIFTY_SESSIONS",
                        "CENTURY_SESSIONS", "TWO_HUNDRED_SESSIONS" -> realizedCount;
                case "EVENT_PLANNER" -> eventsCount > 0 ? 1 : 0;
                case "TRIPLE_THREAT", "ALL_ROUNDER_4" -> corePillars.size();
                case "VOICE_OF_ATHLETE" -> feedbackSessionsCount;
                case "RUN_3K", "RUN_5K", "RUN_10K", "RUN_15K", "RUN_21K", "RUN_42K" ->
                        prHasValue ? def.targetValue() : maxRunDist;
                case "RUN_LONG_STRONG", "RUN_ULTRA_35K" -> maxRunDist;
                case "RUN_100K_MONTH", "RUN_200K_MONTH" -> maxRunMonthKm;
                case "RUN_TOTAL_100K", "RUN_TOTAL_500K", "RUN_TOTAL_1000K", "RUN_TOTAL_2000K" -> totalRunKm;
                case "RUN_TRAIL_BLAZER" -> trailRunCount;
                case "RUN_TRAIL_50K" -> totalTrailKm;
                case "RUN_TREADMILL_MASTER" -> treadmillRunCount;
                case "RUN_CLIMBER_1000M" -> totalRunElevM;
                case "RUN_MOUNTAIN_KING" -> maxRunSingleElev;
                case "RUN_SPEEDSTER_10" -> runSpeedSessionsCount;
                case "RUN_TEMPO_MASTER" -> runTempoSessionsCount;
                case "RUN_Z2_MASTER" -> runZ2SessionsCount;
                case "RUN_Z5_HUNTER" -> runZ5SecondsTotal / 60.0;
                case "RUN_Z4_ENGINE" -> runZ4SecondsTotal / 60.0;
                case "RUN_SUB6_PACE" -> runSub6Hit;
                case "RUN_SUB5_PACE" -> runSub5Hit;
                case "RUN_SUB430_PACE" -> runSub430Hit;
                case "RUN_SUB4_PACE" -> runSub4Hit;
                case "RUN_SUB45_10K" -> runSub45_10kHit;
                case "RUN_KM_FLASH_330" -> runBestKm330Hit;
                case "RUN_CADENCE_180" -> runCadence180Count;
                case "RUN_CADENCE_ELITE" -> runCadenceEliteHit;
                case "RUN_LOW_HR_HERO" -> runLowHrHeroHit;
                case "RUN_PACE_SNIPER" -> runPaceSniperCount;
                case "RUN_FIVE_LONGS" -> runFiveLongsCount;
                case "RUN_SESSIONS_25", "RUN_SESSIONS_75" -> runSessionsCount;
                case "RUN_SUNDAY_CLUB" -> runSundayCount;
                case "RUN_ZERO_STOP" -> runMaxRatingCount;
                case "BIKE_40K", "BIKE_60K", "BIKE_100K", "BIKE_160K" -> maxBikeDist;
                case "BIKE_TOTAL_500K", "BIKE_TOTAL_2000K", "BIKE_TOTAL_5000K" -> totalBikeKm;
                case "BIKE_ELEV_5000M" -> totalBikeElevM;
                case "BIKE_VIRTUAL_10" -> virtualBikeCount;
                case "BIKE_MTB_GRAVEL_5" -> mtbGravelCount;
                case "SWIM_400M", "SWIM_800M", "SWIM_1500M" ->
                        prHasValue ? def.targetValue() : maxSwimMeters;
                case "SWIM_2000M", "SWIM_3000M", "SWIM_5000M" -> maxSwimMeters;
                case "SWIM_TOTAL_10K", "SWIM_TOTAL_50K", "SWIM_TOTAL_100K" -> totalSwimKm;
                case "SWIM_OPEN_WATER" -> openWaterSwimCount;
                case "GYM_5_SESSIONS", "GYM_20_SESSIONS", "GYM_50_SESSIONS" -> gymSessionsCount;
                case "MOBILITY_ZEN_5" -> mobilityZenCount;
                case "HIIT_WARRIOR_5" -> hiitCardioCount;
                case "TRI_BRICK", "TRI_BRICK_5", "TRI_BRICK_15" -> multiSessionsCount;
                case "FINISH_RACE_GOAL" -> raceFinishCount;
                case "WEEK_WARRIOR" -> prHasValue ? Math.max(greenWeeks, pr.getNumericValue()) : greenWeeks;
                case "WEEK_WARRIOR_4", "WEEK_WARRIOR_12" -> greenWeeks;
                case "CONSISTENCY_DAY_STREAK" -> prHasValue ? Math.max(maxDayStreak, pr.getNumericValue()) : maxDayStreak;
                case "STREAK_7D", "STREAK_14D", "STREAK_30D" -> maxDayStreak;
                case "WEEKEND_WARRIOR_5" -> weekendDoubles;
                case "TOTAL_HOURS_25", "TOTAL_HOURS_100" -> totalHours;
                case "TOTAL_TSS_2000", "TOTAL_TSS_10000" -> totalActualTss;
                default -> prHasValue ? 1.0 : 0.0;
            };

            boolean unlockedNow = (currentVal >= def.targetValue()) || prHasValue;
            AthleteBadge persisted = persistedMap.get(def.key());

            LocalDate bestDateHint = prHasValue && pr.getAchievedDate() != null
                    ? pr.getAchievedDate()
                    : unlockDateHint.getOrDefault(def.key(), LocalDate.now());
            Long bestWorkoutHint = prHasValue && pr.getWorkoutId() != null
                    ? pr.getWorkoutId()
                    : unlockWorkoutHint.get(def.key());

            if (unlockedNow && persisted == null && athlete != null) {
                persisted = AthleteBadge.builder()
                        .athlete(athlete)
                        .badgeKey(def.key())
                        .unlockedDate(bestDateHint)
                        .workoutId(bestWorkoutHint)
                        .build();
                newlyUnlocked.add(persisted);
                persistedMap.put(def.key(), persisted);
            }

            boolean isUnlocked = unlockedNow || persisted != null;
            if (isUnlocked) {
                unlockedCount++;
                xpTotal += def.xp();
            }

            double clampedCur = Math.min(def.targetValue(), currentVal);
            int pct = isUnlocked ? 100 : (int) Math.min(99, Math.round((clampedCur / def.targetValue()) * 100));

            String resolvedDate = null;
            if (prHasValue && pr.getAchievedDate() != null) {
                resolvedDate = pr.getAchievedDate().toString();
            } else if (persisted != null && persisted.getUnlockedDate() != null) {
                resolvedDate = persisted.getUnlockedDate().toString();
            }

            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("badgeKey", def.key());
            dto.put("title", def.title());
            dto.put("category", def.category());
            dto.put("tier", def.tier());
            dto.put("xp", def.xp());
            dto.put("icon", def.icon());
            dto.put("objectiveText", def.objectiveText());
            dto.put("targetValue", def.targetValue());
            dto.put("currentValue", Math.round(currentVal * 10.0) / 10.0);
            dto.put("unit", def.unit());
            dto.put("progressPct", pct);
            dto.put("progressLabel", formatProgressLabel(clampedCur, def.targetValue(), def.unit(), isUnlocked, pr));
            dto.put("unlocked", isUnlocked);
            dto.put("unlockedDate", resolvedDate);

            // Unified Personal Record telemetry directly on the Badge
            dto.put("hasRecord", def.recordKey() != null);
            dto.put("recordKey", def.recordKey());
            dto.put("recordId", pr != null ? pr.getId() : null);
            dto.put("metricType", pr != null ? pr.getMetricType() : null);
            dto.put("unitLabel", pr != null ? pr.getUnitLabel() : null);
            dto.put("bestMarkDisplay", prHasValue ? pr.getDisplayValue() : null);
            dto.put("previousMarkDisplay", pr != null ? pr.getPreviousDisplayValue() : null);
            dto.put("manualEntry", pr != null && "MANUAL".equalsIgnoreCase(pr.getSourceType()));
            dto.put("supportsManualRecord", def.supportsManualRecord());

            badgeDtos.add(dto);
        }

        if (!newlyUnlocked.isEmpty()) {
            badgeRepository.saveAll(newlyUnlocked);
        }

        int level = Math.max(1, (xpTotal / 500) + 1);
        String levelName = level >= 60 ? "Imortal EFRA"
                : level >= 44 ? "Lenda EFRA"
                : level >= 32 ? "Mestre Endurance"
                : level >= 22 ? "Atleta Elite"
                : level >= 14 ? "Performance"
                : level >= 8 ? "Competidor"
                : level >= 4 ? "Praticante"
                : "Iniciante";
        int nextLevelXp = level * 500;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("athleteId", athleteId);
        result.put("xpTotal", xpTotal);
        result.put("level", level);
        result.put("levelName", levelName);
        result.put("nextLevelXp", nextLevelXp);
        result.put("unlockedCount", unlockedCount);
        result.put("totalCount", CATALOG.size());
        result.put("badges", badgeDtos);
        return result;
    }

    @Transactional
    public Map<String, Object> saveManualMarkAndGetBadges(Long athleteId, Map<String, Object> body) {
        personalRecordService.saveManualRecord(athleteId, body);
        return evaluateAndGetBadges(athleteId, false);
    }

    @Transactional
    public Map<String, Object> clearManualMarkAndGetBadges(Long athleteId, Long recordId) {
        PersonalRecord target = recordRepository.findById(recordId).orElse(null);
        String clearedRecordKey = target != null ? target.getRecordKey() : null;
        personalRecordService.clearRecord(recordId);

        if (clearedRecordKey != null) {
            CATALOG.stream()
                    .filter(d -> clearedRecordKey.equals(d.recordKey()))
                    .findFirst()
                    .ifPresent(def -> badgeRepository.findByAthleteId(athleteId).stream()
                            .filter(b -> def.key().equals(b.getBadgeKey()))
                            .forEach(badgeRepository::delete));
        }
        return evaluateAndGetBadges(athleteId, false);
    }

    private String formatProgressLabel(double cur, double target, String unit, boolean unlocked, PersonalRecord pr) {
        if (unlocked && pr != null && pr.getDisplayValue() != null) {
            return "Marca atual: " + pr.getDisplayValue();
        }
        if (unlocked) {
            String t = (Math.abs(target - Math.rint(target)) < 0.05) ? String.valueOf(Math.round(target)) : String.format(Locale.US, "%.1f", target);
            if ("marca".equals(unit)) return "Conquista desbloqueada";
            return "Objetivo concluído (" + t + " " + unit + ")";
        }
        if ("marca".equals(unit)) {
            return "Sem marca registrada ainda";
        }
        String c = (Math.abs(cur - Math.rint(cur)) < 0.05) ? String.valueOf(Math.round(cur)) : String.format(Locale.US, "%.1f", cur);
        String t = (Math.abs(target - Math.rint(target)) < 0.05) ? String.valueOf(Math.round(target)) : String.format(Locale.US, "%.1f", target);
        return c + " / " + t + " " + unit;
    }

    private boolean isRealized(WorkoutSession w) {
        if ("MISSED".equalsIgnoreCase(w.getStatus()) || "PLANNED".equalsIgnoreCase(w.getStatus())) {
            return (w.getActualDistanceKm() != null && w.getActualDistanceKm() > 0)
                    || (w.getActualDurationMinutes() != null && w.getActualDurationMinutes() > 0)
                    || (w.getActualPowerWatts() != null && w.getActualPowerWatts() > 0);
        }
        return "COMPLETED".equalsIgnoreCase(w.getStatus()) || "PARTIAL".equalsIgnoreCase(w.getStatus());
    }

    private Double parsePaceSeconds(String pace) {
        if (pace == null || pace.isBlank()) return null;
        Matcher m = Pattern.compile("(\\d{1,2}):(\\d{2})").matcher(pace);
        if (m.find()) {
            return Integer.parseInt(m.group(1)) * 60.0 + Integer.parseInt(m.group(2));
        }
        return null;
    }

    private String resolveGroup(String modality) {
        if (modality == null) return "RUN_WALK";
        return switch (modality.toUpperCase()) {
            case "CICLISMO", "RIDE", "VIRTUALRIDE", "MOUNTAINBIKERIDE", "GRAVELRIDE", "EBIKERIDE" -> "CYCLING";
            case "NATACAO", "POOLSWIM", "OPENWATERSWIM" -> "SWIMMING";
            case "MUSCULACAO", "WEIGHTTRAINING", "CARDIO", "HIIT", "YOGA", "PILATES", "CROSSFIT", "FORCA" -> "GYM_STRENGTH";
            case "TRIATHLON", "MULTISPORT", "TRANSICAO" -> "MULTISPORT";
            default -> "RUN_WALK";
        };
    }
}
