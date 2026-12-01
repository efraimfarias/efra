package com.efra.training.repository;

import com.efra.training.model.SportModality;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface SportModalityRepository extends JpaRepository<SportModality, Long> {
    boolean existsByCode(String code);
    Optional<SportModality> findByCode(String code);
    List<SportModality> findAllByOrderByDisplayOrderAsc();
}
