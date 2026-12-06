package com.efra.training.controller;

import com.efra.training.model.*;
import com.efra.training.service.AthleteService;
import com.efra.training.service.CurrentAthleteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/athletes")
@RequiredArgsConstructor
public class AthleteController {

    private final AthleteService athleteService;
    private final CurrentAthleteService currentAthleteService;

    @GetMapping("/me")
    public ResponseEntity<Athlete> getMyAthlete() {
        return ResponseEntity.ok(athleteService.getAthlete(currentAthleteService.requireAuthenticatedAthlete().getId()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Athlete> getAthlete(@PathVariable Long id) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.getAthlete(verifiedId));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Athlete> updateAthlete(@PathVariable Long id, @RequestBody Athlete athlete) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.updateAthlete(verifiedId, athlete));
    }

    @GetMapping("/{id}/biometrics")
    public ResponseEntity<AthleteBiometrics> getBiometrics(@PathVariable Long id) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.getBiometrics(verifiedId));
    }

    @PutMapping("/{id}/biometrics")
    public ResponseEntity<AthleteBiometrics> updateBiometrics(@PathVariable Long id, @RequestBody AthleteBiometrics biometrics) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.updateBiometrics(verifiedId, biometrics));
    }

    @GetMapping("/{id}/medical-record")
    public ResponseEntity<MedicalRecord> getMedicalRecord(@PathVariable Long id) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.getMedicalRecord(verifiedId));
    }

    @GetMapping("/{id}/availability")
    public ResponseEntity<List<WeeklyAvailability>> getAvailability(@PathVariable Long id) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.getAvailability(verifiedId));
    }

    @GetMapping("/{id}/goals")
    public ResponseEntity<List<TargetGoal>> getGoals(@PathVariable Long id) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.getGoals(verifiedId));
    }

    @GetMapping("/{id}/anamnesis")
    public ResponseEntity<AthleteAnamnesis> getAnamnesis(@PathVariable Long id) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.getAnamnesis(verifiedId));
    }

    @PutMapping("/{id}/anamnesis")
    public ResponseEntity<AthleteAnamnesis> saveAnamnesis(
            @PathVariable Long id,
            @RequestBody AthleteAnamnesis anamnesis) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.saveAnamnesis(verifiedId, anamnesis));
    }

    @PutMapping("/{id}/routine")
    public ResponseEntity<AthleteAnamnesis> saveRoutine(
            @PathVariable Long id,
            @RequestBody AthleteAnamnesis routine) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(id);
        return ResponseEntity.ok(athleteService.saveRoutine(verifiedId, routine));
    }
}
