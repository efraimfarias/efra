package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "workout_telemetry")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkoutTelemetry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workout_id", nullable = false, unique = true)
    @JsonIgnore
    private WorkoutSession workout;

    private String source; // GARMIN_FIT

    private Integer rawPointCount;
    private Integer sampledPointCount;
    private Boolean hasGps;

    @Column(columnDefinition = "TEXT")
    private String seriesJson;

    @Column(columnDefinition = "TEXT")
    private String lapsJson;

    @Column(columnDefinition = "TEXT")
    private String zonesJson;

    private Instant updatedAt;
}
