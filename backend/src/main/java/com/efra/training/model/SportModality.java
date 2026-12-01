package com.efra.training.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "sport_modalities", uniqueConstraints = {
    @UniqueConstraint(name = "uk_sport_modality_code", columnNames = "code")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SportModality {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String code;

    @Column(nullable = false, length = 100)
    private String label;

    @Column(nullable = false, length = 50)
    private String groupCode;

    @Column(nullable = false, length = 100)
    private String groupLabel;

    @Column(length = 20)
    private String colorToken;

    private Integer displayOrder;

    @Column(nullable = false)
    private Boolean active = true;
}
