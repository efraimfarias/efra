package com.efra.training.repository;

import com.efra.training.model.TargetGoal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface TargetGoalRepository extends JpaRepository<TargetGoal, Long> {
    List<TargetGoal> findByAthleteId(Long athleteId);
    List<TargetGoal> findByAthleteIdOrderByTargetDateDesc(Long athleteId);
}
