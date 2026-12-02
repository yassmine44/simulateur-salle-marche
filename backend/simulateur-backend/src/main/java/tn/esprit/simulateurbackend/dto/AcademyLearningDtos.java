package tn.esprit.simulateurbackend.dto;

import java.time.Instant;
import java.util.List;

public final class AcademyLearningDtos {
    private AcademyLearningDtos() {}

    public record LearningContent(List<LearningSection> sections, List<LearningResource> resources,
                                  List<LearningDiagram> diagrams, List<MiniQuizQuestion> miniQuiz) {}
    public record LearningSection(String id, String title, String type, String body) {}
    public record LearningResource(String id, String title, String url, String kind) {}
    public record LearningDiagram(String id, String title, String template,
                                  List<DiagramNode> nodes) {}
    public record DiagramNode(String id, String label, String explanation) {}
    public record MiniQuizQuestion(String id, String sectionId, String question,
                                   List<String> options, int correctIndex, String explanation) {}
    public record MiniQuizQuestionView(String id, String sectionId, String question,
                                       List<String> options) {}
    public record StudentLearningContent(List<LearningSection> sections,
                                         List<LearningResource> resources,
                                         List<LearningDiagram> diagrams,
                                         List<MiniQuizQuestionView> miniQuiz) {}
    public record MiniQuizAnswer(int selectedIndex) {}
    public record MiniQuizResult(String questionId, boolean correct, int correctIndex,
                                 String explanation, String sectionId) {}

    public record ExamQuestion(String id, String question, List<String> options,
                               int correctIndex, String explanation) {}
    public record ExamQuestionView(String id, String question, List<String> options) {}
    public record AdminExam(long courseId, int version, int passPercent,
                            String badgeKey, String badgeTitle, String badgeDescription,
                            List<ExamQuestion> questions, Instant createdAt) {}
    public record ExamDraft(int passPercent, String badgeKey, String badgeTitle,
                            String badgeDescription, List<ExamQuestion> questions) {}
    public record StudentExam(long courseId, String courseTitle, int version, int passPercent,
                              int completedLessons, int requiredLessons, boolean eligible,
                              String badgeKey, String badgeTitle, List<ExamQuestionView> questions) {}
    public record ExamAnswer(String questionId, int selectedIndex) {}
    public record ExamSubmission(String requestId, int version, List<ExamAnswer> answers) {}
    public record ExamQuestionResult(String questionId, String question, int selectedIndex,
                                    int correctIndex, boolean correct, String explanation) {}
    public record CourseBadge(String key, String title, String description, long courseId,
                              String courseTitle, Instant awardedAt) {}
    public record ExamAttempt(long id, String requestId, long courseId, String courseTitle,
                              int version, int scorePercent, int passPercent, boolean passed,
                              Instant evaluatedAt, List<ExamQuestionResult> results,
                              CourseBadge badge, boolean newlyAwarded, boolean replayed) {}
}
