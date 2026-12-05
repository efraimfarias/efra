package com.efra.training.service;

import com.efra.training.model.*;
import com.efra.training.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class CurrentAthleteService {

    private final AthleteRepository athleteRepository;
    private final AthleteBiometricsRepository biometricsRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final UserRepository userRepository;

    /**
     * Garante que todo User autenticado/cadastrado possua um Athlete exclusivo e isolado
     * com biometria e prontuário iniciais neutros (sem herdar treinos ou dados de terceiros).
     */
    @Transactional
    public Athlete ensureAthleteForUser(User user) {
        if (user == null || user.getEmail() == null || user.getEmail().isBlank()) {
            throw new IllegalArgumentException("Usuário inválido para provisionamento de atleta.");
        }
        String normalizedEmail = user.getEmail().trim().toLowerCase();
        Optional<Athlete> existing = athleteRepository.findByEmailIgnoreCase(normalizedEmail);
        if (existing.isPresent()) {
            return ensureAuxiliaryRecords(existing.get());
        }

        String displayName = (user.getName() != null && !user.getName().isBlank())
                ? user.getName().trim()
                : normalizedEmail.split("@")[0];

        Athlete created = Athlete.builder()
                .name(displayName)
                .email(normalizedEmail)
                .role("ATLETA")
                .build();
        created = athleteRepository.save(created);
        return ensureAuxiliaryRecords(created);
    }

    private Athlete ensureAuxiliaryRecords(Athlete athlete) {
        if (biometricsRepository.findByAthleteId(athlete.getId()).isEmpty()) {
            AthleteBiometrics bio = AthleteBiometrics.builder()
                    .athlete(athlete)
                    .restingHeartRate(60)
                    .maxHeartRate(185)
                    .ftpCycling(200)
                    .cssSwimPace("2:00 / 100m")
                    .z1MaxBpm(128)
                    .z2MinBpm(129)
                    .z2MaxBpm(144)
                    .z3MinBpm(145)
                    .z3MaxBpm(158)
                    .z4MinBpm(159)
                    .z4MaxBpm(171)
                    .z5MinBpm(172)
                    .z5MaxBpm(185)
                    .build();
            biometricsRepository.save(bio);
        }
        if (medicalRecordRepository.findByAthleteId(athlete.getId()).isEmpty()) {
            MedicalRecord med = MedicalRecord.builder()
                    .athlete(athlete)
                    .build();
            medicalRecordRepository.save(med);
        }
        return athlete;
    }

    @Transactional
    public Athlete requireAuthenticatedAthlete() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão não autenticada. Faça login.");
        }
        String email = auth.getName();
        if (email == null || email.isBlank() || "anonymousUser".equalsIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida. Faça login.");
        }

        Optional<Athlete> byEmail = athleteRepository.findByEmailIgnoreCase(email.trim());
        if (byEmail.isPresent()) {
            return ensureAuxiliaryRecords(byEmail.get());
        }

        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuário da sessão não encontrado."));
        return ensureAthleteForUser(user);
    }

    @Transactional
    public Long resolveAndVerifyAthleteId(Long requestedAthleteId) {
        Athlete authenticated = requireAuthenticatedAthlete();
        if (requestedAthleteId != null && !requestedAthleteId.equals(authenticated.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Acesso negado: você não pode visualizar ou alterar dados de outro atleta."
            );
        }
        return authenticated.getId();
    }

    @Transactional
    public void verifyOwnership(Long ownerAthleteId) {
        Athlete authenticated = requireAuthenticatedAthlete();
        if (ownerAthleteId == null || !authenticated.getId().equals(ownerAthleteId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Acesso negado: este registro pertence a outro usuário."
            );
        }
    }
}
