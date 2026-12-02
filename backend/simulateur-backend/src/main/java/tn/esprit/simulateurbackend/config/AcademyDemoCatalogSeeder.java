package tn.esprit.simulateurbackend.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import tn.esprit.simulateurbackend.entity.Course;
import tn.esprit.simulateurbackend.entity.CourseLevel;
import tn.esprit.simulateurbackend.entity.Lesson;
import tn.esprit.simulateurbackend.entity.QuizQuestion;
import tn.esprit.simulateurbackend.repository.CourseRepository;

import java.io.InputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Optional, additive demo-content loader. It is disabled by default and only
 * exists in the dev profile. Existing courses, lessons and publication states
 * are never overwritten or removed.
 */
@Component
@Profile("dev")
@ConditionalOnProperty(prefix = "app.academy.demo-catalog", name = "enabled", havingValue = "true")
public class AcademyDemoCatalogSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(AcademyDemoCatalogSeeder.class);
    private static final String CATALOG_RESOURCE = "classpath:academy-demo-catalog.json";
    private static final String ADDENDA_RESOURCE = "classpath:academy-existing-lesson-addenda.json";

    private final CourseRepository courses;
    private final ResourceLoader resources;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public AcademyDemoCatalogSeeder(CourseRepository courses, ResourceLoader resources) {
        this.courses = courses;
        this.resources = resources;
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        List<CourseSeed> catalog;
        try (InputStream stream = resources.getResource(CATALOG_RESOURCE).getInputStream()) {
            catalog = mapper.readValue(stream,
                    mapper.getTypeFactory().constructCollectionType(List.class, CourseSeed.class));
        }
        validateCatalog(catalog);
        List<LessonAddendum> addenda;
        try (InputStream stream = resources.getResource(ADDENDA_RESOURCE).getInputStream()) {
            addenda = mapper.readValue(stream,
                    mapper.getTypeFactory().constructCollectionType(List.class, LessonAddendum.class));
        }
        validateAddenda(addenda);

        int createdCourses = 0;
        int createdLessons = 0;
        int enrichedLessons = enrichExistingLessons(addenda);
        for (CourseSeed seed : catalog) {
            Course course = courses.findFirstByTitleIgnoreCase(seed.title()).orElse(null);
            if (course != null && course.isPublished()) {
                log.info("Academy demo seed: published course '{}' left untouched.", course.getTitle());
                continue;
            }

            boolean newCourse = course == null;
            if (newCourse) {
                course = new Course();
                course.setTitle(seed.title());
                course.setDescription(seed.description());
                course.setLevel(seed.level());
                course.setCategory(seed.category());
                course.setDisplayOrder(seed.displayOrder());
                course.setPublished(false);
            }

            Set<String> existingTitles = new HashSet<>();
            for (Lesson existing : course.getLessons()) {
                existingTitles.add(normalize(existing.getTitle()));
            }

            int addedForCourse = 0;
            for (LessonSeed lessonSeed : seed.lessons()) {
                if (!existingTitles.add(normalize(lessonSeed.title()))) continue;
                Lesson lesson = new Lesson();
                lesson.setTitle(lessonSeed.title());
                lesson.setContent(lessonSeed.content().strip());
                lesson.setDurationMinutes(lessonSeed.durationMinutes());
                lesson.setDisplayOrder(lessonSeed.displayOrder());
                course.addLesson(lesson);
                for (QuestionSeed questionSeed : lessonSeed.quiz()) {
                    QuizQuestion question = new QuizQuestion();
                    question.setQuestion(questionSeed.question());
                    question.getOptions().addAll(questionSeed.options());
                    question.setCorrectIndex(questionSeed.correctIndex());
                    question.setExplanation(questionSeed.explanation());
                    lesson.addQuestion(question);
                }
                addedForCourse++;
            }

            if (newCourse || addedForCourse > 0) {
                courses.save(course);
                createdLessons += addedForCourse;
                if (newCourse) createdCourses++;
            }
        }
        log.info("Academy demo seed complete: {} draft courses and {} lessons added; existing content preserved.",
                createdCourses, createdLessons);
        log.info("Academy demo seed added learning objectives, practice, error checks and summaries to {} existing lessons.",
                enrichedLessons);
    }

    private int enrichExistingLessons(List<LessonAddendum> addenda) {
        int enriched = 0;
        for (LessonAddendum addendum : addenda) {
            Course course = courses.findFirstByTitleIgnoreCase(addendum.courseTitle()).orElse(null);
            if (course == null) continue;
            Lesson lesson = course.getLessons().stream()
                    .filter(row -> normalize(row.getTitle()).equals(normalize(addendum.lessonTitle())))
                    .findFirst().orElse(null);
            if (lesson == null) continue;
            String original = lesson.getContent();
            String content = appendSection(original, "## Objectifs d’apprentissage", addendum.objectives());
            content = appendSection(content, "## Application pratique", addendum.practice());
            content = appendSection(content, "## Erreurs fréquentes", addendum.commonErrors());
            content = appendSection(content, "## Synthèse", addendum.summary());
            if (content.length() > 20_000) {
                throw new IllegalStateException("Le complément dépasse la limite de contenu de la leçon " + lesson.getTitle());
            }
            if (!content.equals(original)) {
                lesson.setContent(content);
                courses.save(course);
                enriched++;
            }
        }
        return enriched;
    }

    private static String appendSection(String content, String marker, String section) {
        if (content.contains(marker)) return content;
        return content.stripTrailing() + "\n\n" + section.strip();
    }

    private static String normalize(String title) {
        return title == null ? "" : title.strip().toLowerCase(Locale.ROOT);
    }

    private static void validateCatalog(List<CourseSeed> catalog) {
        if (catalog == null || catalog.isEmpty()) throw new IllegalStateException("Le catalogue Academy de démonstration est vide.");
        Set<String> courseTitles = new HashSet<>();
        for (CourseSeed course : catalog) {
            requireText(course.title(), 150, "titre de formation");
            requireText(course.description(), 1000, "description de formation");
            requireText(course.category(), 60, "catégorie de formation");
            if (!courseTitles.add(normalize(course.title()))) throw new IllegalStateException("Titre de formation dupliqué : " + course.title());
            if (course.level() == null || course.displayOrder() < 0 || course.lessons() == null || course.lessons().isEmpty()) {
                throw new IllegalStateException("Ordre ou contenu invalide pour la formation " + course.title());
            }
            Set<String> lessonTitles = new HashSet<>();
            for (LessonSeed lesson : course.lessons()) {
                requireText(lesson.title(), 200, "titre de leçon");
                requireText(lesson.content(), 20_000, "contenu de leçon");
                if (lesson.durationMinutes() < 1 || lesson.durationMinutes() > 240 || lesson.displayOrder() < 0
                        || lesson.quiz() == null || lesson.quiz().size() > 20) {
                    throw new IllegalStateException("Durée, ordre ou quiz invalide pour " + lesson.title());
                }
                if (!lessonTitles.add(normalize(lesson.title()))) throw new IllegalStateException("Leçon dupliquée : " + lesson.title());
                for (QuestionSeed question : lesson.quiz()) {
                    requireText(question.question(), 500, "énoncé de quiz");
                    if (question.options() == null || question.options().size() < 2 || question.options().size() > 6
                            || question.correctIndex() < 0 || question.correctIndex() >= question.options().size()) {
                        throw new IllegalStateException("Options ou réponse correcte invalides pour " + question.question());
                    }
                    question.options().forEach(option -> requireText(option, 300, "option de quiz"));
                    if (question.explanation() != null && question.explanation().length() > 600) {
                        throw new IllegalStateException("Explication trop longue pour " + question.question());
                    }
                }
            }
        }
    }

    private static void validateAddenda(List<LessonAddendum> addenda) {
        if (addenda == null || addenda.isEmpty()) throw new IllegalStateException("Les compléments pédagogiques Academy sont vides.");
        Set<String> keys = new HashSet<>();
        for (LessonAddendum addendum : addenda) {
            requireText(addendum.courseTitle(), 150, "formation ciblée");
            requireText(addendum.lessonTitle(), 200, "leçon ciblée");
            requireText(addendum.objectives(), 4_000, "objectifs pédagogiques");
            requireText(addendum.practice(), 4_000, "application pratique");
            requireText(addendum.commonErrors(), 4_000, "erreurs fréquentes");
            requireText(addendum.summary(), 4_000, "synthèse pédagogique");
            String key = normalize(addendum.courseTitle()) + "::" + normalize(addendum.lessonTitle());
            if (!keys.add(key)) throw new IllegalStateException("Complément pédagogique dupliqué : " + addendum.lessonTitle());
        }
    }

    private static void requireText(String value, int max, String field) {
        if (value == null || value.isBlank() || value.length() > max) {
            throw new IllegalStateException("Champ invalide (" + field + ") : longueur maximale " + max + ".");
        }
    }

    private record CourseSeed(String title, String description, CourseLevel level,
                              String category, int displayOrder, List<LessonSeed> lessons) { }

    private record LessonSeed(String title, int durationMinutes, int displayOrder,
                              String content, List<QuestionSeed> quiz) { }

    private record QuestionSeed(String question, List<String> options,
                                int correctIndex, String explanation) { }

    private record LessonAddendum(String courseTitle, String lessonTitle, String objectives,
                                  String practice, String commonErrors, String summary) { }
}
