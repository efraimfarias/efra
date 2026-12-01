package com.efra.training.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;

@Entity
@Table(name = "athletes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Athlete {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String email;

    private String role; // "ATLETA PRO", "COACH", "ADMIN"
    private Integer age;
    private Double height; // metros, ex: 1.80
    private Double weight; // kg, ex: 68.0
    private Double targetWeightKg; // peso meta em kg
    private LocalDate birthDate;
    private String gender; // "Masculino", "Feminino", "Outro"
    private String phone; // WhatsApp / Telefone
    private String state; // UF, ex: "PR"
    private String country; // ex: "Brasil"
    private String dominantSide; // "Destro", "Canhoto", "Ambidestro"
    private String uniformSize; // "PP", "P", "M", "G", "GG"
    private String stravaUrl;
    @Column(length = 1000)
    private String bio;

    private String category; // "TRIATLETA ELITE - PRO"
    private String licenseNumber; // "AT-75899"
    private String qualificationTag; // "SUB 3 PRO QM"
    private String club; // "Cascavel Triatlo"
    private String coachName; // "Yuri Wolff (Clube Wolfpack)"
    private String city; // "Cascavel/PR"
    private String avatarUrl;

    // Contatos de Emergência
    private String emergencyContactName;
    private String emergencyContactPhone;
    private String doctorContactName;
    private String doctorContactPhone;
    private String medicalSupportPhone;
    private String bloodType; // "O+"
    private String donorStatus; // "Doador Não Restritivo"

    @OneToOne(mappedBy = "athlete", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private AthleteBiometrics biometrics;

    @OneToOne(mappedBy = "athlete", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private MedicalRecord medicalRecord;
}
