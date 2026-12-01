package com.efra.training.controller;

import com.efra.training.model.*;
import com.efra.training.service.AthleteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/athletes")
@RequiredArgsConstructor
public class AthleteController {

    private final AthleteService athleteService;

    @GetMapping("/{id}")
    public ResponseEntity<Athlete> getAthlete(@PathVariable Long id) {
        return ResponseEntity.ok(athleteService.getAthlete(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Athlete> updateAthlete(@PathVariable Long id, @RequestBody Athlete athlete) {
        return ResponseEntity.ok(athleteService.updateAthlete(id, athlete));
    }

    @GetMapping("/{id}/biometrics")
    public ResponseEntity<AthleteBiometrics> getBiometrics(@PathVariable Long id) {
        return ResponseEntity.ok(athleteService.getBiometrics(id));
    }

    @PutMapping("/{id}/biometrics")
    public ResponseEntity<AthleteBiometrics> updateBiometrics(@PathVariable Long id, @RequestBody AthleteBiometrics biometrics) {
        return ResponseEntity.ok(athleteService.updateBiometrics(id, biometrics));
    }

    @GetMapping("/{id}/medical-record")
    public ResponseEntity<MedicalRecord> getMedicalRecord(@PathVariable Long id) {
        return ResponseEntity.ok(athleteService.getMedicalRecord(id));
    }

    @GetMapping("/{id}/availability")
    public ResponseEntity<List<WeeklyAvailability>> getAvailability(@PathVariable Long id) {
        return ResponseEntity.ok(athleteService.getAvailability(id));
    }

    @GetMapping("/{id}/goals")
    public ResponseEntity<List<TargetGoal>> getGoals(@PathVariable Long id) {
        return ResponseEntity.ok(athleteService.getGoals(id));
    }

    @GetMapping("/{id}/anamnesis")
    public ResponseEntity<AthleteAnamnesis> getAnamnesis(@PathVariable Long id) {
        return ResponseEntity.ok(athleteService.getAnamnesis(id));
    }

    @PutMapping("/{id}/anamnesis")
    public ResponseEntity<AthleteAnamnesis> saveAnamnesis(
            @PathVariable Long id,
            @RequestBody AthleteAnamnesis anamnesis) {
        return ResponseEntity.ok(athleteService.saveAnamnesis(id, anamnesis));
    }
}
