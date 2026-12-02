package tn.esprit.simulateurbackend.config;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.DefaultResourceLoader;
import tn.esprit.simulateurbackend.entity.Course;
import tn.esprit.simulateurbackend.entity.Lesson;
import tn.esprit.simulateurbackend.repository.CourseRepository;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class AcademyDemoCatalogSeederTest {

    @Test
    void loadsTwoCompleteDraftCoursesAndIsIdempotent() throws Exception {
        CourseRepository repository = mock(CourseRepository.class);
        Map<String, Course> persisted = new HashMap<>();
        when(repository.findFirstByTitleIgnoreCase(anyString()))
                .thenAnswer(call -> Optional.ofNullable(persisted.get(key(call.getArgument(0)))));
        when(repository.save(any(Course.class))).thenAnswer(call -> {
            Course course = call.getArgument(0);
            persisted.put(key(course.getTitle()), course);
            return course;
        });
        AcademyDemoCatalogSeeder seeder = new AcademyDemoCatalogSeeder(repository, new DefaultResourceLoader());

        seeder.run();
        assertEquals(2, persisted.size());
        assertEquals(14, persisted.values().stream().mapToInt(course -> course.getLessons().size()).sum());
        assertTrue(persisted.values().stream().allMatch(course -> !course.isPublished()));
        assertTrue(persisted.values().stream().flatMap(course -> course.getLessons().stream())
                .allMatch(lesson -> !lesson.getContent().isBlank() && !lesson.getQuiz().isEmpty()));
        for (Course course : persisted.values()) {
            for (Lesson lesson : course.getLessons()) {
                lesson.getQuiz().forEach(question -> {
                    assertTrue(question.getOptions().size() >= 2 && question.getOptions().size() <= 6);
                    assertTrue(question.getCorrectIndex() >= 0 && question.getCorrectIndex() < question.getOptions().size());
                });
            }
        }

        seeder.run();
        assertEquals(2, persisted.size());
        assertEquals(14, persisted.values().stream().mapToInt(course -> course.getLessons().size()).sum());
        verify(repository, times(2)).save(any(Course.class));
    }

    @Test
    void doesNotEditOrAddLessonsToAnExistingPublishedCourse() throws Exception {
        CourseRepository repository = mock(CourseRepository.class);
        Map<String, Course> persisted = new HashMap<>();
        Course published = new Course();
        published.setTitle("Gestion de portefeuille et diversification");
        published.setDescription("Contenu administré existant.");
        published.setPublished(true);
        persisted.put(key(published.getTitle()), published);
        when(repository.findFirstByTitleIgnoreCase(anyString()))
                .thenAnswer(call -> Optional.ofNullable(persisted.get(key(call.getArgument(0)))));
        when(repository.save(any(Course.class))).thenAnswer(call -> {
            Course course = call.getArgument(0);
            persisted.put(key(course.getTitle()), course);
            return course;
        });

        new AcademyDemoCatalogSeeder(repository, new DefaultResourceLoader()).run();

        assertTrue(published.isPublished());
        assertTrue(published.getLessons().isEmpty());
        assertEquals("Contenu administré existant.", published.getDescription());
        verify(repository, times(1)).save(any(Course.class));
    }

    @Test
    void appendsMissingLearningSectionsWithoutDuplicatingThemOnRetry() throws Exception {
        CourseRepository repository = mock(CourseRepository.class);
        Map<String, Course> persisted = new HashMap<>();
        Course basics = new Course();
        basics.setTitle("Les bases du trading");
        basics.setDescription("Cours existant");
        basics.setPublished(true);
        Lesson lesson = new Lesson();
        lesson.setTitle("Qu'est-ce qu'un marché financier ?");
        lesson.setContent("## Les principaux actifs\nContenu administré existant.");
        basics.addLesson(lesson);
        persisted.put(key(basics.getTitle()), basics);
        when(repository.findFirstByTitleIgnoreCase(anyString()))
                .thenAnswer(call -> Optional.ofNullable(persisted.get(key(call.getArgument(0)))));
        when(repository.save(any(Course.class))).thenAnswer(call -> {
            Course course = call.getArgument(0);
            persisted.put(key(course.getTitle()), course);
            return course;
        });
        AcademyDemoCatalogSeeder seeder = new AcademyDemoCatalogSeeder(repository, new DefaultResourceLoader());

        seeder.run();
        String enriched = lesson.getContent();
        assertTrue(enriched.startsWith("## Les principaux actifs"));
        assertTrue(enriched.contains("## Objectifs d’apprentissage"));
        assertTrue(enriched.contains("## Application pratique"));
        assertTrue(enriched.contains("## Erreurs fréquentes"));
        assertTrue(enriched.contains("## Synthèse"));
        int firstLength = enriched.length();

        seeder.run();
        assertEquals(firstLength, lesson.getContent().length());
        verify(repository, times(3)).save(any(Course.class));
    }

    private static String key(String value) { return value.strip().toLowerCase(Locale.ROOT); }
}
