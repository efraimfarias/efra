package com.efra.training.repository;

import com.efra.training.model.WeeklyDiagnosis;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface WeeklyDiagnosisRepository extends JpaRepository<WeeklyDiagnosis, Long> {
    Optional<WeeklyDiagnosis> findByAthleteIdAndWeekNumberAndYear(Long athleteId, Integer weekNumber, Integer year);
    Optional<WeeklyDiagnosis> findFirstByAthleteIdOrderByYearDescWeekNumberDesc(Long athleteId);
}
