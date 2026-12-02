package tn.esprit.simulateurbackend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;
import tn.esprit.simulateurbackend.dto.AcademyLearningDtos.*;
import tn.esprit.simulateurbackend.entity.*;
import tn.esprit.simulateurbackend.repository.*;

import java.util.*;
import java.util.regex.Pattern;

@Service
public class AcademyCertificationService {
    private static final Pattern BADGE_KEY = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+){1,5}");
    private final CourseRepository courses;
    private final LessonProgressRepository progress;
    private final UserRepository users;
    private final CourseExamVersionRepository versions;
    private final CourseExamAttemptRepository attempts;
    private final CourseBadgeAwardRepository badges;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public AcademyCertificationService(CourseRepository courses, LessonProgressRepository progress, UserRepository users,
                                      CourseExamVersionRepository versions, CourseExamAttemptRepository attempts,
                                      CourseBadgeAwardRepository badges) {
        this.courses = courses; this.progress = progress; this.users = users;
        this.versions = versions; this.attempts = attempts; this.badges = badges;
    }

    @Transactional(readOnly = true)
    public AdminExam adminExam(Long courseId) {
        requireCourse(courseId);
        return versions.findFirstByCourseIdOrderByVersionDesc(courseId).map(this::adminResponse).orElse(null);
    }

    /** Creates a new immutable version. Existing attempts keep their original question set and threshold. */
    @Transactional
    public AdminExam saveExam(Long courseId, ExamDraft draft) {
        Course course = requireCourse(courseId);
        validate(draft);
        int version = versions.findFirstByCourseIdOrderByVersionDesc(courseId).map(v -> v.getVersion() + 1).orElse(1);
        CourseExamVersion row = new CourseExamVersion();
        row.setCourseId(courseId); row.setVersion(version); row.setPassPercent(draft.passPercent());
        row.setBadgeKey(draft.badgeKey().trim()); row.setBadgeTitle(draft.badgeTitle().trim());
        row.setBadgeDescription(draft.badgeDescription().trim()); row.setQuestionsJson(mapper.writeValueAsString(draft.questions()));
        versions.saveAndFlush(row);
        return new AdminExam(courseId, row.getVersion(), row.getPassPercent(), row.getBadgeKey(),
                row.getBadgeTitle(), row.getBadgeDescription(), draft.questions(), row.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public StudentExam studentExam(String email, Long courseId) {
        User user = resolve(email);
        Course course = requirePublishedCourse(courseId);
        CourseExamVersion exam = versions.findFirstByCourseIdOrderByVersionDesc(courseId)
                .orElseThrow(() -> notFound("Aucun examen final n’est configuré pour cette formation."));
        Set<Long> done = new HashSet<>();
        progress.findByUserId(user.getId()).forEach(p -> done.add(p.getLessonId()));
        long completed = course.getLessons().stream().filter(l -> done.contains(l.getId())).count();
        boolean eligible = !course.getLessons().isEmpty() && completed == course.getLessons().size();
        List<ExamQuestionView> questions = eligible ? questions(exam).stream()
                .map(q -> new ExamQuestionView(q.id(), q.question(), q.options())).toList() : List.of();
        return new StudentExam(courseId, course.getTitle(), exam.getVersion(), exam.getPassPercent(),
                (int) completed, course.getLessons().size(), eligible, exam.getBadgeKey(), exam.getBadgeTitle(), questions);
    }

    @Transactional
    public ExamAttempt submit(String email, Long courseId, ExamSubmission submission) {
        User user = resolve(email);
        UUID requestId = parseUuid(submission == null ? null : submission.requestId());
        if (submission.answers() == null) throw bad("Les réponses sont obligatoires.");
        Course course = courses.findByIdForUpdate(courseId)
                .filter(Course::isPublished).orElseThrow(() -> notFound("Formation introuvable."));
        Optional<CourseExamAttempt> replay = attempts.findByUserIdAndRequestId(user.getId(), requestId);
        if (replay.isPresent()) {
            CourseExamAttempt saved = replay.get();
            if (!saved.getCourseId().equals(courseId) || !saved.getAnswersJson().equals(mapper.writeValueAsString(submission.answers())))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cette clé de tentative est déjà utilisée.");
            return toAttempt(saved, false, true);
        }
        StudentExam eligibility = studentExam(email, courseId);
        if (submission.version() != eligibility.version()) throw new ResponseStatusException(HttpStatus.CONFLICT, "L’examen a été mis à jour. Recharge la page avant de le commencer.");
        if (!eligibility.eligible()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Termine toutes les leçons de la formation avant de passer l’examen.");
        CourseExamVersion exam = versions.findFirstByCourseIdOrderByVersionDesc(courseId).orElseThrow();
        List<ExamQuestion> questions = questions(exam);
        Map<String, Integer> submitted = validateAnswers(submission.answers(), questions);
        List<ExamQuestionResult> results = evaluate(questions, submitted);
        int score = (int) Math.round(100.0 * results.stream().filter(ExamQuestionResult::correct).count() / questions.size());
        boolean passed = score >= exam.getPassPercent();
        CourseExamAttempt row = new CourseExamAttempt();
        row.setUserId(user.getId()); row.setCourseId(courseId); row.setCourseTitle(course.getTitle());
        row.setExamVersionId(exam.getId()); row.setRequestId(requestId); row.setAnswersJson(mapper.writeValueAsString(submission.answers()));
        row.setScorePercent(score); row.setPassed(passed);
        attempts.saveAndFlush(row);
        boolean newlyAwarded = false;
        if (passed && badges.findByUserIdAndCourseId(user.getId(), courseId).isEmpty()) {
            CourseBadgeAward badge = new CourseBadgeAward();
            badge.setUserId(user.getId()); badge.setCourseId(courseId); badge.setCourseTitle(course.getTitle());
            badge.setExamVersionId(exam.getId()); badge.setBadgeKey(exam.getBadgeKey());
            badge.setBadgeTitle(exam.getBadgeTitle()); badge.setBadgeDescription(exam.getBadgeDescription());
            badges.saveAndFlush(badge);
            newlyAwarded = true;
        }
        return toAttempt(row, newlyAwarded, false);
    }

    @Transactional(readOnly = true)
    public List<ExamAttempt> history(String email, Long courseId) {
        User user = resolve(email); requirePublishedCourse(courseId);
        return attempts.findByUserIdAndCourseIdOrderByEvaluatedAtDescIdDesc(user.getId(), courseId).stream()
                .map(row -> toAttempt(row, false, true)).toList();
    }

    @Transactional(readOnly = true)
    public List<CourseBadge> badges(String email) {
        User user = resolve(email);
        return badges.findByUserIdOrderByAwardedAtDesc(user.getId()).stream().map(this::badgeResponse).toList();
    }

    private ExamAttempt toAttempt(CourseExamAttempt row, boolean newlyAwarded, boolean replayed) {
        CourseExamVersion exam = versions.findById(row.getExamVersionId()).orElseThrow();
        Map<String, Integer> answers = new HashMap<>();
        List<ExamAnswer> savedAnswers = mapper.readValue(row.getAnswersJson(), mapper.getTypeFactory().constructCollectionType(List.class, ExamAnswer.class));
        for (ExamAnswer answer : savedAnswers) answers.put(answer.questionId(), answer.selectedIndex());
        List<ExamQuestionResult> result = evaluate(questions(exam), answers);
        CourseBadgeAward badge = badges.findByUserIdAndCourseId(row.getUserId(), row.getCourseId()).orElse(null);
        return new ExamAttempt(row.getId(), row.getRequestId().toString(), row.getCourseId(), row.getCourseTitle(),
                exam.getVersion(), row.getScorePercent(), exam.getPassPercent(), row.isPassed(), row.getEvaluatedAt(), result,
                badge == null ? null : badgeResponse(badge), newlyAwarded, replayed);
    }

    private CourseBadge badgeResponse(CourseBadgeAward b) {
        return new CourseBadge(b.getBadgeKey(), b.getBadgeTitle(), b.getBadgeDescription(), b.getCourseId(), b.getCourseTitle(), b.getAwardedAt());
    }
    private AdminExam adminResponse(CourseExamVersion v) {
        return new AdminExam(v.getCourseId(), v.getVersion(), v.getPassPercent(), v.getBadgeKey(), v.getBadgeTitle(), v.getBadgeDescription(), questions(v), v.getCreatedAt());
    }
    private List<ExamQuestion> questions(CourseExamVersion v) { return mapper.readValue(v.getQuestionsJson(), mapper.getTypeFactory().constructCollectionType(List.class, ExamQuestion.class)); }
    private List<ExamQuestionResult> evaluate(List<ExamQuestion> questions, Map<String, Integer> answers) {
        return questions.stream().map(q -> { int selected = answers.getOrDefault(q.id(), -1); return new ExamQuestionResult(q.id(), q.question(), selected, q.correctIndex(), selected == q.correctIndex(), q.explanation()); }).toList();
    }
    private Map<String, Integer> validateAnswers(List<ExamAnswer> answers, List<ExamQuestion> questions) {
        if (answers.size() != questions.size()) throw bad("Réponds à toutes les questions de l’examen.");
        Map<String, Integer> submitted = new HashMap<>();
        for (ExamAnswer answer : answers) {
            ExamQuestion question = questions.stream().filter(q -> q.id().equals(answer.questionId())).findFirst().orElseThrow(() -> bad("Question d’examen inconnue."));
            if (answer.selectedIndex() < 0 || answer.selectedIndex() >= question.options().size() || submitted.put(answer.questionId(), answer.selectedIndex()) != null) throw bad("Réponse d’examen invalide ou dupliquée.");
        }
        return submitted;
    }
    private void validate(ExamDraft d) {
        if (d == null || d.questions() == null || d.questions().size() < 5 || d.questions().size() > 50) throw bad("Un examen contient de 5 à 50 questions.");
        if (d.questions().contains(null)) throw bad("L’examen contient une question vide.");
        if (d.passPercent() < 50 || d.passPercent() > 100) throw bad("Le seuil doit être compris entre 50 % et 100 %.");
        if (d.badgeKey() == null || !BADGE_KEY.matcher(d.badgeKey().trim()).matches() || blank(d.badgeTitle(), 120) || blank(d.badgeDescription(), 500)) throw bad("Badge de formation invalide.");
        Set<String> ids = new HashSet<>();
        for (ExamQuestion q : d.questions()) if (blank(q.id(), 80) || !q.id().matches("[A-Za-z0-9_-]{1,80}") || !ids.add(q.id()) || blank(q.question(), 500) || q.options() == null || q.options().size() < 2 || q.options().size() > 6 || q.options().stream().anyMatch(o -> blank(o, 300)) || q.correctIndex() < 0 || q.correctIndex() >= q.options().size() || blank(q.explanation(), 1000)) throw bad("Question d’examen invalide.");
    }
    private Course requireCourse(Long id) { return courses.findById(id).orElseThrow(() -> notFound("Formation introuvable.")); }
    private Course requirePublishedCourse(Long id) { Course c = requireCourse(id); if (!c.isPublished()) throw notFound("Formation introuvable."); return c; }
    private User resolve(String email) { return users.findByEmailIgnoreCase(email).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED)); }
    private static UUID parseUuid(String v) { try { return UUID.fromString(v); } catch (RuntimeException ex) { throw bad("Identifiant de tentative invalide."); } }
    private static boolean blank(String v, int max) { return v == null || v.isBlank() || v.length() > max; }
    private static ResponseStatusException bad(String msg) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, msg); }
    private static ResponseStatusException notFound(String msg) { return new ResponseStatusException(HttpStatus.NOT_FOUND, msg); }
}
