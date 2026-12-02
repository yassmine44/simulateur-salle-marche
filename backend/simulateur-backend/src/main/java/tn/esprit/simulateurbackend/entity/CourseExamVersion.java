package tn.esprit.simulateurbackend.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "academy_course_exam_versions", uniqueConstraints =
        @UniqueConstraint(name = "uk_academy_exam_course_version", columnNames = {"course_id", "version"}))
public class CourseExamVersion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "course_id", nullable = false) private Long courseId;
    @Column(nullable = false) private int version;
    @Column(name = "pass_percent", nullable = false) private int passPercent;
    @Column(name = "badge_key", nullable = false, length = 80) private String badgeKey;
    @Column(name = "badge_title", nullable = false, length = 120) private String badgeTitle;
    @Column(name = "badge_description", nullable = false, length = 500) private String badgeDescription;
    @Column(name = "questions_json", nullable = false, columnDefinition = "TEXT") private String questionsJson;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;

    public CourseExamVersion() {}
    @PrePersist void onCreate() { if (createdAt == null) createdAt = Instant.now(); }
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getCourseId() { return courseId; }
    public void setCourseId(Long courseId) { this.courseId = courseId; }
    public int getVersion() { return version; }
    public void setVersion(int version) { this.version = version; }
    public int getPassPercent() { return passPercent; }
    public void setPassPercent(int passPercent) { this.passPercent = passPercent; }
    public String getBadgeKey() { return badgeKey; }
    public void setBadgeKey(String badgeKey) { this.badgeKey = badgeKey; }
    public String getBadgeTitle() { return badgeTitle; }
    public void setBadgeTitle(String badgeTitle) { this.badgeTitle = badgeTitle; }
    public String getBadgeDescription() { return badgeDescription; }
    public void setBadgeDescription(String badgeDescription) { this.badgeDescription = badgeDescription; }
    public String getQuestionsJson() { return questionsJson; }
    public void setQuestionsJson(String questionsJson) { this.questionsJson = questionsJson; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
