package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;

@Entity
@Table(name = "medical_records")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MedicalRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne
    @JoinColumn(name = "athlete_id", nullable = false)
    @JsonIgnore
    private Athlete athlete;

    // Condição 1
    private String primaryConditionTitle;
    private String primaryConditionStatus; // "ATENÇÃO MÉDICA"
    @Column(length = 1000)
    private String primaryConditionDetails;
    @Column(length = 1000)
    private String primaryContingencyProtocol;

    // Condição 2
    private String secondaryConditionTitle;
    private String secondaryConditionStatus; // "RECUPERADO / COMPENSADO"
    @Column(length = 1000)
    private String secondaryConditionDetails;
    private String recommendedShoeDrop; // "8mm a 10mm"

    // Medicamentos e Certificado TUE
    @Column(length = 1000)
    private String regularMedications;
    private String tueCertificateNumber; // "ABCD-TUE-2024-0391"
    private Boolean tueValid;
    private LocalDate tueExpiryDate;
    private String tueAuthority; // "ABCD / WADA"
}
