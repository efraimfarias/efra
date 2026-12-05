package com.efra.training.repository;

import com.efra.training.model.Athlete;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface AthleteRepository extends JpaRepository<Athlete, Long> {
    Optional<Athlete> findByEmail(String email);
    Optional<Athlete> findByEmailIgnoreCase(String email);
}
