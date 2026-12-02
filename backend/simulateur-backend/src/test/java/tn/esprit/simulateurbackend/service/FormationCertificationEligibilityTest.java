package tn.esprit.simulateurbackend.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.simulateurbackend.entity.*;
import tn.esprit.simulateurbackend.repository.*;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FormationCertificationEligibilityTest {
    @Mock CourseRepository courses;
    @Mock LessonRepository lessons;
    @Mock LessonProgressRepository progress;
    @Mock UserRepository users;
    @Mock CourseExamVersionRepository exams;
    @Mock AcademyLearningContentService content;
    FormationService service;
    Course course;
    Lesson lesson;
    @BeforeEach void setup() {
        service = new FormationService(courses, lessons, progress, users, exams, content);
        User user = mock(User.class); when(user.getId()).thenReturn(5L); when(users.findByEmailIgnoreCase("student@example.test")).thenReturn(Optional.of(user));
        course = mock(Course.class); when(course.getId()).thenReturn(2L); when(course.isPublished()).thenReturn(true); when(courses.findById(2L)).thenReturn(Optional.of(course));
        lesson = mock(Lesson.class); when(lesson.getCourse()).thenReturn(course); when(lessons.findById(9L)).thenReturn(Optional.of(lesson));
    }
    @Test void lessonWithQuizCannotBeCompletedThroughTheManualReadEndpoint() {
        when(lesson.getQuiz()).thenReturn(List.of(mock(QuizQuestion.class)));
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.completeLesson("student@example.test", 9L));
        assertEquals(400, error.getStatusCode().value());
        verify(progress, never()).save(any());
    }
    @Test void lessonWithoutQuizCanStillBeMarkedComplete() {
        when(lesson.getQuiz()).thenReturn(List.of());
        service.completeLesson("student@example.test", 9L);
        verify(progress).save(any(LessonProgress.class));
    }
}
