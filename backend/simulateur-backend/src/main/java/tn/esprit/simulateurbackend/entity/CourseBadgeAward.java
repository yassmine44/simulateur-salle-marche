package tn.esprit.simulateurbackend.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "academy_course_badge_awards", uniqueConstraints =
        @UniqueConstraint(name = "uk_academy_course_badge_user_course", columnNames = {"user_id", "course_id"}))
public class CourseBadgeAward {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "course_id", nullable = false) private Long courseId;
    @Column(name = "course_title", nullable = false, length = 150) private String courseTitle;
    @Column(name = "exam_version_id", nullable = false) private Long examVersionId;
    @Column(name = "badge_key", nullable = false, length = 80) private String badgeKey;
    @Column(name = "badge_title", nullable = false, length = 120) private String badgeTitle;
    @Column(name = "badge_description", nullable = false, length = 500) private String badgeDescription;
    @Column(name = "awarded_at", nullable = false, updatable = false) private Instant awardedAt;

    public CourseBadgeAward() {}
    @PrePersist void onCreate() { if (awardedAt == null) awardedAt = Instant.now(); }
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Long getCourseId() { return courseId; }
    public void setCourseId(Long courseId) { this.courseId = courseId; }
    public String getCourseTitle() { return courseTitle; }
    public void setCourseTitle(String courseTitle) { this.courseTitle = courseTitle; }
    public Long getExamVersionId() { return examVersionId; }
    public void setExamVersionId(Long examVersionId) { this.examVersionId = examVersionId; }
    public String getBadgeKey() { return badgeKey; }
    public void setBadgeKey(String badgeKey) { this.badgeKey = badgeKey; }
    public String getBadgeTitle() { return badgeTitle; }
    public void setBadgeTitle(String badgeTitle) { this.badgeTitle = badgeTitle; }
    public String getBadgeDescription() { return badgeDescription; }
    public void setBadgeDescription(String badgeDescription) { this.badgeDescription = badgeDescription; }
    public Instant getAwardedAt() { return awardedAt; }
    public void setAwardedAt(Instant awardedAt) { this.awardedAt = awardedAt; }
}
