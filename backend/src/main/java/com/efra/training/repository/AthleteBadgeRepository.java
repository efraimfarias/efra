package com.efra.training.repository;

import com.efra.training.model.AthleteBadge;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AthleteBadgeRepository extends JpaRepository<AthleteBadge, Long> {
    List<AthleteBadge> findByAthleteId(Long athleteId);
    Optional<AthleteBadge> findByAthleteIdAndBadgeKey(Long athleteId, String badgeKey);
}
