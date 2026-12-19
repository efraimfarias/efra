package com.efra.training.repository;

import com.efra.training.model.GarminConnection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface GarminConnectionRepository extends JpaRepository<GarminConnection, Long> {
    Optional<GarminConnection> findByAthleteId(Long athleteId);
}
