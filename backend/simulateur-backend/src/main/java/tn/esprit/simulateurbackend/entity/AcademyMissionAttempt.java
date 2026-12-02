package tn.esprit.simulateurbackend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "academy_mission_attempts",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_academy_attempt_user_client_id",
                columnNames = {"user_id", "client_attempt_id"}
        ),
        indexes = {
                @Index(
                        name = "idx_academy_attempt_user_mission_date",
                        columnList = "user_id, mission_id, completed_at"
                )
        }
)
public class AcademyMissionAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "user_id",
            nullable = false,
            foreignKey = @ForeignKey(name = "fk_academy_attempt_user")
    )
    private User user;

    @Column(name = "mission_id", nullable = false, length = 64)
    private String missionId;

    @Column(name = "scenario_version", nullable = false, length = 32)
    private String scenarioVersion;

    @Column(name = "client_attempt_id", nullable = false, length = 36)
    private UUID clientAttemptId;

    @Column(name = "completed_at", nullable = false, updatable = false)
    private Instant completedAt;

    @Column(name = "score_percent", nullable = false)
    private int scorePercent;

    @Column(nullable = false)
    private boolean passed;

    @Column(name = "answers_json", nullable = false, columnDefinition = "text")
    private String answersJson;

    @Column(name = "criteria_json", nullable = false, columnDefinition = "text")
    private String criteriaJson;

    @PrePersist
    protected void onCreate() {
        if (completedAt == null) completedAt = Instant.now();
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getMissionId() { return missionId; }
    public void setMissionId(String missionId) { this.missionId = missionId; }
    public String getScenarioVersion() { return scenarioVersion; }
    public void setScenarioVersion(String scenarioVersion) { this.scenarioVersion = scenarioVersion; }
    public UUID getClientAttemptId() { return clientAttemptId; }
    public void setClientAttemptId(UUID clientAttemptId) { this.clientAttemptId = clientAttemptId; }
    public Instant getCompletedAt() { return completedAt; }
    public int getScorePercent() { return scorePercent; }
    public void setScorePercent(int scorePercent) { this.scorePercent = scorePercent; }
    public boolean isPassed() { return passed; }
    public void setPassed(boolean passed) { this.passed = passed; }
    public String getAnswersJson() { return answersJson; }
    public void setAnswersJson(String answersJson) { this.answersJson = answersJson; }
    public String getCriteriaJson() { return criteriaJson; }
    public void setCriteriaJson(String criteriaJson) { this.criteriaJson = criteriaJson; }
}
