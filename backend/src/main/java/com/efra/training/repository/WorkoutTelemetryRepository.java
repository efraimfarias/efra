package com.efra.training.repository;

import com.efra.training.model.WorkoutTelemetry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface WorkoutTelemetryRepository extends JpaRepository<WorkoutTelemetry, Long> {
    Optional<WorkoutTelemetry> findByWorkoutId(Long workoutId);
}
