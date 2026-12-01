package com.efra.training.repository;

import com.efra.training.model.AthleteAnamnesis;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface AthleteAnamnesisRepository extends JpaRepository<AthleteAnamnesis, Long> {
    Optional<AthleteAnamnesis> findByAthleteId(Long athleteId);
}
