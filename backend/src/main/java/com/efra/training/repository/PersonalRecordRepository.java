package com.efra.training.repository;

import com.efra.training.model.PersonalRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PersonalRecordRepository extends JpaRepository<PersonalRecord, Long> {
    List<PersonalRecord> findByAthleteIdOrderByIdAsc(Long athleteId);
    Optional<PersonalRecord> findByAthleteIdAndRecordKey(Long athleteId, String recordKey);
}
