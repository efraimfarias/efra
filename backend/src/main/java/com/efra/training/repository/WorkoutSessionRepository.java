package com.efra.training.repository;

import com.efra.training.model.WorkoutSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface WorkoutSessionRepository extends JpaRepository<WorkoutSession, Long> {
    List<WorkoutSession> findByAthleteId(Long athleteId);
    List<WorkoutSession> findByAthleteIdAndDateBetween(Long athleteId, LocalDate start, LocalDate end);
    List<WorkoutSession> findByAthleteIdAndDate(Long athleteId, LocalDate date);
    Optional<WorkoutSession> findFirstByAthleteIdAndSyncSource(Long athleteId, String syncSource);
    List<WorkoutSession> findByAthleteIdAndWeekNumber(Long athleteId, Integer weekNumber);
    List<WorkoutSession> findByAthleteIdAndModality(Long athleteId, String modality);
    List<WorkoutSession> findByTargetGoalId(Long targetGoalId);
}
