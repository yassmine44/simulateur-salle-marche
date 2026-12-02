package tn.esprit.simulateurbackend.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.simulateurbackend.dto.AcademyLearningDtos.*;
import tn.esprit.simulateurbackend.entity.*;
import tn.esprit.simulateurbackend.repository.*;

import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AcademyCertificationServiceTest {
    @Mock CourseRepository courses;
    @Mock LessonProgressRepository progress;
    @Mock UserRepository users;
    @Mock CourseExamVersionRepository versions;
    @Mock CourseExamAttemptRepository attempts;
    @Mock CourseBadgeAwardRepository badges;
    AcademyCertificationService service;
    User user;
    Course course;
    CourseExamVersion exam;
    List<ExamQuestion> questions;

    @BeforeEach void setUp() {
        service = new AcademyCertificationService(courses, progress, users, versions, attempts, badges);
        user = mock(User.class); when(user.getId()).thenReturn(42L);
        when(users.findByEmailIgnoreCase("student@example.test")).thenReturn(Optional.of(user));
        Lesson lesson = mock(Lesson.class); when(lesson.getId()).thenReturn(10L);
        course = mock(Course.class); when(course.getId()).thenReturn(1L); when(course.getTitle()).thenReturn("Bases");
        when(course.isPublished()).thenReturn(true); when(course.getLessons()).thenReturn(List.of(lesson));
        when(courses.findById(1L)).thenReturn(Optional.of(course));
        lenient().when(courses.findByIdForUpdate(1L)).thenReturn(Optional.of(course));
        when(progress.findByUserId(42L)).thenReturn(List.of(new LessonProgress(42L, 10L)));
        questions = new ArrayList<>();
        for (int i = 0; i < 5; i++) questions.add(new ExamQuestion("q" + i, "Question " + i, List.of("A", "B"), 1, "Explication"));
        exam = new CourseExamVersion(); exam.setId(7L); exam.setCourseId(1L); exam.setVersion(1); exam.setPassPercent(80);
        exam.setBadgeKey("bases-maitrise"); exam.setBadgeTitle("Bases maîtrisées"); exam.setBadgeDescription("Réussite du parcours."); exam.setQuestionsJson(toJson(questions)); exam.setCreatedAt(Instant.parse("2026-01-01T00:00:00Z"));
        when(versions.findFirstByCourseIdOrderByVersionDesc(1L)).thenReturn(Optional.of(exam));
        when(versions.findById(7L)).thenReturn(Optional.of(exam));
    }

    @Test void publicExamDoesNotContainAnswerKeys() {
        StudentExam result = service.studentExam("student@example.test", 1L);
        assertTrue(result.eligible());
        assertEquals(5, result.questions().size());
        assertFalse(result.questions().get(0).toString().contains("correctIndex"));
        assertFalse(result.questions().get(0).toString().contains("explanation"));
    }

    @Test void adminGetsNoExamWhenCourseHasNoConfiguredVersion() {
        when(versions.findFirstByCourseIdOrderByVersionDesc(1L)).thenReturn(Optional.empty());
        assertNull(service.adminExam(1L));
    }

    @Test void finalExamCorrectsOnServerAndAwardsOnePersistentBadge() {
        UUID requestId = UUID.randomUUID();
        List<ExamAnswer> submitted = questions.stream().map(q -> new ExamAnswer(q.id(), 1)).toList();
        CourseBadgeAward officialBadge = new CourseBadgeAward(); officialBadge.setUserId(42L); officialBadge.setCourseId(1L);
        officialBadge.setCourseTitle("Bases"); officialBadge.setExamVersionId(7L); officialBadge.setBadgeKey("bases-maitrise");
        officialBadge.setBadgeTitle("Bases maîtrisées"); officialBadge.setBadgeDescription("Réussite du parcours."); officialBadge.setAwardedAt(Instant.now());
        when(attempts.findByUserIdAndRequestId(42L, requestId)).thenReturn(Optional.empty());
        when(attempts.saveAndFlush(any())).thenAnswer(inv -> { CourseExamAttempt row = inv.getArgument(0); row.setId(31L); row.setEvaluatedAt(Instant.now()); return row; });
        when(badges.findByUserIdAndCourseId(42L, 1L)).thenReturn(Optional.empty(), Optional.of(officialBadge));
        when(badges.saveAndFlush(any())).thenReturn(officialBadge);

        ExamAttempt result = service.submit("student@example.test", 1L, new ExamSubmission(requestId.toString(), 1, submitted));
        assertTrue(result.passed()); assertEquals(100, result.scorePercent()); assertTrue(result.newlyAwarded());
        assertEquals("bases-maitrise", result.badge().key());
        verify(badges, times(1)).saveAndFlush(any());

        CourseExamAttempt saved = new CourseExamAttempt(); saved.setId(31L); saved.setUserId(42L); saved.setCourseId(1L);
        saved.setCourseTitle("Bases"); saved.setExamVersionId(7L); saved.setRequestId(requestId); saved.setAnswersJson(toJson(submitted));
        saved.setScorePercent(100); saved.setPassed(true); saved.setEvaluatedAt(Instant.now());
        when(attempts.findByUserIdAndRequestId(42L, requestId)).thenReturn(Optional.of(saved));
        ExamAttempt replay = service.submit("student@example.test", 1L, new ExamSubmission(requestId.toString(), 1, submitted));
        assertTrue(replay.replayed()); assertFalse(replay.newlyAwarded());
        verify(badges, times(1)).saveAndFlush(any());
    }

    @Test void failedAttemptIsRecordedWithoutAwardAndAnswersAreCorrected() {
        UUID requestId = UUID.randomUUID();
        List<ExamAnswer> submitted = questions.stream().map(q -> new ExamAnswer(q.id(), 0)).toList();
        when(attempts.findByUserIdAndRequestId(42L, requestId)).thenReturn(Optional.empty());
        when(attempts.saveAndFlush(any())).thenAnswer(inv -> { CourseExamAttempt row = inv.getArgument(0); row.setId(32L); row.setEvaluatedAt(Instant.now()); return row; });
        when(badges.findByUserIdAndCourseId(42L, 1L)).thenReturn(Optional.empty());
        ExamAttempt result = service.submit("student@example.test", 1L, new ExamSubmission(requestId.toString(), 1, submitted));
        assertFalse(result.passed()); assertEquals(0, result.scorePercent()); assertNull(result.badge());
        assertFalse(result.results().get(0).correct()); assertEquals(1, result.results().get(0).correctIndex());
        verify(badges, never()).saveAndFlush(any());
    }

    @Test void examCannotBeTakenUntilEveryLessonIsCompleted() {
        when(progress.findByUserId(42L)).thenReturn(List.of());
        UUID requestId = UUID.randomUUID();
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.submit("student@example.test", 1L, new ExamSubmission(requestId.toString(), 1, questions.stream().map(q -> new ExamAnswer(q.id(), 0)).toList())));
        assertEquals(403, error.getStatusCode().value());
        verify(attempts, never()).saveAndFlush(any());
    }

    @Test void everyAdminSaveCreatesNextImmutableVersion() {
        ExamDraft draft = new ExamDraft(80, "bases-maitrise", "Bases maîtrisées", "Réussite du parcours.", questions);
        when(versions.findFirstByCourseIdOrderByVersionDesc(1L)).thenReturn(Optional.of(exam));
        when(versions.saveAndFlush(any())).thenAnswer(inv -> { CourseExamVersion row = inv.getArgument(0); row.setId(8L); row.setCreatedAt(Instant.now()); return row; });
        AdminExam saved = service.saveExam(1L, draft);
        assertEquals(2, saved.version()); assertEquals(1, exam.getVersion());
    }

    @Test void rejectsDuplicateAnswersAndInvalidExamThresholds() {
        UUID requestId = UUID.randomUUID();
        List<ExamAnswer> duplicate = List.of(new ExamAnswer("q0", 0), new ExamAnswer("q0", 1),
                new ExamAnswer("q1", 0), new ExamAnswer("q2", 0), new ExamAnswer("q3", 0));
        assertThrows(ResponseStatusException.class,
                () -> service.submit("student@example.test", 1L, new ExamSubmission(requestId.toString(), 1, duplicate)));
        assertThrows(ResponseStatusException.class,
                () -> service.saveExam(1L, new ExamDraft(101, "bases-maitrise", "Badge", "Description", questions)));
        verify(attempts, never()).saveAndFlush(any());
    }

    private String toJson(Object value) { return tools.jackson.databind.json.JsonMapper.builder().build().writeValueAsString(value); }
}
