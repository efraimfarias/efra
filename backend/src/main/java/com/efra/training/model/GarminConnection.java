package com.efra.training.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "garmin_connections")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GarminConnection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false, unique = true)
    @JsonIgnore
    private Athlete athlete;

    @Column(length = 1000)
    @JsonIgnore
    private String apiKey;

    @Column(length = 4000)
    @JsonIgnore
    private String cachedBearerToken;

    private Instant tokenExpiresAt;
    private Instant connectedAt;
    private Instant lastSyncAt;

    private String lastSyncStatus; // CONNECTED, SYNCED, ERROR, DISCONNECTED

    @Column(length = 1000)
    private String lastSyncMessage;

    private Integer syncedActivitiesCount;
    private String lastDeviceName;
    private Integer lastRestingHr;
    private Double lastVo2Max;

    @Column(length = 8000)
    private String lastSyncedSummaryJson;
}
