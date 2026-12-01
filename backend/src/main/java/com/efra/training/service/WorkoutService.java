package com.efra.training.service;

import com.efra.training.model.Athlete;
import com.efra.training.model.WorkoutSession;
import com.efra.training.repository.AthleteRepository;
import com.efra.training.repository.WorkoutSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class WorkoutService {

    private final WorkoutSessionRepository workoutRepository;
    private final AthleteRepository athleteRepository;
    private final PersonalRecordService personalRecordService;
    private final BadgeService badgeService;

    @Transactional(readOnly = true)
    public List<WorkoutSession> getWorkouts(Long athleteId) {
        return workoutRepository.findByAthleteId(athleteId);
    }

    @Transactional(readOnly = true)
    public List<WorkoutSession> getWorkoutsByDateRange(Long athleteId, LocalDate start, LocalDate end) {
        return workoutRepository.findByAthleteIdAndDateBetween(athleteId, start, end);
    }

    @Transactional(readOnly = true)
    public WorkoutSession getWorkoutById(Long id) {
        return workoutRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Treino não encontrado com ID: " + id));
    }

    @Transactional
    public WorkoutSession createWorkout(Long athleteId, WorkoutSession session) {
        Athlete athlete = null;
        if (athleteId != null) {
            athlete = athleteRepository.findById(athleteId).orElse(null);
        }
        if (athlete == null) {
            athlete = athleteRepository.findAll().stream().findFirst().orElseGet(() -> {
                Athlete defaultAthlete = Athlete.builder()
                        .name("Efraim Farias")
                        .email("efraim.farias@email.com")
                        .role("ATLETA PRO")
                        .build();
                return athleteRepository.save(defaultAthlete);
            });
        }
        session.setAthlete(athlete);

        if (session.getDate() == null) {
            session.setDate(LocalDate.now());
        }

        if (session.getDayOfWeek() == null && session.getDate() != null) {
            String[] ptDays = {"SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"};
            session.setDayOfWeek(ptDays[session.getDate().getDayOfWeek().getValue() - 1]);
        }

        if (session.getStatus() == null || session.getStatus().isBlank()) {
            session.setStatus("PLANNED");
        }

        if (session.getBorderIndicatorColor() == null && session.getModality() != null) {
            session.setBorderIndicatorColor(resolveBorderIndicatorColor(session.getModality()));
        }

        WorkoutSession saved = workoutRepository.save(session);
        personalRecordService.evaluateAndDetectForWorkout(saved);
        WorkoutSession result = workoutRepository.save(saved);
        if (result.getAthlete() != null) {
            badgeService.evaluateAndGetBadges(result.getAthlete().getId());
        }
        return result;
    }

    private String resolveBorderIndicatorColor(String modality) {
        if (modality == null) return "LIME";
        return switch (modality.toUpperCase()) {
            case "CORRIDA", "RUN", "TREADMILLRUN", "TRAILRUN", "WALK", "HIKE" -> "CORAL";
            case "CICLISMO", "RIDE", "VIRTUALRIDE", "MOUNTAINBIKERIDE", "GRAVELRIDE", "EBIKERIDE" -> "LIME";
            case "NATACAO", "POOLSWIM", "OPENWATERSWIM" -> "CYAN";
            case "MUSCULACAO", "WEIGHTTRAINING", "CARDIO", "HIIT", "YOGA", "PILATES", "CROSSFIT", "MOBILIDADE" -> "AMBER";
            case "TRIATHLON", "MULTISPORT", "TRANSICAO" -> "LIME";
            default -> "LIME";
        };
    }

    @Transactional
    public WorkoutSession updateWorkout(Long id, WorkoutSession updated) {
        WorkoutSession existing = getWorkoutById(id);
        existing.setTitle(updated.getTitle());
        if (updated.getDate() != null) {
            existing.setDate(updated.getDate());
            String[] ptDays = {"SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"};
            existing.setDayOfWeek(ptDays[updated.getDate().getDayOfWeek().getValue() - 1]);
        }
        if (updated.getDayOfWeek() != null && !updated.getDayOfWeek().isBlank()) {
            existing.setDayOfWeek(updated.getDayOfWeek());
        }
        if (updated.getModality() != null && !updated.getModality().isBlank()) {
            existing.setModality(updated.getModality());
        }
        if (updated.getSessionType() != null) {
            existing.setSessionType(updated.getSessionType());
        }
        if (updated.getStatus() != null && !updated.getStatus().isBlank()) {
            existing.setStatus(updated.getStatus());
        }
        if (updated.getBorderIndicatorColor() != null && !updated.getBorderIndicatorColor().isBlank()) {
            existing.setBorderIndicatorColor(updated.getBorderIndicatorColor());
        } else if (existing.getModality() != null) {
            existing.setBorderIndicatorColor(resolveBorderIndicatorColor(existing.getModality()));
        }
        
        // Planejado
        existing.setPlannedDistanceKm(updated.getPlannedDistanceKm());
        existing.setPlannedDurationMinutes(updated.getPlannedDurationMinutes());
        existing.setPlannedPace(updated.getPlannedPace());
        existing.setPlannedHeartRateZone(updated.getPlannedHeartRateZone());
        existing.setPlannedHeartRateBpm(updated.getPlannedHeartRateBpm());
        existing.setPlannedCadence(updated.getPlannedCadence());
        existing.setPlannedTss(updated.getPlannedTss());
        existing.setPlannedBorgScale(updated.getPlannedBorgScale());
        existing.setPlannedBorgLabel(updated.getPlannedBorgLabel());

        // Executado
        existing.setActualDistanceKm(updated.getActualDistanceKm());
        existing.setActualDurationMinutes(updated.getActualDurationMinutes());
        existing.setActualDurationSeconds(updated.getActualDurationSeconds());
        existing.setActualPace(updated.getActualPace());
        existing.setActualBestKmPace(updated.getActualBestKmPace());
        existing.setActualHeartRateAvg(updated.getActualHeartRateAvg());
        existing.setActualHeartRateMax(updated.getActualHeartRateMax());
        existing.setActualCadence(updated.getActualCadence());
        existing.setActualTss(updated.getActualTss());
        existing.setActualRpe(updated.getActualRpe());
        existing.setActualRpeLabel(updated.getActualRpeLabel());

        // Estrutura
        existing.setStage1Title(updated.getStage1Title());
        existing.setStage1Desc(updated.getStage1Desc());
        existing.setStage2Title(updated.getStage2Title());
        existing.setStage2Desc(updated.getStage2Desc());
        existing.setStage3Title(updated.getStage3Title());
        existing.setStage3Desc(updated.getStage3Desc());

        // Subjetivo
        existing.setAthleteFeedbackNotes(updated.getAthleteFeedbackNotes());
        existing.setAthleteFeedbackTime(updated.getAthleteFeedbackTime());
        existing.setFeedbackRating(updated.getFeedbackRating());
        existing.setPreventionFlag(updated.getPreventionFlag());
        existing.setSyncSource(updated.getSyncSource());
        existing.setDeviceName(updated.getDeviceName());

        // Zonas Cardíacas
        existing.setZ5SecondsPlanned(updated.getZ5SecondsPlanned());
        existing.setZ5SecondsActual(updated.getZ5SecondsActual());
        existing.setZ4SecondsPlanned(updated.getZ4SecondsPlanned());
        existing.setZ4SecondsActual(updated.getZ4SecondsActual());
        existing.setZ3SecondsPlanned(updated.getZ3SecondsPlanned());
        existing.setZ3SecondsActual(updated.getZ3SecondsActual());
        existing.setZ2SecondsPlanned(updated.getZ2SecondsPlanned());
        existing.setZ2SecondsActual(updated.getZ2SecondsActual());
        existing.setZ1SecondsPlanned(updated.getZ1SecondsPlanned());
        existing.setZ1SecondsActual(updated.getZ1SecondsActual());

        // IA
        existing.setSystemDiagnosis(updated.getSystemDiagnosis());
        existing.setAutoAdjustSuggested(updated.getAutoAdjustSuggested());
        existing.setAutoAdjustApplied(updated.getAutoAdjustApplied());

        // Campos Dinâmicos por Grupo de Modalidade
        existing.setPlannedElevationGainM(updated.getPlannedElevationGainM());
        existing.setActualElevationGainM(updated.getActualElevationGainM());
        existing.setPlannedAvgSpeedKmh(updated.getPlannedAvgSpeedKmh());
        existing.setActualAvgSpeedKmh(updated.getActualAvgSpeedKmh());
        existing.setPlannedPowerWatts(updated.getPlannedPowerWatts());
        existing.setActualPowerWatts(updated.getActualPowerWatts());
        existing.setPlannedFtpPercent(updated.getPlannedFtpPercent());
        existing.setPoolLengthMeters(updated.getPoolLengthMeters());
        existing.setSwimStroke(updated.getSwimStroke());
        existing.setStrengthBlocksJson(updated.getStrengthBlocksJson());
        existing.setMultisportSegmentsJson(updated.getMultisportSegmentsJson());

        WorkoutSession saved = workoutRepository.save(existing);
        personalRecordService.evaluateAndDetectForWorkout(saved);
        WorkoutSession result = workoutRepository.save(saved);
        if (result.getAthlete() != null) {
            badgeService.evaluateAndGetBadges(result.getAthlete().getId());
        }
        return result;
    }

    @Transactional
    public WorkoutSession moveWorkoutDate(Long id, LocalDate newDate) {
        if (newDate == null) {
            throw new IllegalArgumentException("A nova data é obrigatória.");
        }
        WorkoutSession existing = getWorkoutById(id);
        existing.setDate(newDate);
        String[] ptDays = {"SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"};
        existing.setDayOfWeek(ptDays[newDate.getDayOfWeek().getValue() - 1]);
        WorkoutSession saved = workoutRepository.save(existing);
        personalRecordService.evaluateAndDetectForWorkout(saved);
        WorkoutSession result = workoutRepository.save(saved);
        if (result.getAthlete() != null) {
            badgeService.evaluateAndGetBadges(result.getAthlete().getId());
        }
        return result;
    }

    @Transactional
    public WorkoutSession completeAsPlanned(Long id) {
        WorkoutSession existing = getWorkoutById(id);
        existing.setStatus("COMPLETED");
        existing.setActualDistanceKm(existing.getPlannedDistanceKm());
        existing.setActualDurationMinutes(existing.getPlannedDurationMinutes());
        existing.setActualPace(existing.getPlannedPace());
        existing.setActualHeartRateAvg(existing.getPlannedHeartRateBpm());
        existing.setActualCadence(existing.getPlannedCadence());
        existing.setActualTss(existing.getPlannedTss());
        existing.setActualRpe(existing.getPlannedBorgScale());
        existing.setActualElevationGainM(existing.getPlannedElevationGainM());
        existing.setActualAvgSpeedKmh(existing.getPlannedAvgSpeedKmh());
        existing.setActualPowerWatts(existing.getPlannedPowerWatts());
        if (existing.getSyncSource() == null || existing.getSyncSource().isBlank()) {
            existing.setSyncSource("Confirmado pelo Atleta (100% Planejado)");
        }

        WorkoutSession saved = workoutRepository.save(existing);
        personalRecordService.evaluateAndDetectForWorkout(saved);
        WorkoutSession result = workoutRepository.save(saved);
        if (result.getAthlete() != null) {
            badgeService.evaluateAndGetBadges(result.getAthlete().getId());
        }
        return result;
    }

    @Transactional
    public WorkoutSession markAsMissed(Long id) {
        WorkoutSession existing = getWorkoutById(id);
        existing.setStatus("MISSED");
        existing.setActualDistanceKm(null);
        existing.setActualDurationMinutes(null);
        existing.setActualDurationSeconds(null);
        existing.setActualPace(null);
        existing.setActualHeartRateAvg(null);
        existing.setActualCadence(null);
        existing.setActualTss(null);
        existing.setActualRpe(null);
        existing.setActualElevationGainM(null);
        existing.setActualAvgSpeedKmh(null);
        existing.setActualPowerWatts(null);
        existing.setFeedbackRating(null);
        existing.setBrokenRecordsJson(null);

        WorkoutSession saved = workoutRepository.save(existing);
        personalRecordService.evaluateAndDetectForWorkout(saved);
        WorkoutSession result = workoutRepository.save(saved);
        if (result.getAthlete() != null) {
            badgeService.evaluateAndGetBadges(result.getAthlete().getId());
        }
        return result;
    }

    @Transactional
    public WorkoutSession updateFeedbackRating(Long id, Integer rating) {
        if (rating == null || rating < 1 || rating > 5) {
            throw new IllegalArgumentException("O feedback deve ser de 1 a 5.");
        }
        WorkoutSession existing = getWorkoutById(id);
        existing.setFeedbackRating(rating);
        return workoutRepository.save(existing);
    }

    @Transactional
    public void deleteWorkout(Long id) {
        workoutRepository.deleteById(id);
    }

    @Transactional
    public WorkoutSession applySmartAdjustment(Long id) {
        WorkoutSession workout = getWorkoutById(id);
        workout.setAutoAdjustApplied(true);
        return workoutRepository.save(workout);
    }
}
