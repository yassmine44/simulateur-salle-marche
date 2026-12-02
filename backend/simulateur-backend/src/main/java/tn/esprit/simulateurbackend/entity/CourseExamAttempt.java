package tn.esprit.simulateurbackend.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "academy_course_exam_attempts", uniqueConstraints =
        @UniqueConstraint(name = "uk_academy_exam_attempt_request", columnNames = {"user_id", "request_id"}))
public class CourseExamAttempt {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "course_id", nullable = false) private Long courseId;
    @Column(name = "course_title", nullable = false, length = 150) private String courseTitle;
    @Column(name = "exam_version_id", nullable = false) private Long examVersionId;
    @Column(name = "request_id", nullable = false) private UUID requestId;
    @Column(name = "answers_json", nullable = false, columnDefinition = "TEXT") private String answersJson;
    @Column(name = "score_percent", nullable = false) private int scorePercent;
    @Column(nullable = false) private boolean passed;
    @Column(name = "evaluated_at", nullable = false, updatable = false) private Instant evaluatedAt;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "exam_version_id", insertable = false, updatable = false,
            foreignKey = @ForeignKey(name = "fk_academy_exam_attempt_version"))
    private CourseExamVersion examVersion;

    public CourseExamAttempt() {}
    @PrePersist void onCreate() { if (evaluatedAt == null) evaluatedAt = Instant.now(); }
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
    public UUID getRequestId() { return requestId; }
    public void setRequestId(UUID requestId) { this.requestId = requestId; }
    public String getAnswersJson() { return answersJson; }
    public void setAnswersJson(String answersJson) { this.answersJson = answersJson; }
    public int getScorePercent() { return scorePercent; }
    public void setScorePercent(int scorePercent) { this.scorePercent = scorePercent; }
    public boolean isPassed() { return passed; }
    public void setPassed(boolean passed) { this.passed = passed; }
    public Instant getEvaluatedAt() { return evaluatedAt; }
    public void setEvaluatedAt(Instant evaluatedAt) { this.evaluatedAt = evaluatedAt; }
}
