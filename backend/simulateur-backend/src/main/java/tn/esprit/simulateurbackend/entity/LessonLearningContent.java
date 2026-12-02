package tn.esprit.simulateurbackend.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "academy_lesson_learning_content", uniqueConstraints =
        @UniqueConstraint(name = "uk_academy_lesson_learning_content_lesson", columnNames = "lesson_id"))
public class LessonLearningContent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "lesson_id", nullable = false)
    private Long lessonId;

    @Column(name = "content_json", nullable = false, columnDefinition = "TEXT")
    private String contentJson;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lesson_id", insertable = false, updatable = false,
            foreignKey = @ForeignKey(name = "fk_academy_learning_content_lesson"))
    private Lesson lesson;

    public LessonLearningContent() {}
    public LessonLearningContent(Long lessonId, String contentJson) { this.lessonId = lessonId; this.contentJson = contentJson; }
    public Long getId() { return id; }
    public Long getLessonId() { return lessonId; }
    public String getContentJson() { return contentJson; }
    public void setContentJson(String contentJson) { this.contentJson = contentJson; }
}
