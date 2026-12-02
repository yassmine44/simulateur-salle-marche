package tn.esprit.simulateurbackend.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.simulateurbackend.dto.AdminCourseRequest;
import tn.esprit.simulateurbackend.entity.Course;
import tn.esprit.simulateurbackend.entity.CourseLevel;
import tn.esprit.simulateurbackend.entity.Lesson;
import tn.esprit.simulateurbackend.repository.CourseRepository;
import tn.esprit.simulateurbackend.repository.LessonProgressRepository;
import tn.esprit.simulateurbackend.repository.LessonRepository;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminFormationServiceTest {

    @Mock
    private CourseRepository courseRepository;

    @Mock
    private LessonRepository lessonRepository;

    @Mock
    private LessonProgressRepository progressRepository;

    private AdminFormationService service;

    @BeforeEach
    void setUp() {
        service = new AdminFormationService(courseRepository, lessonRepository, progressRepository);
    }

    @Test
    void rejectsPublishingANewCourseWithoutLessons() {
        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> service.createCourse(courseRequest(true))
        );

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verify(courseRepository, never()).save(any(Course.class));
    }

    @Test
    void allowsSavingAnIncompleteCourseAsDraft() {
        when(courseRepository.save(any(Course.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.createCourse(courseRequest(false));

        assertEquals(false, response.published());
        assertEquals(0, response.lessonCount());
        verify(courseRepository).save(any(Course.class));
    }

    @Test
    void rejectsPublishingWhenAnExistingLessonIsIncomplete() {
        Course course = new Course();
        Lesson lesson = new Lesson();
        lesson.setTitle(" ");
        lesson.setContent("Contenu");
        course.addLesson(lesson);
        when(courseRepository.findById(9L)).thenReturn(Optional.of(course));

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> service.updateCourse(9L, courseRequest(true))
        );

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verify(courseRepository, never()).save(any(Course.class));
    }

    @Test
    void publishesWhenAtLeastOneCompleteLessonExistsAndAllLessonsAreComplete() {
        Course course = new Course();
        Lesson lesson = new Lesson();
        lesson.setTitle("Introduction");
        lesson.setContent("Contenu pédagogique");
        course.addLesson(lesson);
        when(courseRepository.findById(9L)).thenReturn(Optional.of(course));

        var response = service.updateCourse(9L, courseRequest(true));

        assertEquals(true, response.published());
        assertEquals(1, response.lessonCount());
    }

    @Test
    void requiresUnpublishingBeforeDeletingTheLastLesson() {
        Course course = new Course();
        course.setPublished(true);
        Lesson lesson = new Lesson();
        lesson.setTitle("Introduction");
        lesson.setContent("Contenu pédagogique");
        course.addLesson(lesson);
        when(lessonRepository.findById(10L)).thenReturn(Optional.of(lesson));

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> service.deleteLesson(10L)
        );

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verify(progressRepository, never()).deleteByLessonId(10L);
    }

    private AdminCourseRequest courseRequest(boolean published) {
        return new AdminCourseRequest(
                "Formation",
                "Description",
                CourseLevel.BEGINNER,
                "Fondamentaux",
                1,
                published
        );
    }
}
