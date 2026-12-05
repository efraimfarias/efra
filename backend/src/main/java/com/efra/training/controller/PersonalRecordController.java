package com.efra.training.controller;

import com.efra.training.model.PersonalRecord;
import com.efra.training.service.CurrentAthleteService;
import com.efra.training.service.PersonalRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/records")
@RequiredArgsConstructor
public class PersonalRecordController {

    private final PersonalRecordService recordService;
    private final CurrentAthleteService currentAthleteService;

    @GetMapping
    public ResponseEntity<List<PersonalRecord>> getRecords(@RequestParam(required = false) Long athleteId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(recordService.ensureAndGetRecords(verifiedId));
    }

    @PostMapping
    public ResponseEntity<?> saveManualRecord(
            @RequestParam(required = false) Long athleteId,
            @RequestBody Map<String, Object> body) {
        try {
            Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
            return ResponseEntity.ok(recordService.saveManualRecord(verifiedId, body));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/recalculate")
    public ResponseEntity<List<PersonalRecord>> recalculateRecords(
            @RequestParam(required = false) Long athleteId) {
        Long verifiedId = currentAthleteService.resolveAndVerifyAthleteId(athleteId);
        return ResponseEntity.ok(recordService.recalculateAllFromHistory(verifiedId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> clearRecord(@PathVariable Long id) {
        currentAthleteService.verifyOwnership(recordService.getRecordOwnerId(id));
        recordService.clearRecord(id);
        return ResponseEntity.noContent().build();
    }
}
