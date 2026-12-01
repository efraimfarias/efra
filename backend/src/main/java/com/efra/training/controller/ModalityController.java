package com.efra.training.controller;

import com.efra.training.model.SportModality;
import com.efra.training.repository.SportModalityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/modalities")
@RequiredArgsConstructor
public class ModalityController {

    private final SportModalityRepository modalityRepository;

    @GetMapping
    public ResponseEntity<List<SportModality>> getAllModalities() {
        return ResponseEntity.ok(modalityRepository.findAllByOrderByDisplayOrderAsc());
    }
}
