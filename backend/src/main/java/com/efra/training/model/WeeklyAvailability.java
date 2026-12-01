package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "weekly_availability")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WeeklyAvailability {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "athlete_id", nullable = false)
    @JsonIgnore
    private Athlete athlete;

    private String dayOfWeek; // "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO", "DOMINGO"
    private String timeSlot; // "MANHA" (06:00-07:30), "ALMOCO" (12:30-13:30), "NOITE" (18:30-20:00)
    private String modality; // "Natação", "Bike R1", "Musculação", "Corrida Z1", "Mobilidade", "Longão Ciclismo", "Longão Run", "Descanso"
    private Integer durationMinutes;
    private String notes;
}
