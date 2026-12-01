package com.efra.training.repository;

import com.efra.training.model.AthleteBiometrics;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface AthleteBiometricsRepository extends JpaRepository<AthleteBiometrics, Long> {
    Optional<AthleteBiometrics> findByAthleteId(Long athleteId);
}
