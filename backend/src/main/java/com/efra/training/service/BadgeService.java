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
    private final GarminConnectionRepository garminConnectionRepository;
    private final AthleteAnamnesisRepository anamnesisRepository;
    private final AthleteBiometricsRepository biometricsRepository;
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
            // 1. INÍCIO & ADESÃO (START) — 18 badges
            new BadgeDef("FIRST_WORKOUT", "Batismo no efra", "START", "BRONZE", 50, "flag",
                    "Conclua seu 1º treino realizado. O sofá ficou em choque — agora não tem mais volta!", 1, "treino", null, false),
            new BadgeDef("TEN_SESSIONS", "Sem Desculpa (10 Treinos)", "START", "BRONZE", 100, "bolt",
                    "Complete 10 treinos realizados. A preguiça pediu revisão no VAR e perdeu!", 10, "treinos", null, false),
            new BadgeDef("TWENTY_FIVE_SESSIONS", "Embalou de Vez (25 Treinos)", "START", "BRONZE", 180, "trending_up",
                    "Conclua 25 treinos realizados. Já pode dizer no churrasco que está treinando sério.", 25, "treinos", null, false),
            new BadgeDef("FIFTY_SESSIONS", "Veterano efra (50)", "START", "OURO", 400, "military_tech",
                    "Complete 50 treinos realizados no sistema. Sua rotina já começa a assustar os sedentários.", 50, "treinos", null, false),
            new BadgeDef("CENTURY_SESSIONS", "Centurião efra (100)", "START", "LENDARIO", 800, "workspace_premium",
                    "Complete 100 treinos realizados. Cem sessões na conta e espaço garantido no pódio do efra!", 100, "treinos", null, false),
            new BadgeDef("TWO_HUNDRED_SESSIONS", "Lenda do efra (200)", "START", "LENDARIO", 1200, "auto_awesome",
                    "Complete 200 treinos realizados. A essa altura o efra já devia pagar seu café pós-longão.", 200, "treinos", null, false),
            new BadgeDef("EVENT_PLANNER", "Passou a Régua (1º Evento)", "START", "BRONZE", 100, "target",
                    "Cadastre pelo menos 1 Evento Esportivo. Agora a inscrição virou compromisso oficial!", 1, "evento", null, false),
            new BadgeDef("EVENT_COMMANDER_3", "Calendário Lotado (3 Eventos)", "START", "PRATA", 250, "calendar_month",
                    "Cadastre 3 ou mais Eventos. Sua conta bancária que lute com tanta taxa de inscrição!", 3, "eventos", null, false),
            new BadgeDef("TRIPLE_THREAT", "Atleta Camaleão (3 Pilares)", "START", "PRATA", 220, "diversity_3",
                    "Conclua treinos em 3 pilares diferentes (Corrida, Bike, Natação ou Força).", 3, "mod", null, false),
            new BadgeDef("ALL_ROUNDER_4", "Quadri-Motor (4 Pilares)", "START", "OURO", 400, "stars",
                    "Conclua treinos em todos os 4 pilares: Corrida, Ciclismo, Natação e Força.", 4, "mod", null, false),
            new BadgeDef("VOICE_OF_ATHLETE", "Diário de Bordo (10 Notas)", "START", "BRONZE", 100, "rate_review",
                    "Registre sua sensação ou anotações em 10 treinos. Seu eu do futuro agradece!", 10, "treinos", null, false),
            new BadgeDef("VOICE_OF_ATHLETE_50", "Cronista do efra (50 Notas)", "START", "OURO", 380, "rate_review",
                    "Registre nota ou feedback em 50 treinos realizados. Documentário completo da temporada!", 50, "treinos", null, false),
            new BadgeDef("GARMIN_CONNECTED", "Aliança Garmin × efra", "START", "BRONZE", 120, "watch",
                    "Conecte o Garmin ou sincronize 1 atividade. Se não subiu no efra, quase nem aconteceu!", 1, "conexão", null, false),
            new BadgeDef("GARMIN_SYNC_10", "Telemetria no Pulso (10 Syncs)", "START", "PRATA", 220, "watch",
                    "Sincronize 10 treinos reais automaticamente via Garmin Connect. Adeus digitação manual!", 10, "syncs", null, false),
            new BadgeDef("GARMIN_SYNC_50", "Radar Garmin × efra (50 Syncs)", "START", "OURO", 450, "watch",
                    "Sincronize 50 atividades com mapa e telemetria completa do Garmin no efra.", 50, "syncs", null, false),
            new BadgeDef("ANAMNESIS_COMPLETE", "Dossiê efra em Dia", "START", "BRONZE", 100, "verified_user",
                    "Preencha sua Anamnese e confirme a triagem PAR-Q+. Segurança em 1º lugar antes de acelerar!", 1, "ficha", null, false),
            new BadgeDef("PRECISION_90_FIVE", "Sniper do efra (5× ±10%)", "START", "PRATA", 240, "my_location",
                    "Cumpra 5 treinos mantendo a duração real dentro de ±10% do planejado. Precisão cirúrgica!", 5, "treinos", null, false),
            new BadgeDef("EARLY_ADOPTER_PROFILE", "DNA Calibrado no efra", "START", "BRONZE", 100, "analytics",
                    "Configure sua FC Máxima e ao menos um limiar (Pace, FTP ou CSS) na Biometria.", 1, "perfil", null, false),

            // 2. CORRIDA (RUN_WALK) — 73 badges
            new BadgeDef("RUN_400M", "Volta na Pista (400 m)", "RUN_WALK", "BRONZE", 60, "bolt",
                    "Complete ou registre sua melhor marca nos 400 m — uma volta de puro pulmão!", 1, "marca", "RUN_400M", true),
            new BadgeDef("RUN_800M", "Duas Voltas (800 m)", "RUN_WALK", "BRONZE", 70, "bolt",
                    "Complete ou registre sua melhor marca nos 800 m. Aqui o ácido lático já dá oi!", 1, "marca", "RUN_800M", true),
            new BadgeDef("RUN_1000M", "Tiro de Milha Métrica (1.000 m)", "RUN_WALK", "BRONZE", 80, "rocket_launch",
                    "Complete ou registre seu recorde no tiro de 1.000 m. Ritmo forte até a última passada!", 1, "marca", "RUN_1000M", true),
            new BadgeDef("RUN_1K", "Melhor 1 km da Vida", "RUN_WALK", "BRONZE", 80, "timer",
                    "Complete 1 km contínuo e salve seu menor tempo. Rápido o bastante pra perder o ônibus!", 1, "km", "RUN_1K", true),
            new BadgeDef("RUN_3K", "Esquenta Sério (3 km)", "RUN_WALK", "BRONZE", 100, "directions_run",
                    "Complete uma corrida de 3 km ou mais e registre sua marca.", 3, "km", "RUN_3K", true),
            new BadgeDef("RUN_5K", "Clube dos 5 km", "RUN_WALK", "BRONZE", 120, "directions_run",
                    "Complete 5 km em uma sessão. A distância favorita de todo domingo de manhã!", 5, "km", "RUN_5K", true),
            new BadgeDef("RUN_10K", "Dois Dígitos (10 km)", "RUN_WALK", "PRATA", 220, "directions_run",
                    "Complete 10 km em uma sessão. Já pode olhar de cima pro pessoal da volta no quarteirão.", 10, "km", "RUN_10K", true),
            new BadgeDef("RUN_15K", "Quinze Sem Choro (15 km)", "RUN_WALK", "PRATA", 300, "route",
                    "Complete 15 km em uma sessão e registre seu tempo. O gel de carboidrato já virou amigo!", 15, "km", "RUN_15K", true),
            new BadgeDef("RUN_21K", "Meia Maratonista (21,1 km)", "RUN_WALK", "OURO", 450, "emoji_events",
                    "Complete 21,1 km e salve sua marca. Meia só no nome — nas pernas é inteira!", 21.1, "km", "RUN_21K", true),
            new BadgeDef("RUN_42K", "Maratonista (42,2 km)", "RUN_WALK", "LENDARIO", 1000, "workspace_premium",
                    "Complete 42,2 km e registre seu tempo histórico. Filípides ficaria orgulhoso (e com câimbra).", 42.2, "km", "RUN_42K", true),
            new BadgeDef("RUN_ULTRA_50K", "Ultramaratonista (50 km+)", "RUN_WALK", "LENDARIO", 1400, "military_tech",
                    "Corra 50 km ou mais em uma sessão e salve sua marca. A maratona virou apenas o aquecimento!", 50, "km", "RUN_ULTRA_50K", true),
            new BadgeDef("RUN_BEST_PACE_5K", "Pace Recorde (≥ 5 km)", "RUN_WALK", "OURO", 350, "speed",
                    "Registre seu melhor pace médio em corridas de 5 km ou mais.", 1, "marca", "RUN_BEST_PACE_5K", true),
            new BadgeDef("RUN_MAX_DIST", "Recorde do Longão", "RUN_WALK", "PRATA", 200, "straighten",
                    "Bata sua maior distância contínua em uma única corrida.", 1, "marca", "RUN_MAX_DIST", true),
            new BadgeDef("RUN_MAX_TIME", "Mais Tempo na Passada", "RUN_WALK", "PRATA", 180, "schedule",
                    "Registre sua corrida com maior duração contínua. Perna forte e cabeça firme!", 1, "marca", "RUN_MAX_TIME", true),
            new BadgeDef("RUN_MAX_ELEV", "Escalada Recorde na Corrida", "RUN_WALK", "PRATA", 220, "terrain",
                    "Conquiste seu maior ganho de elevação em uma corrida. Quem disse que corredor gosta de plano?", 1, "marca", "RUN_MAX_ELEV", true),
            new BadgeDef("RUN_100K_MONTH", "Centena no Mês (100 km)", "RUN_WALK", "OURO", 350, "route",
                    "Acumule 100 km de corrida dentro de um único mês.", 100, "km", null, false),
            new BadgeDef("RUN_TOTAL_100K", "Primeiros 100 km na Sola", "RUN_WALK", "BRONZE", 150, "directions_run",
                    "Acumule 100 km totais em corridas e caminhadas. Já gastou o primeiro milímetro do tênis!", 100, "km", null, false),
            new BadgeDef("RUN_TOTAL_500K", "Meio Milhar no Asfalto (500 km)", "RUN_WALK", "PRATA", 320, "route",
                    "Acumule 500 km totais correndo. O tênis já pede rodízio!", 500, "km", null, false),
            new BadgeDef("RUN_TOTAL_1000K", "Clube dos 1.000 km Corridos", "RUN_WALK", "OURO", 600, "emoji_events",
                    "Acumule 1.000 km totais correndo no efra. Dá pra ir e voltar de cidade só na passada!", 1000, "km", null, false),
            new BadgeDef("RUN_TRAIL_BLAZER", "Pé na Lama (3× Trail)", "RUN_WALK", "BRONZE", 140, "terrain",
                    "Conclua 3 sessões de Trail Run ou Trilha. Asfalto liso é pros fracos!", 3, "treinos", null, false),
            new BadgeDef("RUN_200K_MONTH", "Mês Épico (200 km)", "RUN_WALK", "OURO", 450, "calendar_month",
                    "Acumule 200 km de corrida dentro de um único mês. Suas panturrilhas merecem medalha!", 200, "km", null, false),
            new BadgeDef("RUN_CLIMBER_1000M", "Cabra da Montanha (1.000 m+)", "RUN_WALK", "PRATA", 240, "landscape",
                    "Acumule 1.000 m de subida somada em corridas. Subir é opcional, descer é lei da física.", 1000, "m", null, false),
            new BadgeDef("RUN_SPEEDSTER_10", "Rei da Pista (10 Tiros)", "RUN_WALK", "PRATA", 220, "flash_on",
                    "Conclua 10 treinos intervalados ou de tiros Z5. Sofrimento controlado que traz velocidade!", 10, "sess", null, false),
            new BadgeDef("RUN_SUB6_PACE", "Clube Sub-6:00/km", "RUN_WALK", "BRONZE", 120, "speed",
                    "Corra ≥ 5 km com pace médio real abaixo de 06:00 /km. O trote virou corrida de respeito!", 1, "marca", null, false),
            new BadgeDef("RUN_SUB5_PACE", "Barreira dos 5:00/km", "RUN_WALK", "PRATA", 240, "speed",
                    "Corra ≥ 5 km com pace médio real abaixo de 05:00 /km. Já entra na foto com estilo!", 1, "marca", null, false),
            new BadgeDef("RUN_SUB430_PACE", "Expresso Sub-4:30/km", "RUN_WALK", "OURO", 420, "rocket_launch",
                    "Sustente pace médio real abaixo de 04:30 /km em ≥ 5 km. Radar de trânsito começou a piscar!", 1, "marca", null, false),
            new BadgeDef("RUN_SUB4_PACE", "Foguete Sub-4:00/km", "RUN_WALK", "LENDARIO", 800, "rocket_launch",
                    "Sustente pace médio real abaixo de 04:00 /km em ≥ 5 km. Você corre mais rápido que meu carro no trânsito!", 1, "marca", null, false),
            new BadgeDef("RUN_SUB45_10K", "10K Sub-45 min", "RUN_WALK", "OURO", 500, "emoji_events",
                    "Corra ≥ 10 km sustentando pace médio real de até 04:30 /km.", 1, "marca", null, false),
            new BadgeDef("RUN_KM_FLASH_330", "Km Relâmpago (< 3:30)", "RUN_WALK", "LENDARIO", 650, "bolt",
                    "Registre um melhor quilômetro abaixo de 03:30 /km. Descolou do asfalto na última curva!", 1, "marca", null, false),
            new BadgeDef("RUN_CADENCE_180", "Metrônomo 180 spm", "RUN_WALK", "PRATA", 260, "directions_run",
                    "Conclua 5 corridas mantendo cadência média ≥ 180 passos/min. Passada leve e econômica!", 5, "sess", null, false),
            new BadgeDef("RUN_CADENCE_ELITE", "Cadência de Elite (185+ spm)", "RUN_WALK", "OURO", 380, "bolt",
                    "Complete ≥ 5 km com cadência média real ≥ 185 spm. Pés quase não tocam o chão!", 1, "marca", null, false),
            new BadgeDef("RUN_Z2_MASTER", "Motor Diesel Puro (10× Z2)", "RUN_WALK", "BRONZE", 150, "favorite",
                    "Conclua 10 corridas regenerativas/base em Z2 — paciência para correr devagar e colher rápido.", 10, "sess", null, false),
            new BadgeDef("RUN_LOW_HR_HERO", "Coração Gelado (< 145 bpm)", "RUN_WALK", "PRATA", 240, "monitor_heart",
                    "Corra ≥ 10 km mantendo FC média real de até 145 bpm. Você sequer ofegou para conversar!", 1, "marca", null, false),
            new BadgeDef("RUN_TEMPO_MASTER", "Relógio Suíço no Limiar (10×)", "RUN_WALK", "PRATA", 250, "schedule",
                    "Conclua 10 treinos de Tempo Run / Limiar na corrida sem quebrar o ritmo.", 10, "sess", null, false),
            new BadgeDef("RUN_Z5_HUNTER", "Soprador de VO2máx (30 min Z5)", "RUN_WALK", "OURO", 360, "whatshot",
                    "Acumule 30 minutos reais na Zona 5 correndo. O pulmão pediu hora extra!", 30, "min", null, false),
            new BadgeDef("RUN_Z4_ENGINE", "Trator de Limiar (120 min Z4)", "RUN_WALK", "OURO", 400, "local_fire_department",
                    "Acumule 2 horas reais em Zona 4 na corrida. Desconforto controlado é sua segunda casa!", 120, "min", null, false),
            new BadgeDef("RUN_PACE_SNIPER", "Pace Sniper (±5s do Alvo)", "RUN_WALK", "PRATA", 260, "my_location",
                    "Acerte o pace planejado com margem de até ±5 s/km em 5 corridas. GPS embutido na perna!", 5, "sess", null, false),
            new BadgeDef("RUN_LONG_STRONG", "Longão de Respeito (25 km+)", "RUN_WALK", "OURO", 480, "hiking",
                    "Complete um longão de corrida de 25 km ou mais. Quando o treino tem almoço no meio!", 25, "km", null, false),
            new BadgeDef("RUN_ULTRA_35K", "Além do Muro (35 km+)", "RUN_WALK", "LENDARIO", 850, "workspace_premium",
                    "Corra 35 km+ em um treino. O famoso km 32 tentou negociar desistência e você acelerou!", 35, "km", null, false),
            new BadgeDef("RUN_FIVE_LONGS", "Fundo de Titânio (5× 15 km+)", "RUN_WALK", "OURO", 420, "route",
                    "Conclua 5 treinos longos de corrida com 15 km ou mais.", 5, "sess", null, false),
            new BadgeDef("RUN_TREADMILL_MASTER", "Monge da Esteira (10×)", "RUN_WALK", "BRONZE", 130, "directions_run",
                    "Conclua 10 corridas na esteira olhando pra mesma parede. Força mental nível ninja!", 10, "sess", null, false),
            new BadgeDef("RUN_MOUNTAIN_KING", "Cabra Alfa (500 m+ em 1 Dia)", "RUN_WALK", "OURO", 380, "terrain",
                    "Conquiste 500 m ou mais de elevação em uma única corrida. Subiu um prédio de 160 andares correndo!", 500, "m", null, false),
            new BadgeDef("RUN_TRAIL_50K", "Ultra das Trilhas (50 km Trail)", "RUN_WALK", "PRATA", 300, "forest",
                    "Acumule 50 km totais em Trail Run ou Trilha. Raiz, pedra e vista boa!", 50, "km", null, false),
            new BadgeDef("RUN_SESSIONS_25", "Corredor Assíduo (25×)", "RUN_WALK", "BRONZE", 160, "directions_run",
                    "Conclua 25 sessões de corrida realizadas.", 25, "sess", null, false),
            new BadgeDef("RUN_SESSIONS_75", "Viciado no Asfalto (75×)", "RUN_WALK", "OURO", 450, "directions_run",
                    "Conclua 75 sessões de corrida realizadas. Sua garagem tem mais tênis que sapato social!", 75, "sess", null, false),
            new BadgeDef("RUN_TOTAL_2000K", "Volta no Estado (2.000 km)", "RUN_WALK", "LENDARIO", 1100, "public",
                    "Acumule 2.000 km totais em corridas no sistema. O odômetro pessoal já virou!", 2000, "km", null, false),
            new BadgeDef("RUN_SUNDAY_CLUB", "Clube do Longão de Domingo (10×)", "RUN_WALK", "PRATA", 220, "wb_sunny",
                    "Realize 10 corridas aos Domingos. Enquanto o mundo dorme, você já bateu meta às 7h!", 10, "sess", null, false),
            new BadgeDef("RUN_ZERO_STOP", "Sorriso na Chegada (10× Nota 5)", "RUN_WALK", "BRONZE", 150, "sentiment_very_satisfied",
                    "Finalize 10 corridas avaliando sua sensação com nota máxima (5/5). Dia de perna abençoada!", 10, "sess", null, false),
            new BadgeDef("RUN_PROGRESSIVE_5", "Motor Progressivo (5×)", "RUN_WALK", "PRATA", 200, "trending_up",
                    "Conclua 5 treinos progressivos ou Fartlek. Começa educado e termina com sangue nos olhos!", 5, "sess", null, false),
            new BadgeDef("RUN_CADENCE_175", "Passo Firme (175+ spm)", "RUN_WALK", "BRONZE", 140, "directions_run",
                    "Conclua 5 corridas sustentando cadência média real ≥ 175 spm.", 5, "sess", null, false),
            new BadgeDef("RUN_Z2_50_MIN", "Tanque Cheio em Z2 (50 min+)", "RUN_WALK", "BRONZE", 150, "favorite",
                    "Corra 50 minutos ou mais em baixa intensidade aeróbia (Z1/Z2) sem pressa de provar nada.", 1, "marca", null, false),
            new BadgeDef("RUN_Z2_90_MIN", "Endurance Puro (90 min em Z2)", "RUN_WALK", "OURO", 380, "monitor_heart",
                    "Sustente um longão de 90 minutos+ com predominância em Z2. Construindo mitocôndrias em silêncio!", 1, "marca", null, false),
            new BadgeDef("RUN_DOUBLE_DIGITS_5", "Clube dos 2 Dígitos (5× 10K+)", "RUN_WALK", "PRATA", 240, "route",
                    "Conclua 5 corridas de 10 km ou mais. Menos que dois dígitos já nem abre o apetite!", 5, "sess", null, false),
            new BadgeDef("RUN_TEN_HALF_MARATHONS", "Colecionador de Meias (3× 21,1K+)", "RUN_WALK", "LENDARIO", 750, "emoji_events",
                    "Complete 3 corridas ou longões de 21,1 km ou mais. Meia Maratona virou rotina de treino!", 3, "sess", null, false),
            new BadgeDef("RUN_MARATHON_PAIR", "Bi-Maratonista (2× 42,2K)", "RUN_WALK", "LENDARIO", 1200, "workspace_premium",
                    "Complete 2 maratonas (42,2 km+) registradas. A segunda prova que a primeira não foi sorte!", 2, "provas", null, false),
            new BadgeDef("RUN_SUB50_10K", "10K Sub-50 min", "RUN_WALK", "PRATA", 300, "speed",
                    "Corra ≥ 10 km sustentando pace médio real ≤ 05:00 /km. O primeiro grande marco do corredor!", 1, "marca", null, false),
            new BadgeDef("RUN_SUB40_10K", "10K Sub-40 min", "RUN_WALK", "LENDARIO", 900, "flash_on",
                    "Corra ≥ 10 km sustentando pace médio real ≤ 04:00 /km. Patamar raro — respeito absoluto!", 1, "marca", null, false),
            new BadgeDef("RUN_HM_SUB2H", "Meia Sub-2 Horas", "RUN_WALK", "OURO", 520, "timer",
                    "Complete ≥ 21,1 km em 2h 00min ou menos. Ritmo constante e cabeça fria!", 1, "marca", null, false),
            new BadgeDef("RUN_HM_SUB145", "Meia Sub-1h45", "RUN_WALK", "LENDARIO", 850, "bolt",
                    "Complete ≥ 21,1 km em 1h 45min ou menos. Voando baixo por mais de 21 km!", 1, "marca", null, false),
            new BadgeDef("RUN_BEST_KM_SUB4", "Km Turbinado (< 4:00)", "RUN_WALK", "OURO", 360, "rocket_launch",
                    "Registre um melhor quilômetro abaixo de 04:00 /km. Quando a música certa toca no fone!", 1, "marca", null, false),
            new BadgeDef("RUN_TEMPO_20", "Mestre do Ritmo (20 Tempos)", "RUN_WALK", "OURO", 420, "schedule",
                    "Conclua 20 treinos de Tempo Run / Limiar realizados na corrida.", 20, "sess", null, false),
            new BadgeDef("RUN_SPEEDSTER_25", "Sniper da Pista (25 Tiros)", "RUN_WALK", "OURO", 460, "flash_on",
                    "Conclua 25 sessões intervaladas ou de tiros Z5. Frequência cardíaca nas alturas!", 25, "sess", null, false),
            new BadgeDef("RUN_CLIMBER_3000M", "Alpinista do Asfalto (3.000 m+)", "RUN_WALK", "OURO", 480, "landscape",
                    "Acumule 3.000 m de elevação positiva somada em corridas.", 3000, "m", null, false),
            new BadgeDef("RUN_CLIMBER_10000M", "Everest na Sola (8.848 m+)", "RUN_WALK", "LENDARIO", 950, "terrain",
                    "Acumule 8.848 m de subida em corridas — a altitude do Monte Everest sem oxigênio extra!", 8848, "m", null, false),
            new BadgeDef("RUN_50K_WEEK", "Semana de 50 km", "RUN_WALK", "PRATA", 260, "calendar_view_week",
                    "Some 50 km ou mais correndo em uma mesma semana. Meia maratona diluída na rotina!", 50, "km", null, false),
            new BadgeDef("RUN_80K_WEEK", "Semana Maratona (80 km)", "RUN_WALK", "OURO", 500, "calendar_view_week",
                    "Some 80 km ou mais correndo em uma semana. Quase duas maratonas entre segunda e domingo!", 80, "km", null, false),
            new BadgeDef("RUN_300K_MONTH", "Mês Monstruoso (300 km)", "RUN_WALK", "LENDARIO", 900, "calendar_month",
                    "Acumule 300 km de corrida em um único mês. Gasta mais borracha que pneu de carro!", 300, "km", null, false),
            new BadgeDef("RUN_BACK_TO_BACK_LONGS", "Dobradinha de Fundo (Sáb + Dom)", "RUN_WALK", "OURO", 420, "route",
                    "Corra ≥ 12 km no Sábado e ≥ 12 km no Domingo do mesmo fim de semana. Perna pesada é psicológico!", 1, "fds", null, false),
            new BadgeDef("RUN_WALK_STEP", "Caminhada Zen (10 Sessões)", "RUN_WALK", "BRONZE", 120, "directions_walk",
                    "Realize 10 sessões de Caminhada ou Trilha leve. Recuperação ativa também constrói campeão!", 10, "sess", null, false),
            new BadgeDef("RUN_ALL_WEATHER_RUNNER", "Centurião efra do Asfalto (100×)", "RUN_WALK", "LENDARIO", 700, "military_tech",
                    "Conclua 100 sessões de corrida no efra — faça sol, garoa ou vento contra!", 100, "sess", null, false),
            new BadgeDef("RUN_50_HOURS", "50 Horas Correndo", "RUN_WALK", "PRATA", 280, "timer",
                    "Acumule 50 horas totais reais em corrida. Mais de dois dias inteiros em movimento!", 50, "h", null, false),
            new BadgeDef("RUN_HEART_EFFICIENCY", "Economia Cardiovascular", "RUN_WALK", "OURO", 380, "monitor_heart",
                    "Corra ≥ 8 km com pace < 05:30 /km e FC média ≤ 155 bpm. Motor econômico de alta cilindrada!", 1, "marca", null, false),
            new BadgeDef("RUN_RACE_GRADUATE", "Pé na Linha de Chegada", "RUN_WALK", "OURO", 450, "sports_score",
                    "Conclua uma prova-alvo de corrida cadastrada em Evento no efra. Agora busca a medalha!", 1, "prova", null, false),

            // 3. CICLISMO (CYCLING) — 32 badges
            new BadgeDef("BIKE_40K", "Pelotão 40K", "CYCLING", "BRONZE", 100, "directions_bike",
                    "Pedale 40 km ou mais em uma sessão. Já dá pra parar na padaria no km 25!", 40, "km", null, false),
            new BadgeDef("BIKE_60K", "Pelotão 60K", "CYCLING", "BRONZE", 160, "directions_bike",
                    "Pedale 60 km ou mais em uma única sessão.", 60, "km", null, false),
            new BadgeDef("BIKE_80K", "Fundo 80K", "CYCLING", "PRATA", 260, "route",
                    "Pedale 80 km ou mais em uma única sessão. Banho e comida dupla garantidos!", 80, "km", null, false),
            new BadgeDef("BIKE_100K", "Gran Fondo 100K", "CYCLING", "OURO", 450, "emoji_events",
                    "Conclua um pedal de 100 km ou mais no mesmo dia. O primeiro século sobre duas rodas!", 100, "km", null, false),
            new BadgeDef("BIKE_160K", "Century Ride (160 km)", "CYCLING", "LENDARIO", 750, "military_tech",
                    "Conclua 160 km (100 milhas) no mesmo dia. Só para quem tem selim de aço e mente forte!", 160, "km", null, false),
            new BadgeDef("BIKE_200K", "Audax / Brevet 200K", "CYCLING", "LENDARIO", 1000, "workspace_premium",
                    "Complete um pedal épico de 200 km+ no mesmo dia. Você foi na cidade vizinha e voltou pedalando!", 200, "km", null, false),
            new BadgeDef("BIKE_MAX_DIST", "Maior Distância no Pedal", "CYCLING", "PRATA", 220, "route",
                    "Registre sua maior distância percorrida em um único pedal.", 1, "marca", "BIKE_MAX_DIST", true),
            new BadgeDef("BIKE_MAX_TIME", "Maior Tempo no Selim", "CYCLING", "PRATA", 200, "schedule",
                    "Registre seu treino de ciclismo com maior duração.", 1, "marca", "BIKE_MAX_TIME", true),
            new BadgeDef("BIKE_MAX_ELEV", "Rei da Montanha (Elevação)", "CYCLING", "OURO", 350, "landscape",
                    "Alcance seu maior ganho de elevação acumulada no ciclismo. Coroa de bolinhas merecida!", 1, "marca", "BIKE_MAX_ELEV", true),
            new BadgeDef("BIKE_BEST_SPD_20K", "Vel. Média (> 20 km)", "CYCLING", "BRONZE", 140, "speed",
                    "Registre sua maior velocidade média em pedais acima de 20 km.", 1, "marca", "BIKE_BEST_SPD_20K", true),
            new BadgeDef("BIKE_BEST_SPD_40K", "Vel. Média (> 40 km)", "CYCLING", "OURO", 320, "speed",
                    "Registre sua maior velocidade média em pedais acima de 40 km.", 1, "marca", "BIKE_BEST_SPD_40K", true),
            new BadgeDef("BIKE_PWR_5S", "Potência 5 seg (Sprint)", "CYCLING", "BRONZE", 140, "bolt",
                    "Registre seu pico máximo de potência de sprint (5 s). Quase entortou o pedivela!", 1, "marca", "BIKE_PWR_5S", true),
            new BadgeDef("BIKE_PWR_1M", "Potência 1 min (Anaeróbio)", "CYCLING", "PRATA", 200, "bolt",
                    "Registre sua melhor potência anaeróbia sustentada em 1 min.", 1, "marca", "BIKE_PWR_1M", true),
            new BadgeDef("BIKE_PWR_5M", "Potência 5 min (VO2Max)", "CYCLING", "PRATA", 260, "flash_on",
                    "Registre sua melhor potência aeróbia máxima em 5 min.", 1, "marca", "BIKE_PWR_5M", true),
            new BadgeDef("BIKE_PWR_20M_FTP", "Motor FTP (20 min)", "CYCLING", "OURO", 400, "electric_bolt",
                    "Registre sua maior potência média de 20 min / FTP. O número sagrado dos ciclistas!", 1, "marca", "BIKE_PWR_20M_FTP", true),
            new BadgeDef("BIKE_PWR_60M", "Potência 60 min (Limiar)", "CYCLING", "LENDARIO", 600, "electric_bolt",
                    "Registre sua melhor potência sustentada por 60 minutos seguidos.", 1, "marca", "BIKE_PWR_60M", true),
            new BadgeDef("BIKE_TOTAL_500K", "500 km de Pedal", "CYCLING", "BRONZE", 180, "route",
                    "Acumule 500 km totais pedalados em treinos realizados.", 500, "km", null, false),
            new BadgeDef("BIKE_TOTAL_2000K", "Passista 2.000 km", "CYCLING", "OURO", 500, "route",
                    "Acumule 2.000 km totais pedalados. Já lubrificou a corrente mais que carro!", 2000, "km", null, false),
            new BadgeDef("BIKE_TOTAL_5000K", "Lenda do Pelotão (5.000 km)", "CYCLING", "LENDARIO", 900, "workspace_premium",
                    "Acumule 5.000 km totais pedalados no efra. Dá pra atravessar o Brasil inteiro!", 5000, "km", null, false),
            new BadgeDef("BIKE_ELEV_5000M", "Escalador HC (5.000 m D+)", "CYCLING", "OURO", 420, "landscape",
                    "Acumule 5.000 m de subida em treinos de bike. Suas pernas agora têm marchas extras!", 5000, "m", null, false),
            new BadgeDef("BIKE_VIRTUAL_10", "Mestre do Rolo (10 Sessões)", "CYCLING", "BRONZE", 130, "pedal_bike",
                    "Conclua 10 treinos no Rolo / Ciclismo Virtual. Lago de suor na sala e ventilador no máximo!", 10, "sess", null, false),
            new BadgeDef("BIKE_MTB_GRAVEL_5", "Alma Off-Road (MTB/Gravel)", "CYCLING", "BRONZE", 150, "terrain",
                    "Conclua 5 pedais de Mountain Bike ou Gravel. Poeira na cara e sorriso no rosto!", 5, "sess", null, false),
            new BadgeDef("BIKE_SESSIONS_10", "Engrenagem Girando (10 Pedais)", "CYCLING", "BRONZE", 130, "directions_bike",
                    "Conclua 10 sessões de ciclismo realizadas.", 10, "sess", null, false),
            new BadgeDef("BIKE_SESSIONS_50", "Gregário de Confiança (50 Pedais)", "CYCLING", "OURO", 420, "directions_bike",
                    "Conclua 50 sessões de ciclismo realizadas. Nunca sobra do pelotão!", 50, "sess", null, false),
            new BadgeDef("BIKE_SPEED_30KMH", "Expresso 30 km/h", "CYCLING", "PRATA", 260, "speed",
                    "Mantenha velocidade média real ≥ 30 km/h em um pedal de ≥ 20 km.", 1, "marca", null, false),
            new BadgeDef("BIKE_SPEED_35KMH", "Pelotão Pró 35 km/h", "CYCLING", "LENDARIO", 650, "rocket_launch",
                    "Mantenha velocidade média real ≥ 35 km/h em um pedal de ≥ 20 km. Cortando o vento feito flecha!", 1, "marca", null, false),
            new BadgeDef("BIKE_CADENCE_90", "Giro Redondo (90+ rpm)", "CYCLING", "PRATA", 220, "pedal_bike",
                    "Conclua 5 pedais (≥ 30 min) com cadência média ≥ 90 rpm. Parece um liquidificador suave!", 5, "sess", null, false),
            new BadgeDef("BIKE_WATT_ENGINE_200", "Motor 200W+", "CYCLING", "PRATA", 280, "bolt",
                    "Complete um pedal de ≥ 30 min sustentando potência média ≥ 200 W.", 1, "marca", null, false),
            new BadgeDef("BIKE_WATT_ROCKET_250", "Locomotiva 250W+", "CYCLING", "LENDARIO", 700, "electric_bolt",
                    "Complete um pedal de ≥ 20 min sustentando potência média ≥ 250 W. Energia pra acender um bairro!", 1, "marca", null, false),
            new BadgeDef("BIKE_250K_MONTH", "Mês de Estrada (250 km)", "CYCLING", "PRATA", 260, "calendar_month",
                    "Acumule 250 km de ciclismo dentro de um único mês.", 250, "km", null, false),
            new BadgeDef("BIKE_600K_MONTH", "Volta Mensal (600 km)", "CYCLING", "OURO", 520, "calendar_month",
                    "Acumule 600 km de ciclismo em um único mês. Já merece patrocínio de isotônico!", 600, "km", null, false),
            new BadgeDef("BIKE_50_HOURS", "50 Horas no Selim", "CYCLING", "PRATA", 280, "schedule",
                    "Acumule 50 horas totais reais em treinos de ciclismo.", 50, "h", null, false),

            // 4. NATAÇÃO (SWIMMING) — 25 badges
            new BadgeDef("SWIM_50M", "Sprint na Piscina (50 m)", "SWIMMING", "BRONZE", 80, "pool",
                    "Registre seu melhor tempo nos 50 m. Uma piscina sem respirar quase!", 1, "marca", "SWIM_50M", true),
            new BadgeDef("SWIM_100M", "Série 100 m", "SWIMMING", "BRONZE", 100, "pool",
                    "Registre seu melhor tempo nos 100 m de natação.", 1, "marca", "SWIM_100M", true),
            new BadgeDef("SWIM_200M", "Série 200 m", "SWIMMING", "BRONZE", 120, "pool",
                    "Registre seu melhor tempo nos 200 m de natação.", 1, "marca", "SWIM_200M", true),
            new BadgeDef("SWIM_400M", "Teste CSS 400 m", "SWIMMING", "PRATA", 180, "timer",
                    "Nade 400 m ou mais e registre sua melhor marca.", 400, "m", "SWIM_400M", true),
            new BadgeDef("SWIM_800M", "Fundo 800 m", "SWIMMING", "PRATA", 220, "waves",
                    "Nade 800 m ou mais e registre seu melhor tempo.", 800, "m", "SWIM_800M", true),
            new BadgeDef("SWIM_1000M", "Primeiro Quilômetro na Água", "SWIMMING", "BRONZE", 140, "waves",
                    "Nade 1.000 m ou mais em uma única sessão. 40 piscinas sem perder a conta!", 1000, "m", null, false),
            new BadgeDef("SWIM_1500M", "Milha Olímpica (1.500 m)", "SWIMMING", "OURO", 320, "pool",
                    "Nade 1.500 m ou mais e registre sua marca.", 1500, "m", "SWIM_1500M", true),
            new BadgeDef("SWIM_2000M", "Fundo 2.000 m", "SWIMMING", "OURO", 350, "pool",
                    "Nade pelo menos 2.000 m em uma única sessão. Já tem cheiro oficial de cloro no sangue!", 2000, "m", null, false),
            new BadgeDef("SWIM_2500M", "Meio Fundo 2.500 m", "SWIMMING", "OURO", 400, "waves",
                    "Nade 2.500 m ou mais em uma única sessão na piscina ou águas abertas.", 2500, "m", null, false),
            new BadgeDef("SWIM_3000M", "Travessia 3.000 m", "SWIMMING", "LENDARIO", 500, "waves",
                    "Nade 3.000 m ou mais em uma única sessão. O ombro gira no piloto automático!", 3000, "m", null, false),
            new BadgeDef("SWIM_5000M", "Maratonista Aquático (5.000 m)", "SWIMMING", "LENDARIO", 700, "workspace_premium",
                    "Nade 5.000 m ou mais em uma sessão contínua. 200 idas e vindas sem enjoar da listra preta!", 5000, "m", null, false),
            new BadgeDef("SWIM_BEST_PACE", "Melhor Pace (/100m)", "SWIMMING", "PRATA", 250, "speed",
                    "Mantenha seu ritmo mais rápido por 100 m em ≥ 300 m nadados.", 1, "marca", "SWIM_BEST_PACE", true),
            new BadgeDef("SWIM_MAX_METERS", "Maior Metragem na Água", "SWIMMING", "PRATA", 200, "waves",
                    "Registre seu recorde de volume máximo em uma sessão na água.", 1, "marca", "SWIM_MAX_METERS", true),
            new BadgeDef("SWIM_TOTAL_10K", "Contador de Azulejos (10 km)", "SWIMMING", "BRONZE", 140, "waves",
                    "Acumule 10 km (10.000 m) nadados. Já sabe quantos azulejos tem na raia 3!", 10, "km", null, false),
            new BadgeDef("SWIM_TOTAL_25K", "Maré Cheia (25 km Totais)", "SWIMMING", "PRATA", 220, "water_drop",
                    "Acumule 25 km (25.000 m) totais nadados em treinos realizados.", 25, "km", null, false),
            new BadgeDef("SWIM_TOTAL_50K", "Golfinho 50 km", "SWIMMING", "PRATA", 300, "waves",
                    "Acumule 50 km totais nadados em sessões realizadas.", 50, "km", null, false),
            new BadgeDef("SWIM_TOTAL_100K", "Poseidon (100 km na Água)", "SWIMMING", "LENDARIO", 650, "emoji_events",
                    "Acumule 100 km totais nadados no efra. Já pode pedir cidadania de Atlântida!", 100, "km", null, false),
            new BadgeDef("SWIM_OPEN_WATER", "Águas Abertas Sem Medo", "SWIMMING", "PRATA", 200, "sailing",
                    "Conclua 3 treinos de Natação em Águas Abertas. Sem parede para empurrar na virada!", 3, "sess", null, false),
            new BadgeDef("SWIM_OPEN_WATER_10", "Rei das Águas Abertas (10×)", "SWIMMING", "OURO", 420, "sailing",
                    "Conclua 10 sessões de Natação em Águas Abertas. Navegação de bóia nível capitão!", 10, "sess", null, false),
            new BadgeDef("SWIM_SESSIONS_10", "Rotina na Raia (10 Nados)", "SWIMMING", "BRONZE", 130, "pool",
                    "Conclua 10 sessões de natação realizadas.", 10, "sess", null, false),
            new BadgeDef("SWIM_SESSIONS_30", "Nadador de Raia (30 Nados)", "SWIMMING", "OURO", 380, "pool",
                    "Conclua 30 sessões de natação realizadas no sistema.", 30, "sess", null, false),
            new BadgeDef("SWIM_SUB2_PACE", "Pace Sub-2:00 /100m", "SWIMMING", "PRATA", 240, "speed",
                    "Nade ≥ 500 m sustentando pace médio real abaixo de 02:00 /100m.", 1, "marca", null, false),
            new BadgeDef("SWIM_SUB145_PACE", "Torpedo Sub-1:45 /100m", "SWIMMING", "OURO", 460, "bolt",
                    "Nade ≥ 500 m sustentando pace médio real abaixo de 01:45 /100m. Passou fazendo marola!", 1, "marca", null, false),
            new BadgeDef("SWIM_10K_MONTH", "Mês Aquático (10.000 m)", "SWIMMING", "PRATA", 260, "calendar_month",
                    "Acumule 10 km (10.000 m) nadados dentro de um único mês.", 10, "km", null, false),
            new BadgeDef("SWIM_20_HOURS", "20 Horas na Piscina", "SWIMMING", "PRATA", 240, "timer",
                    "Acumule 20 horas totais reais em treinos de natação.", 20, "h", null, false),

            // 5. MUSCULAÇÃO & MULTIESPORTE (GYM_MULTI) — 32 badges
            new BadgeDef("GYM_5_SESSIONS", "Base Blindada (5 Forças)", "GYM_MULTI", "BRONZE", 120, "fitness_center",
                    "Conclua 5 treinos de Musculação / Força. Joelho blindado corre muito mais tempo!", 5, "sess", null, false),
            new BadgeDef("GYM_10_SESSIONS", "Prevenção em Dia (10 Forças)", "GYM_MULTI", "BRONZE", 160, "fitness_center",
                    "Conclua 10 treinos de Musculação, Força ou CrossFit.", 10, "sess", null, false),
            new BadgeDef("GYM_20_SESSIONS", "Corpo Blindado (20 Forças)", "GYM_MULTI", "PRATA", 240, "fitness_center",
                    "Conclua 20 treinos de Musculação, Força ou CrossFit.", 20, "sess", null, false),
            new BadgeDef("GYM_50_SESSIONS", "Colosso de Ferro (50 Forças)", "GYM_MULTI", "OURO", 450, "military_tech",
                    "Conclua 50 treinos de força realizados. As anilhas já têm seu nome gravado!", 50, "sess", null, false),
            new BadgeDef("GYM_100_SESSIONS", "Centurião de Ferro (100 Forças)", "GYM_MULTI", "LENDARIO", 850, "workspace_premium",
                    "Conclua 100 treinos de força realizados no efra.", 100, "sess", null, false),
            new BadgeDef("GYM_MAX_TONNAGE", "Titã de Aço (Maior Tonelagem)", "GYM_MULTI", "OURO", 350, "fitness_center",
                    "Registre sua maior tonelagem acumulada em um treino de força.", 1, "marca", "GYM_MAX_TONNAGE", true),
            new BadgeDef("GYM_TOTAL_10_TONS", "Guincho Humano (10 Toneladas)", "GYM_MULTI", "BRONZE", 180, "fitness_center",
                    "Acumule 10.000 kg somados nos treinos de força. Levantou o equivalente a 8 carros populares!", 10000, "kg", null, false),
            new BadgeDef("GYM_TOTAL_50_TONS", "Fábrica de Aço (50 Toneladas)", "GYM_MULTI", "OURO", 500, "workspace_premium",
                    "Acumule 50.000 kg somados nos treinos de força.", 50000, "kg", null, false),
            new BadgeDef("GYM_10_HOURS", "10 Horas na Academia", "GYM_MULTI", "BRONZE", 140, "timer",
                    "Acumule 10 horas totais reais em sessões de força/musculação.", 10, "h", null, false),
            new BadgeDef("GYM_SQUAT_1RM", "Agachamento (Carga Máx.)", "GYM_MULTI", "PRATA", 200, "fitness_center",
                    "Registre sua carga máxima no Agachamento. Amanhã a escada vai ser sua maior rival!", 1, "marca", "GYM_SQUAT_1RM", true),
            new BadgeDef("GYM_DEADLIFT_1RM", "Levantamento Terra (Máx.)", "GYM_MULTI", "OURO", 250, "fitness_center",
                    "Registre sua carga máxima no Levantamento Terra. Tirou do chão na base da raça!", 1, "marca", "GYM_DEADLIFT_1RM", true),
            new BadgeDef("GYM_BENCH_1RM", "Supino (Carga Máx.)", "GYM_MULTI", "PRATA", 200, "fitness_center",
                    "Registre sua carga máxima no Supino.", 1, "marca", "GYM_BENCH_1RM", true),
            new BadgeDef("GYM_OHP_1RM", "Desenvolvimento (Máx.)", "GYM_MULTI", "BRONZE", 150, "fitness_center",
                    "Registre sua carga máxima no Desenvolvimento de ombros.", 1, "marca", "GYM_OHP_1RM", true),
            new BadgeDef("GYM_ROW_1RM", "Remada (Carga Máx.)", "GYM_MULTI", "BRONZE", 150, "fitness_center",
                    "Registre sua carga máxima na Remada.", 1, "marca", "GYM_ROW_1RM", true),
            new BadgeDef("GYM_MAX_PUSHUPS", "Máximo de Flexões Seguidas", "GYM_MULTI", "BRONZE", 120, "accessibility_new",
                    "Registre seu recorde de repetições na Flexão de braço — peito encostando no chão!", 1, "marca", "GYM_MAX_PUSHUPS", true),
            new BadgeDef("GYM_MAX_PULLUPS", "Máximo de Barras Fixas", "GYM_MULTI", "PRATA", 220, "accessibility_new",
                    "Registre seu recorde na Barra Fixa. Venceu a gravidade sem dar chute no ar!", 1, "marca", "GYM_MAX_PULLUPS", true),
            new BadgeDef("GYM_MAX_CRUNCHES", "Tanquinho de Concreto (Abdominais)", "GYM_MULTI", "BRONZE", 120, "accessibility_new",
                    "Registre seu recorde máximo de repetições de Abdominais.", 1, "marca", "GYM_MAX_CRUNCHES", true),
            new BadgeDef("MOBILITY_ZEN_5", "Corpo & Mente (5× Yoga/Pilates)", "GYM_MULTI", "BRONZE", 120, "self_improvement",
                    "Conclua 5 sessões de Yoga, Pilates ou Mobilidade. Seu posterior de coxa agradece!", 5, "sess", null, false),
            new BadgeDef("MOBILITY_ZEN_15", "Articulações de Borracha (15×)", "GYM_MULTI", "PRATA", 240, "self_improvement",
                    "Conclua 15 sessões de Yoga, Pilates ou Mobilidade.", 15, "sess", null, false),
            new BadgeDef("HIIT_WARRIOR_5", "Motor Metabólico (5 HIITs)", "GYM_MULTI", "BRONZE", 140, "flash_on",
                    "Conclua 5 treinos de HIIT ou Cardio intenso. Suor em tempo recorde!", 5, "sess", null, false),
            new BadgeDef("HIIT_WARRIOR_15", "Alta Combustão (15 HIITs)", "GYM_MULTI", "PRATA", 260, "whatshot",
                    "Conclua 15 sessões de HIIT ou Cardio intenso.", 15, "sess", null, false),
            new BadgeDef("TRI_BRICK", "Espírito Multiesporte (1º Brick)", "GYM_MULTI", "PRATA", 250, "sync_alt",
                    "Realize seu 1º treino de Triathlon / Brick. Aquele susto bom de correr com perna de bike!", 1, "sess", null, false),
            new BadgeDef("MULTI_TRI_SESSIONS_3", "Engrenando na T2 (3× Multi)", "GYM_MULTI", "BRONZE", 180, "sync_alt",
                    "Complete 3 sessões de Triathlon, Multiesporte ou Transição.", 3, "sess", null, false),
            new BadgeDef("TRI_BRICK_5", "Triatleta em Construção (5×)", "GYM_MULTI", "PRATA", 320, "sync_alt",
                    "Complete 5 sessões de Triathlon ou Multiesporte realizados.", 5, "sess", null, false),
            new BadgeDef("TRI_BRICK_15", "Viciado na Transição (15× Multi)", "GYM_MULTI", "OURO", 550, "sync_alt",
                    "Complete 15 sessões de Triathlon / Multiesporte. Troca de tênis mais rápido que pit-stop de F1!", 15, "sess", null, false),
            new BadgeDef("TRI_SPRINT", "Triatleta Sprint (25,75 km)", "GYM_MULTI", "BRONZE", 220, "emoji_events",
                    "Complete 750 m nado + 20 km bike + 5 km corrida no mesmo dia ou salve seu tempo oficial.", 1, "prova", "TRI_SPRINT", true),
            new BadgeDef("TRI_OLYMPIC", "Triatleta Olímpico (51,5 km)", "GYM_MULTI", "PRATA", 400, "emoji_events",
                    "Complete 1,5 km nado + 40 km bike + 10 km corrida no mesmo dia ou registre sua marca.", 1, "prova", "TRI_OLYMPIC", true),
            new BadgeDef("TRI_HALF_703", "Finisher 70.3 / Half Challenge (113 km)", "GYM_MULTI", "OURO", 800, "workspace_premium",
                    "Complete 1,9k nado + 90k bike + 21,1k corrida no mesmo dia ou salve seu tempo. Metade no nome, gigante na alma!", 1, "prova", "TRI_HALF_703", true),
            new BadgeDef("TRI_IRONMAN_1406", "Iron efra • Full / Challenge (226 km)", "GYM_MULTI", "LENDARIO", 1800, "workspace_premium",
                    "Complete 3,8k nado + 180k bike + 42,2k corrida no mesmo dia ou salve sua marca. Você virou notícia no grupo da família!", 1, "prova", "TRI_IRONMAN_1406", true),
            new BadgeDef("FINISH_RACE_GOAL", "Cruzou a Linha de Chegada", "GYM_MULTI", "OURO", 500, "sports_score",
                    "Conclua a prova-alvo de pelo menos 1 Evento cadastrado. Hora da selfie com a medalha!", 1, "prova", null, false),
            new BadgeDef("FINISH_RACE_GOAL_3", "Colecionador de Medalhas (3 Provas)", "GYM_MULTI", "LENDARIO", 900, "emoji_events",
                    "Conclua 3 provas-alvo de Eventos no efra. Já precisa de um cabide só pras medalhas!", 3, "provas", null, false),
            new BadgeDef("CROSS_SAME_DAY_5", "Turno Duplo (5 Dias)", "GYM_MULTI", "PRATA", 260, "diversity_3",
                    "Realize 2 ou mais modalidades diferentes no mesmo dia por 5 datas. Um treino foi pouco!", 5, "dias", null, false),

            // 6. CONSISTÊNCIA & VOLUME (CONSISTENCY) — 25 badges
            new BadgeDef("CONSISTENCY_DAY_STREAK", "Recorde de Dias Seguidos", "CONSISTENCY", "BRONZE", 120, "local_fire_department",
                    "Registre sua maior sequência consecutiva de dias treinando sem folga.", 1, "dias", "CONSISTENCY_DAY_STREAK", false),
            new BadgeDef("STREAK_3D", "Trinca Inicial (3 dias)", "CONSISTENCY", "BRONZE", 90, "local_fire_department",
                    "Treine 3 dias seguidos. A faísca inicial virou fogo!", 3, "dias", null, false),
            new BadgeDef("STREAK_7D", "Semana Sem Folga (7 dias)", "CONSISTENCY", "PRATA", 300, "local_fire_department",
                    "Treine 7 dias seguidos mantendo consistência máxima.", 7, "dias", null, false),
            new BadgeDef("STREAK_14D", "Quinzena de Aço (14 dias)", "CONSISTENCY", "OURO", 500, "whatshot",
                    "Treine 14 dias consecutivos sem quebrar a corrente.", 14, "dias", null, false),
            new BadgeDef("STREAK_21D", "Ciclo dos 21 Dias", "CONSISTENCY", "OURO", 650, "whatshot",
                    "Alcance 21 dias seguidos treinando. Diz a lenda que agora virou hábito automático!", 21, "dias", null, false),
            new BadgeDef("STREAK_30D", "Hábito Inquebrável (30 dias)", "CONSISTENCY", "LENDARIO", 1000, "whatshot",
                    "Treine 30 dias seguidos. Você esqueceu como é passar um dia sem suar!", 30, "dias", null, false),
            new BadgeDef("WEEK_WARRIOR", "Semana 100% Verde", "CONSISTENCY", "PRATA", 180, "verified",
                    "Feche semanas cumprindo tudo da planilha. O plano mandou e você obedeceu!", 1, "sem", "CONSISTENCY_GREEN_WEEKS_STREAK", false),
            new BadgeDef("WEEK_WARRIOR_4", "Mês Impecável (4 Semanas)", "CONSISTENCY", "OURO", 420, "verified",
                    "Feche 4 semanas inteiras 100% verdes. Até o treinador ficou sem desculpa pra puxar sua orelha!", 4, "sem", null, false),
            new BadgeDef("WEEK_WARRIOR_12", "Guardião Verde do efra (12 Sem.)", "CONSISTENCY", "LENDARIO", 900, "verified_user",
                    "Feche 12 semanas cumprindo todos os treinos. O algoritmo do efra já te usa como exemplo!", 12, "sem", null, false),
            new BadgeDef("CONSISTENCY_WEEK_KM", "Recorde Semanal (km)", "CONSISTENCY", "PRATA", 220, "calendar_view_week",
                    "Acumule sua maior quilometragem somada dentro de uma semana.", 1, "marca", "CONSISTENCY_WEEK_KM", false),
            new BadgeDef("CONSISTENCY_WEEK_HOURS", "Recorde Semanal (Horas)", "CONSISTENCY", "PRATA", 220, "hourglass_top",
                    "Acumule seu maior total de horas treinadas em uma semana.", 1, "marca", "CONSISTENCY_WEEK_HOURS", false),
            new BadgeDef("CONSISTENCY_MONTH_KM", "Recorde Mensal (km)", "CONSISTENCY", "OURO", 350, "calendar_month",
                    "Alcance sua maior quilometragem total dentro de um mês.", 1, "marca", "CONSISTENCY_MONTH_KM", false),
            new BadgeDef("WEEKEND_WARRIOR_5", "Dono do Fim de Semana (5×)", "CONSISTENCY", "BRONZE", 150, "weekend",
                    "Treine no Sábado e no Domingo do mesmo fim de semana por 5 vezes. Vida social agora usa GPS!", 5, "fds", null, false),
            new BadgeDef("TOTAL_HOURS_25", "25 Horas no Relógio", "CONSISTENCY", "BRONZE", 140, "timer",
                    "Acumule 25 horas totais de treinos realizados — mais de um dia inteiro suando!", 25, "h", null, false),
            new BadgeDef("TOTAL_HOURS_50", "50 Horas de Dedicação", "CONSISTENCY", "PRATA", 240, "timer",
                    "Acumule 50 horas totais de treinos realizados em qualquer modalidade.", 50, "h", null, false),
            new BadgeDef("TOTAL_HOURS_100", "Centena de Horas no efra (100h)", "CONSISTENCY", "OURO", 420, "schedule",
                    "Acumule 100 horas de treinos realizados no efra. Quatro dias inteiros em movimento!", 100, "h", null, false),
            new BadgeDef("TOTAL_HOURS_250", "Veterano 250 Horas", "CONSISTENCY", "LENDARIO", 900, "schedule",
                    "Acumule 250 horas totais de treinos realizados no sistema.", 250, "h", null, false),
            new BadgeDef("WEEK_10H", "Semana 10+ Horas", "CONSISTENCY", "OURO", 380, "hourglass_top",
                    "Acumule 10 horas ou mais treinadas em uma semana. Treinar virou meio expediente!", 10, "h", null, false),
            new BadgeDef("MONTH_30H", "Mês de Atleta (30+ Horas)", "CONSISTENCY", "OURO", 460, "calendar_month",
                    "Acumule 30 horas ou mais em um único mês.", 30, "h", null, false),
            new BadgeDef("ALL_YEAR_MONTHS_3", "Trimestre Ativo (3 Meses)", "CONSISTENCY", "BRONZE", 160, "auto_awesome",
                    "Treine em pelo menos 3 meses distintos do calendário. Fogo de palha passou longe!", 3, "meses", null, false),
            new BadgeDef("ALL_YEAR_MONTHS_6", "Semestre Sólido (6 Meses)", "CONSISTENCY", "OURO", 400, "stars",
                    "Mantenha constância treinando em 6 meses distintos. Choveu, esfriou e você continuou lá!", 6, "meses", null, false),
            new BadgeDef("HIGH_ENERGY_25", "Endorfina Pura (25× Nota 5)", "CONSISTENCY", "PRATA", 260, "sentiment_very_satisfied",
                    "Avalie 25 treinos realizados com sensação máxima (5/5). Quando o corpo voa e a cabeça sorri!", 25, "treinos", null, false),
            new BadgeDef("TOTAL_TSS_2000", "Motor de Carga (2.000 TSS)", "CONSISTENCY", "PRATA", 260, "electric_bolt",
                    "Acumule 2.000 pontos de TSS real em treinos executados.", 2000, "TSS", null, false),
            new BadgeDef("TOTAL_TSS_5000", "Usina de Performance (5.000 TSS)", "CONSISTENCY", "OURO", 480, "electric_bolt",
                    "Acumule 5.000 pontos de TSS real em treinos executados.", 5000, "TSS", null, false),
            new BadgeDef("TOTAL_TSS_10000", "Imortal do efra (10.000 TSS)", "CONSISTENCY", "LENDARIO", 850, "workspace_premium",
                    "Acumule 10.000 pontos de TSS no efra. Motor diesel, tanque infinito e zero desculpa!", 10000, "TSS", null, false)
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
        GarminConnection garminConnection = garminConnectionRepository.findByAthleteId(athleteId).orElse(null);
        AthleteAnamnesis anamnesis = anamnesisRepository.findByAthleteId(athleteId).orElse(null);
        AthleteBiometrics biometrics = biometricsRepository.findByAthleteId(athleteId).orElse(null);

        Map<String, AthleteBadge> persistedMap = new HashMap<>();
        for (AthleteBadge b : badgeRepository.findByAthleteId(athleteId)) {
            persistedMap.put(b.getBadgeKey(), b);
        }

        int realizedCount = 0;
        int garminSyncCount = 0;
        int precision90Count = 0;
        int highEnergyCount = 0;
        double maxRunDist = 0;
        double maxRunSingleElev = 0;
        double totalRunKm = 0;
        double totalRunElevM = 0;
        double totalTrailKm = 0;
        int totalRunMinutes = 0;
        int runSessionsCount = 0;
        int walkHikeCount = 0;
        int trailRunCount = 0;
        int treadmillRunCount = 0;
        int runSpeedSessionsCount = 0;
        int runTempoSessionsCount = 0;
        int runProgressiveCount = 0;
        int runZ2SessionsCount = 0;
        int runZ2_50MinHit = 0;
        int runZ2_90MinHit = 0;
        int run10kPlusCount = 0;
        int run21kPlusCount = 0;
        int run42kPlusCount = 0;
        int runCadence175Count = 0;
        int runCadence180Count = 0;
        int runCadenceEliteHit = 0;
        int runSub6Hit = 0;
        int runSub5Hit = 0;
        int runSub430Hit = 0;
        int runSub4Hit = 0;
        int runSub50_10kHit = 0;
        int runSub45_10kHit = 0;
        int runSub40_10kHit = 0;
        int runHmSub2hHit = 0;
        int runHmSub145Hit = 0;
        int runBestKm400Hit = 0;
        int runBestKm330Hit = 0;
        int runLowHrHeroHit = 0;
        int runHeartEfficiencyHit = 0;
        int runPaceSniperCount = 0;
        int runFiveLongsCount = 0;
        int runSundayCount = 0;
        int runMaxRatingCount = 0;
        int runRaceFinishCount = 0;
        int runZ5SecondsTotal = 0;
        int runZ4SecondsTotal = 0;
        Map<String, Double> runMonthKm = new HashMap<>();
        Map<LocalDate, Double> runWeekKm = new HashMap<>();
        Set<LocalDate> satLongMondays = new HashSet<>();
        Set<LocalDate> sunLongMondays = new HashSet<>();

        double maxBikeDist = 0;
        double totalBikeKm = 0;
        double totalBikeElevM = 0;
        int totalBikeMinutes = 0;
        int bikeSessionsCount = 0;
        int bikeSpeed30Hit = 0;
        int bikeSpeed35Hit = 0;
        int bikeCadence90Count = 0;
        int bikeWatt200Hit = 0;
        int bikeWatt250Hit = 0;
        int virtualBikeCount = 0;
        int mtbGravelCount = 0;
        Map<String, Double> bikeMonthKm = new HashMap<>();

        double maxSwimMeters = 0;
        double totalSwimKm = 0;
        int totalSwimMinutes = 0;
        int swimSessionsCount = 0;
        int swimSub2Hit = 0;
        int swimSub145Hit = 0;
        int openWaterSwimCount = 0;
        Map<String, Double> swimMonthKm = new HashMap<>();

        int gymSessionsCount = 0;
        int totalGymMinutes = 0;
        double totalGymTonnageKg = 0;
        int mobilityZenCount = 0;
        int hiitCardioCount = 0;
        int multiSessionsCount = 0;
        int feedbackSessionsCount = 0;
        int totalActualMinutes = 0;
        int totalActualTss = 0;
        int raceFinishCount = 0;
        Set<String> corePillars = new HashSet<>();
        Set<String> activeMonths = new HashSet<>();
        Map<LocalDate, Integer> weekTotalMinutes = new HashMap<>();
        Map<String, Integer> monthTotalMinutes = new HashMap<>();
        Map<LocalDate, Set<String>> groupsByDay = new HashMap<>();

        int triSprintHit = 0;
        int triOlympicHit = 0;
        int triHalf703Hit = 0;
        int triIronmanHit = 0;
        Map<LocalDate, Double> daySwimKm = new HashMap<>();
        Map<LocalDate, Double> dayBikeKm = new HashMap<>();
        Map<LocalDate, Double> dayRunKm = new HashMap<>();

        Set<LocalDate> trainedDays = new TreeSet<>();
        Map<LocalDate, Boolean> weekHasWorkouts = new HashMap<>();
        Map<LocalDate, Boolean> weekAllRealized = new HashMap<>();

        Map<String, LocalDate> unlockDateHint = new HashMap<>();
        Map<String, Long> unlockWorkoutHint = new HashMap<>();

        int z2CeilingBpm = (biometrics != null && biometrics.getZ2MaxBpm() != null && biometrics.getZ2MaxBpm() > 90)
                ? biometrics.getZ2MaxBpm() + 4 : 148;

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
            LocalDate wDate = s.getDate() != null ? s.getDate() : LocalDate.now();
            String ym = s.getDate() != null ? s.getDate().toString().substring(0, 7) : null;
            LocalDate monday = s.getDate() != null ? s.getDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)) : null;

            if (s.getDate() != null) {
                trainedDays.add(s.getDate());
                activeMonths.add(ym);
            }
            if ((s.getSyncSource() != null && s.getSyncSource().toLowerCase().contains("garmin"))
                    || (s.getDeviceName() != null && s.getDeviceName().toLowerCase().contains("garmin"))) {
                garminSyncCount++;
                unlockDateHint.putIfAbsent("GARMIN_CONNECTED", wDate);
                unlockWorkoutHint.putIfAbsent("GARMIN_CONNECTED", s.getId());
            }
            if (s.getPlannedDurationMinutes() != null && s.getPlannedDurationMinutes() > 0
                    && s.getActualDurationMinutes() != null && s.getActualDurationMinutes() > 0) {
                double ratio = s.getActualDurationMinutes() / (double) s.getPlannedDurationMinutes();
                if (ratio >= 0.90 && ratio <= 1.10) {
                    precision90Count++;
                }
            }
            if (s.getFeedbackRating() != null && s.getFeedbackRating() >= 5) {
                highEnergyCount++;
            }
            if (s.getFeedbackRating() != null || (s.getAthleteFeedbackNotes() != null && !s.getAthleteFeedbackNotes().isBlank())) {
                feedbackSessionsCount++;
                if (feedbackSessionsCount == 10) {
                    unlockDateHint.putIfAbsent("VOICE_OF_ATHLETE", wDate);
                    unlockWorkoutHint.putIfAbsent("VOICE_OF_ATHLETE", s.getId());
                }
            }
            int durMin = s.getActualDurationMinutes() != null ? s.getActualDurationMinutes() : 0;
            if (durMin > 0) {
                totalActualMinutes += durMin;
                if (monday != null) weekTotalMinutes.merge(monday, durMin, Integer::sum);
                if (ym != null) monthTotalMinutes.merge(ym, durMin, Integer::sum);
            }
            if (s.getActualTss() != null) totalActualTss += s.getActualTss();
            boolean isRaceSession = s.getTitle() != null && s.getTitle().toUpperCase().startsWith("PROVA ALVO:");
            if (isRaceSession) {
                raceFinishCount++;
                unlockDateHint.putIfAbsent("FINISH_RACE_GOAL", wDate);
                unlockWorkoutHint.putIfAbsent("FINISH_RACE_GOAL", s.getId());
            }

            String modUpper = s.getModality() != null ? s.getModality().toUpperCase() : "";
            String grp = resolveGroup(s.getModality());
            if (s.getDate() != null) {
                groupsByDay.computeIfAbsent(s.getDate(), d -> new HashSet<>()).add(grp);
            }
            double dist = s.getActualDistanceKm() != null ? s.getActualDistanceKm() : 0.0;
            double elev = s.getActualElevationGainM() != null ? s.getActualElevationGainM() : 0.0;

            if ("RUN_WALK".equals(grp)) {
                corePillars.add("RUN_WALK");
                boolean isPureRun = !modUpper.equals("WALK") && !modUpper.equals("HIKE");
                if (dist > maxRunDist) maxRunDist = dist;
                if (elev > maxRunSingleElev) maxRunSingleElev = elev;
                totalRunKm += dist;
                totalRunElevM += elev;
                if (isRaceSession) {
                    runRaceFinishCount++;
                    unlockDateHint.putIfAbsent("RUN_RACE_GRADUATE", wDate);
                    unlockWorkoutHint.putIfAbsent("RUN_RACE_GRADUATE", s.getId());
                }
                if (modUpper.equals("WALK") || modUpper.equals("HIKE")) {
                    walkHikeCount++;
                }
                if (modUpper.equals("TRAILRUN") || modUpper.equals("HIKE")) {
                    trailRunCount++;
                    totalTrailKm += dist;
                }
                if (modUpper.equals("TREADMILLRUN")) treadmillRunCount++;

                if (isPureRun) {
                    if (s.getDate() != null) dayRunKm.merge(s.getDate(), dist, Double::sum);
                    runSessionsCount++;
                    totalRunMinutes += durMin;
                    if (dist >= 10.0) run10kPlusCount++;
                    if (dist >= 15.0) runFiveLongsCount++;
                    if (dist >= 21.1) run21kPlusCount++;
                    if (dist >= 42.2) run42kPlusCount++;
                    if (s.getDate() != null && monday != null && dist >= 12.0) {
                        if (s.getDate().getDayOfWeek() == DayOfWeek.SATURDAY) satLongMondays.add(monday);
                        if (s.getDate().getDayOfWeek() == DayOfWeek.SUNDAY) sunLongMondays.add(monday);
                    }
                    if (s.getDate() != null && s.getDate().getDayOfWeek() == DayOfWeek.SUNDAY) runSundayCount++;
                    if (s.getFeedbackRating() != null && s.getFeedbackRating() >= 5) runMaxRatingCount++;

                    if ("INTERVALADO_Z5".equalsIgnoreCase(s.getSessionType())
                            || (s.getTitle() != null && (s.getTitle().contains("Tiro") || s.getTitle().contains("Interval")))) {
                        runSpeedSessionsCount++;
                    }
                    if ("TEMPO_RUN".equalsIgnoreCase(s.getSessionType())
                            || (s.getTitle() != null && (s.getTitle().toLowerCase().contains("tempo") || s.getTitle().toLowerCase().contains("limiar")))) {
                        runTempoSessionsCount++;
                    }
                    if ("FARTLEK".equalsIgnoreCase(s.getSessionType())
                            || (s.getTitle() != null && (s.getTitle().toLowerCase().contains("progressiv") || s.getTitle().toLowerCase().contains("fartlek")))) {
                        runProgressiveCount++;
                    }

                    int z1s = s.getZ1SecondsActual() != null ? s.getZ1SecondsActual() : 0;
                    int z2s = s.getZ2SecondsActual() != null ? s.getZ2SecondsActual() : 0;
                    int z3s = s.getZ3SecondsActual() != null ? s.getZ3SecondsActual() : 0;
                    int z4s = s.getZ4SecondsActual() != null ? s.getZ4SecondsActual() : 0;
                    int z5s = s.getZ5SecondsActual() != null ? s.getZ5SecondsActual() : 0;
                    runZ4SecondsTotal += z4s;
                    runZ5SecondsTotal += z5s;
                    int totalZSec = z1s + z2s + z3s + z4s + z5s;
                    boolean mostlyZ2 = (totalZSec > 0 && z2s >= totalZSec * 0.60)
                            || ("REGENERATIVO".equalsIgnoreCase(s.getSessionType()) && (s.getActualHeartRateAvg() == null || s.getActualHeartRateAvg() <= 152))
                            || (s.getPlannedHeartRateZone() != null && s.getPlannedHeartRateZone().contains("2") && "COMPLETED".equalsIgnoreCase(s.getStatus()));
                    if (mostlyZ2) runZ2SessionsCount++;

                    boolean lowHrOrZ1Z2 = (totalZSec > 0 && (z1s + z2s) >= totalZSec * 0.65)
                            || (s.getActualHeartRateAvg() != null && s.getActualHeartRateAvg() > 0 && s.getActualHeartRateAvg() <= z2CeilingBpm);
                    if (durMin >= 50 && lowHrOrZ1Z2) {
                        runZ2_50MinHit = 1;
                        unlockDateHint.putIfAbsent("RUN_Z2_50_MIN", wDate);
                        unlockWorkoutHint.putIfAbsent("RUN_Z2_50_MIN", s.getId());
                    }
                    if (durMin >= 90 && lowHrOrZ1Z2) {
                        runZ2_90MinHit = 1;
                        unlockDateHint.putIfAbsent("RUN_Z2_90_MIN", wDate);
                        unlockWorkoutHint.putIfAbsent("RUN_Z2_90_MIN", s.getId());
                    }

                    Integer cad = s.getActualCadence();
                    if (cad != null) {
                        if (cad >= 175) runCadence175Count++;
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
                    if (paceSec == null && dist >= 1.0 && durMin > 0) {
                        double durSec = (s.getActualDurationSeconds() != null && s.getActualDurationSeconds() > 0)
                                ? s.getActualDurationSeconds()
                                : durMin * 60.0;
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
                    if (paceSec != null && dist >= 10.0) {
                        if (paceSec <= 300.0) {
                            runSub50_10kHit = 1;
                            unlockDateHint.putIfAbsent("RUN_SUB50_10K", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_SUB50_10K", s.getId());
                        }
                        if (paceSec <= 270.0) {
                            runSub45_10kHit = 1;
                            unlockDateHint.putIfAbsent("RUN_SUB45_10K", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_SUB45_10K", s.getId());
                        }
                        if (paceSec <= 240.0) {
                            runSub40_10kHit = 1;
                            unlockDateHint.putIfAbsent("RUN_SUB40_10K", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_SUB40_10K", s.getId());
                        }
                    }
                    if (dist >= 21.1 && durMin > 0) {
                        if (durMin <= 120) {
                            runHmSub2hHit = 1;
                            unlockDateHint.putIfAbsent("RUN_HM_SUB2H", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_HM_SUB2H", s.getId());
                        }
                        if (durMin <= 105) {
                            runHmSub145Hit = 1;
                            unlockDateHint.putIfAbsent("RUN_HM_SUB145", wDate);
                            unlockWorkoutHint.putIfAbsent("RUN_HM_SUB145", s.getId());
                        }
                    }
                    if (dist >= 8.0 && paceSec != null && paceSec < 330.0
                            && s.getActualHeartRateAvg() != null && s.getActualHeartRateAvg() > 0 && s.getActualHeartRateAvg() <= 155) {
                        runHeartEfficiencyHit = 1;
                        unlockDateHint.putIfAbsent("RUN_HEART_EFFICIENCY", wDate);
                        unlockWorkoutHint.putIfAbsent("RUN_HEART_EFFICIENCY", s.getId());
                    }
                    Double bestKmSec = parsePaceSeconds(s.getActualBestKmPace());
                    if (bestKmSec != null && bestKmSec < 240.0) {
                        runBestKm400Hit = 1;
                        unlockDateHint.putIfAbsent("RUN_BEST_KM_SUB4", wDate);
                        unlockWorkoutHint.putIfAbsent("RUN_BEST_KM_SUB4", s.getId());
                    }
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

                if (ym != null) runMonthKm.merge(ym, dist, Double::sum);
                if (monday != null) runWeekKm.merge(monday, dist, Double::sum);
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
                if (s.getDate() != null) dayBikeKm.merge(s.getDate(), dist, Double::sum);
                bikeSessionsCount++;
                totalBikeMinutes += durMin;
                if (dist > maxBikeDist) maxBikeDist = dist;
                totalBikeKm += dist;
                totalBikeElevM += elev;
                if (ym != null) bikeMonthKm.merge(ym, dist, Double::sum);
                if (modUpper.equals("VIRTUALRIDE")) virtualBikeCount++;
                if (modUpper.equals("MOUNTAINBIKERIDE") || modUpper.equals("GRAVELRIDE")) mtbGravelCount++;

                Double avgSpd = s.getActualAvgSpeedKmh();
                if ((avgSpd == null || avgSpd <= 0) && dist >= 20.0 && durMin > 0) {
                    avgSpd = dist / (durMin / 60.0);
                }
                if (dist >= 20.0 && avgSpd != null) {
                    if (avgSpd >= 30.0) {
                        bikeSpeed30Hit = 1;
                        unlockDateHint.putIfAbsent("BIKE_SPEED_30KMH", wDate);
                        unlockWorkoutHint.putIfAbsent("BIKE_SPEED_30KMH", s.getId());
                    }
                    if (avgSpd >= 35.0) {
                        bikeSpeed35Hit = 1;
                        unlockDateHint.putIfAbsent("BIKE_SPEED_35KMH", wDate);
                        unlockWorkoutHint.putIfAbsent("BIKE_SPEED_35KMH", s.getId());
                    }
                }
                if (durMin >= 30 && s.getActualCadence() != null && s.getActualCadence() >= 90) {
                    bikeCadence90Count++;
                }
                if (s.getActualPowerWatts() != null) {
                    if (durMin >= 30 && s.getActualPowerWatts() >= 200) {
                        bikeWatt200Hit = 1;
                        unlockDateHint.putIfAbsent("BIKE_WATT_ENGINE_200", wDate);
                        unlockWorkoutHint.putIfAbsent("BIKE_WATT_ENGINE_200", s.getId());
                    }
                    if (durMin >= 20 && s.getActualPowerWatts() >= 250) {
                        bikeWatt250Hit = 1;
                        unlockDateHint.putIfAbsent("BIKE_WATT_ROCKET_250", wDate);
                        unlockWorkoutHint.putIfAbsent("BIKE_WATT_ROCKET_250", s.getId());
                    }
                }
                if (dist >= 40.0) { unlockDateHint.putIfAbsent("BIKE_40K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_40K", s.getId()); }
                if (dist >= 60.0) { unlockDateHint.putIfAbsent("BIKE_60K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_60K", s.getId()); }
                if (dist >= 80.0) { unlockDateHint.putIfAbsent("BIKE_80K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_80K", s.getId()); }
                if (dist >= 100.0) { unlockDateHint.putIfAbsent("BIKE_100K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_100K", s.getId()); }
                if (dist >= 160.0) { unlockDateHint.putIfAbsent("BIKE_160K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_160K", s.getId()); }
                if (dist >= 200.0) { unlockDateHint.putIfAbsent("BIKE_200K", wDate); unlockWorkoutHint.putIfAbsent("BIKE_200K", s.getId()); }
            } else if ("SWIMMING".equals(grp)) {
                corePillars.add("SWIMMING");
                if (s.getDate() != null) daySwimKm.merge(s.getDate(), dist, Double::sum);
                swimSessionsCount++;
                totalSwimMinutes += durMin;
                double meters = dist * 1000.0;
                if (meters > maxSwimMeters) maxSwimMeters = meters;
                totalSwimKm += dist;
                if (ym != null) swimMonthKm.merge(ym, dist, Double::sum);
                if (modUpper.equals("OPENWATERSWIM")) openWaterSwimCount++;

                Double swimPaceSec = parsePaceSeconds(s.getActualPace());
                if (swimPaceSec == null && meters >= 300.0 && durMin > 0) {
                    double durSec = (s.getActualDurationSeconds() != null && s.getActualDurationSeconds() > 0)
                            ? s.getActualDurationSeconds()
                            : durMin * 60.0;
                    swimPaceSec = durSec / (meters / 100.0);
                }
                if (meters >= 500.0 && swimPaceSec != null) {
                    if (swimPaceSec < 120.0) {
                        swimSub2Hit = 1;
                        unlockDateHint.putIfAbsent("SWIM_SUB2_PACE", wDate);
                        unlockWorkoutHint.putIfAbsent("SWIM_SUB2_PACE", s.getId());
                    }
                    if (swimPaceSec < 105.0) {
                        swimSub145Hit = 1;
                        unlockDateHint.putIfAbsent("SWIM_SUB145_PACE", wDate);
                        unlockWorkoutHint.putIfAbsent("SWIM_SUB145_PACE", s.getId());
                    }
                }
                if (meters >= 400.0) { unlockDateHint.putIfAbsent("SWIM_400M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_400M", s.getId()); }
                if (meters >= 800.0) { unlockDateHint.putIfAbsent("SWIM_800M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_800M", s.getId()); }
                if (meters >= 1000.0) { unlockDateHint.putIfAbsent("SWIM_1000M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_1000M", s.getId()); }
                if (meters >= 1500.0) { unlockDateHint.putIfAbsent("SWIM_1500M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_1500M", s.getId()); }
                if (meters >= 2000.0) { unlockDateHint.putIfAbsent("SWIM_2000M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_2000M", s.getId()); }
                if (meters >= 2500.0) { unlockDateHint.putIfAbsent("SWIM_2500M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_2500M", s.getId()); }
                if (meters >= 3000.0) { unlockDateHint.putIfAbsent("SWIM_3000M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_3000M", s.getId()); }
                if (meters >= 5000.0) { unlockDateHint.putIfAbsent("SWIM_5000M", wDate); unlockWorkoutHint.putIfAbsent("SWIM_5000M", s.getId()); }
            } else if ("GYM_STRENGTH".equals(grp)) {
                corePillars.add("GYM_STRENGTH");
                gymSessionsCount++;
                totalGymMinutes += durMin;
                totalGymTonnageKg += computeSessionTonnage(s.getStrengthBlocksJson());
                if (modUpper.equals("YOGA") || modUpper.equals("PILATES") || modUpper.equals("MOBILIDADE")) mobilityZenCount++;
                if (modUpper.equals("HIIT") || modUpper.equals("CARDIO")) hiitCardioCount++;
            } else if ("MULTISPORT".equals(grp)) {
                corePillars.add("CYCLING");
                corePillars.add("RUN_WALK");
                multiSessionsCount++;
                if (dist >= 24.5) { triSprintHit = 1; unlockDateHint.putIfAbsent("TRI_SPRINT", wDate); unlockWorkoutHint.putIfAbsent("TRI_SPRINT", s.getId()); }
                if (dist >= 49.0) { triOlympicHit = 1; unlockDateHint.putIfAbsent("TRI_OLYMPIC", wDate); unlockWorkoutHint.putIfAbsent("TRI_OLYMPIC", s.getId()); }
                if (dist >= 108.0) { triHalf703Hit = 1; unlockDateHint.putIfAbsent("TRI_HALF_703", wDate); unlockWorkoutHint.putIfAbsent("TRI_HALF_703", s.getId()); }
                if (dist >= 218.0) { triIronmanHit = 1; unlockDateHint.putIfAbsent("TRI_IRONMAN_1406", wDate); unlockWorkoutHint.putIfAbsent("TRI_IRONMAN_1406", s.getId()); }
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

        for (LocalDate d : daySwimKm.keySet()) {
            double sw = daySwimKm.getOrDefault(d, 0.0);
            double bk = dayBikeKm.getOrDefault(d, 0.0);
            double rn = dayRunKm.getOrDefault(d, 0.0);
            if (sw >= 0.65 && bk >= 18.0 && rn >= 4.5) {
                triSprintHit = 1;
                unlockDateHint.putIfAbsent("TRI_SPRINT", d);
            }
            if (sw >= 1.35 && bk >= 37.0 && rn >= 9.2) {
                triOlympicHit = 1;
                unlockDateHint.putIfAbsent("TRI_OLYMPIC", d);
            }
            if (sw >= 1.7 && bk >= 85.0 && rn >= 19.5) {
                triHalf703Hit = 1;
                unlockDateHint.putIfAbsent("TRI_HALF_703", d);
            }
            if (sw >= 3.5 && bk >= 172.0 && rn >= 40.0) {
                triIronmanHit = 1;
                unlockDateHint.putIfAbsent("TRI_IRONMAN_1406", d);
            }
        }

        double maxRunMonthKm = runMonthKm.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);
        double maxRunWeekKm = runWeekKm.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);
        double maxBikeMonthKm = bikeMonthKm.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);
        double maxSwimMonthKm = swimMonthKm.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);
        double maxWeekHours = weekTotalMinutes.values().stream().mapToInt(Integer::intValue).max().orElse(0) / 60.0;
        double maxMonthHours = monthTotalMinutes.values().stream().mapToInt(Integer::intValue).max().orElse(0) / 60.0;
        int backToBackLongWeekends = (int) satLongMondays.stream().filter(sunLongMondays::contains).count();
        int sameDayDoubleModalityDays = (int) groupsByDay.values().stream().filter(set -> set.size() >= 2).count();
        boolean garminConnectedNow = garminSyncCount > 0 || (garminConnection != null
                && garminConnection.getLastSyncStatus() != null
                && !"DISCONNECTED".equalsIgnoreCase(garminConnection.getLastSyncStatus()));
        boolean anamnesisCompleted = anamnesis != null && Boolean.TRUE.equals(anamnesis.getParqDeclarationAccepted());
        boolean biometricsCalibrated = biometrics != null
                && biometrics.getMaxHeartRate() != null && biometrics.getMaxHeartRate() > 100
                && (biometrics.getFtpCycling() != null
                || (biometrics.getLactateThresholdPace() != null && !biometrics.getLactateThresholdPace().isBlank())
                || (biometrics.getCssSwimPace() != null && !biometrics.getCssSwimPace().isBlank()));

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
                case "EVENT_COMMANDER_3" -> eventsCount;
                case "TRIPLE_THREAT", "ALL_ROUNDER_4" -> corePillars.size();
                case "VOICE_OF_ATHLETE", "VOICE_OF_ATHLETE_50" -> feedbackSessionsCount;
                case "GARMIN_CONNECTED" -> garminConnectedNow ? 1 : 0;
                case "GARMIN_SYNC_10", "GARMIN_SYNC_50" -> garminSyncCount;
                case "ANAMNESIS_COMPLETE" -> anamnesisCompleted ? 1 : 0;
                case "PRECISION_90_FIVE" -> precision90Count;
                case "EARLY_ADOPTER_PROFILE" -> biometricsCalibrated ? 1 : 0;
                case "RUN_3K", "RUN_5K", "RUN_10K", "RUN_15K", "RUN_21K", "RUN_42K", "RUN_ULTRA_50K" ->
                        prHasValue ? def.targetValue() : maxRunDist;
                case "RUN_LONG_STRONG", "RUN_ULTRA_35K" -> maxRunDist;
                case "RUN_100K_MONTH", "RUN_200K_MONTH", "RUN_300K_MONTH" -> maxRunMonthKm;
                case "RUN_50K_WEEK", "RUN_80K_WEEK" -> maxRunWeekKm;
                case "RUN_TOTAL_100K", "RUN_TOTAL_500K", "RUN_TOTAL_1000K", "RUN_TOTAL_2000K" -> totalRunKm;
                case "RUN_TRAIL_BLAZER" -> trailRunCount;
                case "RUN_TRAIL_50K" -> totalTrailKm;
                case "RUN_TREADMILL_MASTER" -> treadmillRunCount;
                case "RUN_WALK_STEP" -> walkHikeCount;
                case "RUN_CLIMBER_1000M", "RUN_CLIMBER_3000M", "RUN_CLIMBER_10000M" -> totalRunElevM;
                case "RUN_MOUNTAIN_KING" -> maxRunSingleElev;
                case "RUN_SPEEDSTER_10", "RUN_SPEEDSTER_25" -> runSpeedSessionsCount;
                case "RUN_TEMPO_MASTER", "RUN_TEMPO_20" -> runTempoSessionsCount;
                case "RUN_PROGRESSIVE_5" -> runProgressiveCount;
                case "RUN_Z2_MASTER" -> runZ2SessionsCount;
                case "RUN_Z2_50_MIN" -> runZ2_50MinHit;
                case "RUN_Z2_90_MIN" -> runZ2_90MinHit;
                case "RUN_Z5_HUNTER" -> runZ5SecondsTotal / 60.0;
                case "RUN_Z4_ENGINE" -> runZ4SecondsTotal / 60.0;
                case "RUN_SUB6_PACE" -> runSub6Hit;
                case "RUN_SUB5_PACE" -> runSub5Hit;
                case "RUN_SUB430_PACE" -> runSub430Hit;
                case "RUN_SUB4_PACE" -> runSub4Hit;
                case "RUN_SUB50_10K" -> runSub50_10kHit;
                case "RUN_SUB45_10K" -> runSub45_10kHit;
                case "RUN_SUB40_10K" -> runSub40_10kHit;
                case "RUN_HM_SUB2H" -> runHmSub2hHit;
                case "RUN_HM_SUB145" -> runHmSub145Hit;
                case "RUN_BEST_KM_SUB4" -> runBestKm400Hit;
                case "RUN_KM_FLASH_330" -> runBestKm330Hit;
                case "RUN_CADENCE_175" -> runCadence175Count;
                case "RUN_CADENCE_180" -> runCadence180Count;
                case "RUN_CADENCE_ELITE" -> runCadenceEliteHit;
                case "RUN_LOW_HR_HERO" -> runLowHrHeroHit;
                case "RUN_HEART_EFFICIENCY" -> runHeartEfficiencyHit;
                case "RUN_PACE_SNIPER" -> runPaceSniperCount;
                case "RUN_DOUBLE_DIGITS_5" -> run10kPlusCount;
                case "RUN_FIVE_LONGS" -> runFiveLongsCount;
                case "RUN_TEN_HALF_MARATHONS" -> run21kPlusCount;
                case "RUN_MARATHON_PAIR" -> run42kPlusCount;
                case "RUN_BACK_TO_BACK_LONGS" -> backToBackLongWeekends;
                case "RUN_SESSIONS_25", "RUN_SESSIONS_75", "RUN_ALL_WEATHER_RUNNER" -> runSessionsCount;
                case "RUN_50_HOURS" -> totalRunMinutes / 60.0;
                case "RUN_SUNDAY_CLUB" -> runSundayCount;
                case "RUN_ZERO_STOP" -> runMaxRatingCount;
                case "RUN_RACE_GRADUATE" -> runRaceFinishCount;
                case "BIKE_40K", "BIKE_60K", "BIKE_80K", "BIKE_100K", "BIKE_160K", "BIKE_200K" -> maxBikeDist;
                case "BIKE_TOTAL_500K", "BIKE_TOTAL_2000K", "BIKE_TOTAL_5000K" -> totalBikeKm;
                case "BIKE_250K_MONTH", "BIKE_600K_MONTH" -> maxBikeMonthKm;
                case "BIKE_SESSIONS_10", "BIKE_SESSIONS_50" -> bikeSessionsCount;
                case "BIKE_SPEED_30KMH" -> bikeSpeed30Hit;
                case "BIKE_SPEED_35KMH" -> bikeSpeed35Hit;
                case "BIKE_CADENCE_90" -> bikeCadence90Count;
                case "BIKE_WATT_ENGINE_200" -> bikeWatt200Hit;
                case "BIKE_WATT_ROCKET_250" -> bikeWatt250Hit;
                case "BIKE_50_HOURS" -> totalBikeMinutes / 60.0;
                case "BIKE_ELEV_5000M" -> totalBikeElevM;
                case "BIKE_VIRTUAL_10" -> virtualBikeCount;
                case "BIKE_MTB_GRAVEL_5" -> mtbGravelCount;
                case "SWIM_400M", "SWIM_800M", "SWIM_1500M" ->
                        prHasValue ? def.targetValue() : maxSwimMeters;
                case "SWIM_1000M", "SWIM_2000M", "SWIM_2500M", "SWIM_3000M", "SWIM_5000M" -> maxSwimMeters;
                case "SWIM_SESSIONS_10", "SWIM_SESSIONS_30" -> swimSessionsCount;
                case "SWIM_SUB2_PACE" -> swimSub2Hit;
                case "SWIM_SUB145_PACE" -> swimSub145Hit;
                case "SWIM_TOTAL_10K", "SWIM_TOTAL_25K", "SWIM_TOTAL_50K", "SWIM_TOTAL_100K" -> totalSwimKm;
                case "SWIM_10K_MONTH" -> maxSwimMonthKm;
                case "SWIM_20_HOURS" -> totalSwimMinutes / 60.0;
                case "SWIM_OPEN_WATER", "SWIM_OPEN_WATER_10" -> openWaterSwimCount;
                case "GYM_5_SESSIONS", "GYM_10_SESSIONS", "GYM_20_SESSIONS", "GYM_50_SESSIONS", "GYM_100_SESSIONS" -> gymSessionsCount;
                case "GYM_TOTAL_10_TONS", "GYM_TOTAL_50_TONS" -> totalGymTonnageKg;
                case "GYM_10_HOURS" -> totalGymMinutes / 60.0;
                case "MOBILITY_ZEN_5", "MOBILITY_ZEN_15" -> mobilityZenCount;
                case "HIIT_WARRIOR_5", "HIIT_WARRIOR_15" -> hiitCardioCount;
                case "TRI_BRICK", "MULTI_TRI_SESSIONS_3", "TRI_BRICK_5", "TRI_BRICK_15" -> multiSessionsCount;
                case "TRI_SPRINT" -> prHasValue ? 1 : triSprintHit;
                case "TRI_OLYMPIC" -> prHasValue ? 1 : triOlympicHit;
                case "TRI_HALF_703" -> prHasValue ? 1 : triHalf703Hit;
                case "TRI_IRONMAN_1406" -> prHasValue ? 1 : triIronmanHit;
                case "FINISH_RACE_GOAL", "FINISH_RACE_GOAL_3" -> raceFinishCount;
                case "CROSS_SAME_DAY_5" -> sameDayDoubleModalityDays;
                case "WEEK_WARRIOR" -> prHasValue ? Math.max(greenWeeks, pr.getNumericValue()) : greenWeeks;
                case "WEEK_WARRIOR_4", "WEEK_WARRIOR_12" -> greenWeeks;
                case "CONSISTENCY_DAY_STREAK" -> prHasValue ? Math.max(maxDayStreak, pr.getNumericValue()) : maxDayStreak;
                case "STREAK_3D", "STREAK_7D", "STREAK_14D", "STREAK_21D", "STREAK_30D" -> maxDayStreak;
                case "WEEKEND_WARRIOR_5" -> weekendDoubles;
                case "TOTAL_HOURS_25", "TOTAL_HOURS_50", "TOTAL_HOURS_100", "TOTAL_HOURS_250" -> totalHours;
                case "WEEK_10H" -> maxWeekHours;
                case "MONTH_30H" -> maxMonthHours;
                case "ALL_YEAR_MONTHS_3", "ALL_YEAR_MONTHS_6" -> activeMonths.size();
                case "HIGH_ENERGY_25" -> highEnergyCount;
                case "TOTAL_TSS_2000", "TOTAL_TSS_5000", "TOTAL_TSS_10000" -> totalActualTss;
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

        // Order badges by family difficulty sequence (keeping Bronze -> Prata -> Ouro -> Lendario progressions together)
        List<String> familySequence = List.of(
                "FIRST_WORKOUT", "TEN_SESSIONS", "TWENTY_FIVE_SESSIONS", "FIFTY_SESSIONS", "CENTURY_SESSIONS", "TWO_HUNDRED_SESSIONS",
                "RUN_400M", "RUN_800M", "RUN_1000M", "RUN_1K", "RUN_3K", "RUN_5K", "RUN_10K", "RUN_15K", "RUN_21K", "RUN_LONG_STRONG", "RUN_ULTRA_35K", "RUN_42K", "RUN_ULTRA_50K",
                "SWIM_50M", "SWIM_100M", "SWIM_200M", "SWIM_400M", "SWIM_800M", "SWIM_1000M", "SWIM_1500M", "SWIM_2000M", "SWIM_2500M", "SWIM_3000M", "SWIM_5000M",
                "STREAK_3D", "CONSISTENCY_DAY_STREAK", "STREAK_7D", "STREAK_14D", "STREAK_21D", "STREAK_30D",
                "EARLY_ADOPTER_PROFILE", "ANAMNESIS_COMPLETE",
                "EVENT_PLANNER", "EVENT_COMMANDER_3",
                "VOICE_OF_ATHLETE", "VOICE_OF_ATHLETE_50",
                "BIKE_40K", "BIKE_60K", "BIKE_80K", "BIKE_100K", "BIKE_160K", "BIKE_200K",
                "GARMIN_CONNECTED", "GARMIN_SYNC_10", "GARMIN_SYNC_50",
                "RUN_WALK_STEP", "RUN_SESSIONS_25", "RUN_SESSIONS_75", "RUN_ALL_WEATHER_RUNNER",
                "RUN_SUB6_PACE", "RUN_SUB5_PACE", "RUN_BEST_PACE_5K", "RUN_BEST_KM_SUB4", "RUN_SUB430_PACE", "RUN_KM_FLASH_330", "RUN_SUB4_PACE",
                "GYM_5_SESSIONS", "GYM_10_SESSIONS", "GYM_20_SESSIONS", "GYM_50_SESSIONS", "GYM_100_SESSIONS",
                "GYM_MAX_PUSHUPS", "GYM_MAX_CRUNCHES", "GYM_MAX_PULLUPS",
                "MOBILITY_ZEN_5", "MOBILITY_ZEN_15",
                "RUN_TREADMILL_MASTER", "RUN_ZERO_STOP", "RUN_PROGRESSIVE_5", "RUN_PACE_SNIPER",
                "BIKE_SESSIONS_10", "BIKE_VIRTUAL_10", "BIKE_MTB_GRAVEL_5", "BIKE_SESSIONS_50",
                "SWIM_SESSIONS_10", "SWIM_SESSIONS_30",
                "RUN_CADENCE_175", "RUN_CADENCE_180", "RUN_CADENCE_ELITE",
                "RUN_TRAIL_BLAZER", "RUN_MAX_ELEV", "RUN_CLIMBER_1000M", "RUN_TRAIL_50K", "RUN_MOUNTAIN_KING", "RUN_CLIMBER_3000M", "RUN_CLIMBER_10000M",
                "BIKE_BEST_SPD_20K", "BIKE_SPEED_30KMH", "BIKE_BEST_SPD_40K", "BIKE_SPEED_35KMH",
                "BIKE_PWR_5S", "BIKE_PWR_1M", "BIKE_PWR_5M", "BIKE_WATT_ENGINE_200", "BIKE_PWR_20M_FTP", "BIKE_PWR_60M", "BIKE_WATT_ROCKET_250",
                "SWIM_TOTAL_10K", "SWIM_TOTAL_25K", "SWIM_TOTAL_50K", "SWIM_TOTAL_100K",
                "HIIT_WARRIOR_5", "HIIT_WARRIOR_15",
                "GYM_10_HOURS", "GYM_TOTAL_10_TONS", "GYM_MAX_TONNAGE", "GYM_TOTAL_50_TONS",
                "TOTAL_HOURS_25", "TOTAL_HOURS_50", "TOTAL_HOURS_100", "TOTAL_HOURS_250",
                "RUN_Z2_MASTER", "RUN_Z2_50_MIN", "RUN_LOW_HR_HERO", "RUN_Z2_90_MIN", "RUN_HEART_EFFICIENCY",
                "RUN_TOTAL_100K", "RUN_TOTAL_500K", "RUN_TOTAL_1000K", "RUN_TOTAL_2000K",
                "GYM_OHP_1RM", "GYM_ROW_1RM", "GYM_BENCH_1RM", "GYM_SQUAT_1RM", "GYM_DEADLIFT_1RM",
                "WEEKEND_WARRIOR_5", "ALL_YEAR_MONTHS_3", "ALL_YEAR_MONTHS_6",
                "BIKE_TOTAL_500K", "BIKE_TOTAL_2000K", "BIKE_TOTAL_5000K",
                "MULTI_TRI_SESSIONS_3", "TRI_BRICK", "CROSS_SAME_DAY_5", "TRI_BRICK_5", "TRI_BRICK_15",
                "TRI_SPRINT", "TRI_OLYMPIC", "TRI_HALF_703", "TRI_IRONMAN_1406",
                "RUN_MAX_TIME", "RUN_50_HOURS",
                "WEEK_WARRIOR", "WEEK_WARRIOR_4", "WEEK_WARRIOR_12",
                "RUN_MAX_DIST", "RUN_SUNDAY_CLUB", "RUN_DOUBLE_DIGITS_5", "RUN_FIVE_LONGS", "RUN_BACK_TO_BACK_LONGS", "RUN_RACE_GRADUATE", "RUN_TEN_HALF_MARATHONS", "RUN_MARATHON_PAIR",
                "BIKE_MAX_TIME", "BIKE_CADENCE_90", "BIKE_MAX_DIST", "BIKE_250K_MONTH", "BIKE_50_HOURS", "BIKE_600K_MONTH",
                "SWIM_OPEN_WATER", "SWIM_OPEN_WATER_10",
                "SWIM_MAX_METERS", "SWIM_20_HOURS", "SWIM_10K_MONTH",
                "TRIPLE_THREAT", "ALL_ROUNDER_4",
                "RUN_SPEEDSTER_10", "RUN_TEMPO_MASTER", "RUN_Z5_HUNTER", "RUN_Z4_ENGINE", "RUN_TEMPO_20", "RUN_SPEEDSTER_25",
                "CONSISTENCY_WEEK_KM", "CONSISTENCY_WEEK_HOURS", "HIGH_ENERGY_25", "CONSISTENCY_MONTH_KM", "WEEK_10H", "MONTH_30H",
                "PRECISION_90_FIVE",
                "SWIM_SUB2_PACE", "SWIM_BEST_PACE", "SWIM_SUB145_PACE",
                "RUN_50K_WEEK", "RUN_80K_WEEK", "RUN_100K_MONTH", "RUN_200K_MONTH", "RUN_300K_MONTH",
                "TOTAL_TSS_2000", "TOTAL_TSS_5000", "TOTAL_TSS_10000",
                "RUN_SUB50_10K", "RUN_SUB45_10K", "RUN_SUB40_10K",
                "BIKE_MAX_ELEV", "BIKE_ELEV_5000M",
                "FINISH_RACE_GOAL", "FINISH_RACE_GOAL_3",
                "RUN_HM_SUB2H", "RUN_HM_SUB145"
        );
        Map<String, Integer> sequenceRank = new HashMap<>();
        for (int i = 0; i < familySequence.size(); i++) {
            sequenceRank.put(familySequence.get(i), i);
        }
        Map<String, Integer> tierDifficultyRank = Map.of(
                "BRONZE", 1,
                "PRATA", 2,
                "OURO", 3,
                "LENDARIO", 4
        );
        badgeDtos.sort(
                Comparator.<Map<String, Object>>comparingInt(
                                b -> sequenceRank.getOrDefault(String.valueOf(b.get("badgeKey")), Integer.MAX_VALUE))
                        .thenComparingInt(b -> tierDifficultyRank.getOrDefault(String.valueOf(b.get("tier")), 99))
                        .thenComparingInt(b -> ((Number) b.getOrDefault("xp", 0)).intValue())
        );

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

    private double computeSessionTonnage(String strengthBlocksJson) {
        if (strengthBlocksJson == null || strengthBlocksJson.isBlank()) return 0.0;
        try {
            List<Map<String, Object>> blocks = objectMapper.readValue(
                    strengthBlocksJson,
                    new TypeReference<>() {}
            );
            double sum = 0.0;
            for (Map<String, Object> blk : blocks) {
                double sets = parseFirstNumber(blk.get("sets"), 1.0);
                double reps = parseFirstNumber(blk.get("reps"), 0.0);
                double loadKg = parseFirstNumber(blk.get("loadKg"), 0.0);
                if (loadKg > 0 && sets > 0 && reps > 0) {
                    sum += sets * reps * loadKg;
                }
            }
            return sum;
        } catch (Exception ignored) {
            return 0.0;
        }
    }

    private double parseFirstNumber(Object raw, double fallback) {
        if (raw == null) return fallback;
        String text = String.valueOf(raw).replace(",", ".");
        Matcher m = Pattern.compile("(\\d+(?:\\.\\d+)?)").matcher(text);
        if (m.find()) {
            try {
                return Double.parseDouble(m.group(1));
            } catch (NumberFormatException ignored) {
                return fallback;
            }
        }
        return fallback;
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
