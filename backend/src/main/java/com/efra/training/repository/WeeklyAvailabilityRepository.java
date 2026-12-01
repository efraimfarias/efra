package com.efra.training.repository;

import com.efra.training.model.WeeklyAvailability;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface WeeklyAvailabilityRepository extends JpaRepository<WeeklyAvailability, Long> {
    List<WeeklyAvailability> findByAthleteId(Long athleteId);
}
