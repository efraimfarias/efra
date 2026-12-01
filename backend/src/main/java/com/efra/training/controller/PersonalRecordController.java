package com.efra.training.controller;

import com.efra.training.model.PersonalRecord;
import com.efra.training.service.PersonalRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/records")
@RequiredArgsConstructor
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"})
public class PersonalRecordController {

    private final PersonalRecordService recordService;

    @GetMapping
    public ResponseEntity<List<PersonalRecord>> getRecords(@RequestParam(defaultValue = "1") Long athleteId) {
        return ResponseEntity.ok(recordService.ensureAndGetRecords(athleteId));
    }

    @PostMapping
    public ResponseEntity<?> saveManualRecord(
            @RequestParam(defaultValue = "1") Long athleteId,
            @RequestBody Map<String, Object> body) {
        try {
            return ResponseEntity.ok(recordService.saveManualRecord(athleteId, body));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/recalculate")
    public ResponseEntity<List<PersonalRecord>> recalculateRecords(
            @RequestParam(defaultValue = "1") Long athleteId) {
        return ResponseEntity.ok(recordService.recalculateAllFromHistory(athleteId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> clearRecord(@PathVariable Long id) {
        recordService.clearRecord(id);
        return ResponseEntity.noContent().build();
    }
}
