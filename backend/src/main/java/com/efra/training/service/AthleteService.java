package com.efra.training.service;

import com.efra.training.model.*;
import com.efra.training.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AthleteService {

    private final AthleteRepository athleteRepository;
    private final AthleteBiometricsRepository biometricsRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final WeeklyAvailabilityRepository availabilityRepository;
    private final TargetGoalRepository goalRepository;
    private final AthleteAnamnesisRepository anamnesisRepository;

    @Transactional(readOnly = true)
    public Athlete getAthlete(Long id) {
        return athleteRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Atleta não encontrado com ID: " + id));
    }

    @Transactional(readOnly = true)
    public AthleteBiometrics getBiometrics(Long athleteId) {
        return biometricsRepository.findByAthleteId(athleteId)
                .orElseThrow(() -> new RuntimeException("Biometria não encontrada para o atleta ID: " + athleteId));
    }

    @Transactional(readOnly = true)
    public MedicalRecord getMedicalRecord(Long athleteId) {
        return medicalRecordRepository.findByAthleteId(athleteId)
                .orElseThrow(() -> new RuntimeException("Prontuário não encontrado para o atleta ID: " + athleteId));
    }

    @Transactional(readOnly = true)
    public List<WeeklyAvailability> getAvailability(Long athleteId) {
        return availabilityRepository.findByAthleteId(athleteId);
    }

    @Transactional(readOnly = true)
    public List<TargetGoal> getGoals(Long athleteId) {
        return goalRepository.findByAthleteId(athleteId);
    }

    @Transactional
    public Athlete updateAthlete(Long id, Athlete updated) {
        Athlete existing = getAthlete(id);
        if (updated.getName() != null && !updated.getName().isBlank()) {
            existing.setName(updated.getName().trim());
        }
        if (updated.getEmail() != null && !updated.getEmail().isBlank()) {
            existing.setEmail(updated.getEmail().trim());
        }
        existing.setRole(updated.getRole());
        existing.setHeight(updated.getHeight());
        existing.setWeight(updated.getWeight());
        existing.setTargetWeightKg(updated.getTargetWeightKg());
        existing.setBirthDate(updated.getBirthDate());

        if (updated.getBirthDate() != null) {
            existing.setAge(Period.between(updated.getBirthDate(), LocalDate.now()).getYears());
        } else {
            existing.setAge(updated.getAge());
        }

        existing.setGender(updated.getGender());
        existing.setPhone(updated.getPhone());
        existing.setCategory(updated.getCategory());
        existing.setLicenseNumber(updated.getLicenseNumber());
        existing.setQualificationTag(updated.getQualificationTag());
        existing.setClub(updated.getClub());
        existing.setCoachName(updated.getCoachName());
        existing.setCity(updated.getCity());
        existing.setState(updated.getState());
        existing.setCountry(updated.getCountry());
        existing.setDominantSide(updated.getDominantSide());
        existing.setUniformSize(updated.getUniformSize());
        existing.setStravaUrl(updated.getStravaUrl());
        existing.setBio(updated.getBio());
        existing.setAvatarUrl(updated.getAvatarUrl());

        return athleteRepository.save(existing);
    }

    @Transactional
    public AthleteBiometrics updateBiometrics(Long athleteId, AthleteBiometrics updated) {
        AthleteBiometrics existing = getBiometrics(athleteId);
        existing.setVo2Max(updated.getVo2Max());
        existing.setVo2MaxClassification(updated.getVo2MaxClassification());
        existing.setRestingHeartRate(updated.getRestingHeartRate());
        existing.setMaxHeartRate(updated.getMaxHeartRate());
        existing.setHrClinicalNotes(updated.getHrClinicalNotes());
        existing.setFtpCycling(updated.getFtpCycling());
        existing.setFtpWattsPerKg(updated.getFtpWattsPerKg());
        existing.setLactateThresholdPace(updated.getLactateThresholdPace());
        existing.setLactateThresholdWatts(updated.getLactateThresholdWatts());
        existing.setLactateThresholdHr(updated.getLactateThresholdHr());
        existing.setCssSwimPace(updated.getCssSwimPace());
        existing.setBodyFatPercentage(updated.getBodyFatPercentage());
        existing.setMuscleMassKg(updated.getMuscleMassKg());
        existing.setZ1MaxBpm(updated.getZ1MaxBpm());
        existing.setZ2MinBpm(updated.getZ2MinBpm());
        existing.setZ2MaxBpm(updated.getZ2MaxBpm());
        existing.setZ3MinBpm(updated.getZ3MinBpm());
        existing.setZ3MaxBpm(updated.getZ3MaxBpm());
        existing.setZ4MinBpm(updated.getZ4MinBpm());
        existing.setZ4MaxBpm(updated.getZ4MaxBpm());
        existing.setZ5MinBpm(updated.getZ5MinBpm());
        existing.setZ5MaxBpm(updated.getZ5MaxBpm());
        return biometricsRepository.save(existing);
    }

    @Transactional(readOnly = true)
    public AthleteAnamnesis getAnamnesis(Long athleteId) {
        return anamnesisRepository.findByAthleteId(athleteId)
                .orElseGet(() -> buildDefaultAnamnesis(athleteId));
    }

    @Transactional
    public AthleteAnamnesis saveRoutine(Long athleteId, AthleteAnamnesis payload) {
        AthleteAnamnesis target = anamnesisRepository.findByAthleteId(athleteId)
                .orElseGet(() -> buildDefaultAnamnesis(athleteId));

        target.setWeeklyScheduleJson(payload.getWeeklyScheduleJson());
        target.setRunTerrains(payload.getRunTerrains());
        target.setHasPoolAccess(payload.getHasPoolAccess());
        target.setHasGymAccess(payload.getHasGymAccess());
        target.setHasBikeOrTrainer(payload.getHasBikeOrTrainer());
        target.setGpsDeviceBrand(payload.getGpsDeviceBrand());
        target.setAvgSleepHours(payload.getAvgSleepHours());
        if (payload.getSleepQuality() != null) {
            target.setSleepQuality(payload.getSleepQuality());
        }
        target.setDailyStressLevel(payload.getDailyStressLevel());
        target.setUpdatedAt(LocalDateTime.now());

        return anamnesisRepository.save(target);
    }

    @Transactional
    public AthleteAnamnesis saveAnamnesis(Long athleteId, AthleteAnamnesis payload) {
        Athlete athlete = getAthlete(athleteId);
        AthleteAnamnesis target = anamnesisRepository.findByAthleteId(athleteId)
                .orElseGet(() -> AthleteAnamnesis.builder().athlete(athlete).build());

        target.setHasCardiacOrChronicCondition(payload.getHasCardiacOrChronicCondition());
        target.setCardiacConditionsList(payload.getCardiacConditionsList());
        target.setCardiacHistoryDetails(payload.getCardiacHistoryDetails());
        target.setHasExertionSymptoms(payload.getHasExertionSymptoms());
        target.setExertionSymptomsList(payload.getExertionSymptomsList());
        target.setExertionSymptomsDetails(payload.getExertionSymptomsDetails());
        target.setHasFamilyCardiacHistory(payload.getHasFamilyCardiacHistory());
        target.setFamilyHistoryDetails(payload.getFamilyHistoryDetails());
        target.setUsesContinuousMedication(payload.getUsesContinuousMedication());
        target.setUsesBetaBlockers(payload.getUsesBetaBlockers());
        target.setContinuousMedications(payload.getContinuousMedications());
        target.setHasMedicalClearance(payload.getHasMedicalClearance());
        target.setLastCheckupDate(payload.getLastCheckupDate());
        target.setTueCertificateNumber(payload.getTueCertificateNumber());

        target.setHadRecentInjury12m(payload.getHadRecentInjury12m());
        target.setRecentInjuriesJson(payload.getRecentInjuriesJson());
        target.setHasCurrentDiscomfort(payload.getHasCurrentDiscomfort());
        target.setCurrentPainScoreEva(payload.getCurrentPainScoreEva());
        target.setCurrentDiscomfortDetails(payload.getCurrentDiscomfortDetails());
        target.setHadPriorSurgery(payload.getHadPriorSurgery());
        target.setPriorSurgeriesDetails(payload.getPriorSurgeriesDetails());
        target.setBiomechanicalNotes(payload.getBiomechanicalNotes());

        target.setPrimaryModality(payload.getPrimaryModality());
        target.setPracticeDuration(payload.getPracticeDuration());
        target.setExperienceLevel(payload.getExperienceLevel());
        target.setWeeklyFrequencyDays(payload.getWeeklyFrequencyDays());
        target.setWeeklyVolumeKm(payload.getWeeklyVolumeKm());
        target.setWeeklyVolumeHours(payload.getWeeklyVolumeHours());
        target.setPr5k(payload.getPr5k());
        target.setPr10k(payload.getPr10k());
        target.setPr21k(payload.getPr21k());
        target.setPr42k(payload.getPr42k());
        target.setBaseFtpWatts(payload.getBaseFtpWatts());
        target.setBaseCssPace(payload.getBaseCssPace());
        target.setParallelActivities(payload.getParallelActivities());
        target.setParallelActivitiesDetails(payload.getParallelActivitiesDetails());

        if (payload.getAvgSleepHours() != null) target.setAvgSleepHours(payload.getAvgSleepHours());
        if (payload.getSleepQuality() != null) target.setSleepQuality(payload.getSleepQuality());
        if (payload.getDailyStressLevel() != null) target.setDailyStressLevel(payload.getDailyStressLevel());
        target.setAllergiesAndEnvironment(payload.getAllergiesAndEnvironment());
        target.setNutritionHydrationNotes(payload.getNutritionHydrationNotes());
        target.setMainGoalAndTimeline(payload.getMainGoalAndTimeline());
        target.setParqDeclarationAccepted(payload.getParqDeclarationAccepted());

        // Novos campos do Wizard 5 Blocos
        target.setAge(payload.getAge());
        target.setBiologicalSex(payload.getBiologicalSex());
        target.setWeightKg(payload.getWeightKg());
        target.setHeightMeters(payload.getHeightMeters());

        target.setPrimaryGoalType(payload.getPrimaryGoalType());
        target.setHasTargetEvent(payload.getHasTargetEvent());
        target.setTargetEventName(payload.getTargetEventName());
        target.setTargetEventModality(payload.getTargetEventModality());
        target.setTargetEventDistance(payload.getTargetEventDistance());
        target.setTargetEventDate(payload.getTargetEventDate());
        target.setTargetGoalTimeOrPace(payload.getTargetGoalTimeOrPace());

        target.setPracticedModalities(payload.getPracticedModalities());
        target.setKnownRestingHrBpm(payload.getKnownRestingHrBpm());
        target.setKnownMaxHrBpm(payload.getKnownMaxHrBpm());

        if (payload.getWeeklyScheduleJson() != null) target.setWeeklyScheduleJson(payload.getWeeklyScheduleJson());
        if (payload.getRunTerrains() != null) target.setRunTerrains(payload.getRunTerrains());
        if (payload.getHasPoolAccess() != null) target.setHasPoolAccess(payload.getHasPoolAccess());
        if (payload.getHasGymAccess() != null) target.setHasGymAccess(payload.getHasGymAccess());
        if (payload.getHasBikeOrTrainer() != null) target.setHasBikeOrTrainer(payload.getHasBikeOrTrainer());
        if (payload.getGpsDeviceBrand() != null) target.setGpsDeviceBrand(payload.getGpsDeviceBrand());

        target.setUpdatedAt(LocalDateTime.now());

        // Sincroniza dados básicos com Athlete e Biometrics sem apagar outros campos
        boolean athleteChanged = false;
        if (payload.getAge() != null) { athlete.setAge(payload.getAge()); athleteChanged = true; }
        if (payload.getBiologicalSex() != null && !payload.getBiologicalSex().isBlank()) {
            athlete.setGender(payload.getBiologicalSex());
            athleteChanged = true;
        }
        if (payload.getWeightKg() != null) { athlete.setWeight(payload.getWeightKg()); athleteChanged = true; }
        if (payload.getHeightMeters() != null) { athlete.setHeight(payload.getHeightMeters()); athleteChanged = true; }
        if (athleteChanged) {
            athleteRepository.save(athlete);
        }

        if (payload.getKnownRestingHrBpm() != null || payload.getKnownMaxHrBpm() != null
                || payload.getBaseFtpWatts() != null || (payload.getBaseCssPace() != null && !payload.getBaseCssPace().isBlank())) {
            AthleteBiometrics bio = getBiometrics(athleteId);
            if (payload.getKnownRestingHrBpm() != null) bio.setRestingHeartRate(payload.getKnownRestingHrBpm());
            if (payload.getKnownMaxHrBpm() != null) bio.setMaxHeartRate(payload.getKnownMaxHrBpm());
            if (payload.getBaseFtpWatts() != null) bio.setFtpCycling(payload.getBaseFtpWatts());
            if (payload.getBaseCssPace() != null && !payload.getBaseCssPace().isBlank()) bio.setCssSwimPace(payload.getBaseCssPace());
            biometricsRepository.save(bio);
        }

        return anamnesisRepository.save(target);
    }

    private AthleteAnamnesis buildDefaultAnamnesis(Long athleteId) {
        Athlete athlete = getAthlete(athleteId);
        MedicalRecord med = medicalRecordRepository.findByAthleteId(athleteId).orElse(null);
        AthleteBiometrics bio = biometricsRepository.findByAthleteId(athleteId).orElse(null);

        boolean hasMedCondition = med != null && med.getPrimaryConditionTitle() != null && !med.getPrimaryConditionTitle().isBlank();
        boolean hasMedications = med != null && med.getRegularMedications() != null && !med.getRegularMedications().isBlank();

        return AthleteAnamnesis.builder()
                .athlete(athlete)
                .hasCardiacOrChronicCondition(hasMedCondition)
                .cardiacConditionsList(hasMedCondition ? med.getPrimaryConditionTitle() : "")
                .cardiacHistoryDetails(med != null && med.getPrimaryConditionDetails() != null ? med.getPrimaryConditionDetails() : "")
                .hasExertionSymptoms(false)
                .exertionSymptomsList("")
                .exertionSymptomsDetails("")
                .hasFamilyCardiacHistory(false)
                .familyHistoryDetails("")
                .usesContinuousMedication(hasMedications)
                .usesBetaBlockers(false)
                .continuousMedications(hasMedications ? med.getRegularMedications() : "")
                .hasMedicalClearance(true)
                .tueCertificateNumber(med != null && med.getTueCertificateNumber() != null ? med.getTueCertificateNumber() : "")
                .hadRecentInjury12m(false)
                .recentInjuriesJson("[]")
                .hasCurrentDiscomfort(false)
                .currentPainScoreEva(0)
                .currentDiscomfortDetails("")
                .hadPriorSurgery(false)
                .priorSurgeriesDetails("")
                .biomechanicalNotes(med != null && med.getRecommendedShoeDrop() != null ? "Drop recomendado: " + med.getRecommendedShoeDrop() : "")
                .primaryModality("Run")
                .practiceDuration("")
                .experienceLevel("Intermediário")
                .weeklyFrequencyDays(3)
                .weeklyVolumeKm(null)
                .weeklyVolumeHours(null)
                .pr5k("")
                .pr10k("")
                .pr21k("")
                .pr42k("")
                .baseFtpWatts(bio != null && bio.getFtpCycling() != null ? bio.getFtpCycling() : 200)
                .baseCssPace(bio != null && bio.getCssSwimPace() != null ? bio.getCssSwimPace() : "2:00 / 100m")
                .parallelActivities("")
                .parallelActivitiesDetails("")
                .avgSleepHours(7.5)
                .sleepQuality("Boa")
                .dailyStressLevel("Moderado")
                .allergiesAndEnvironment("")
                .nutritionHydrationNotes("")
                .mainGoalAndTimeline("")
                .parqDeclarationAccepted(false)
                .build();
    }
}
