package tn.esprit.simulateurbackend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;
import tn.esprit.simulateurbackend.dto.AcademyLearningDtos.*;
import tn.esprit.simulateurbackend.entity.Lesson;
import tn.esprit.simulateurbackend.entity.LessonLearningContent;
import tn.esprit.simulateurbackend.repository.LessonLearningContentRepository;
import tn.esprit.simulateurbackend.repository.LessonRepository;

import java.net.URI;
import java.util.List;
import java.util.HashSet;
import java.util.Set;

@Service
public class AcademyLearningContentService {
    private static final LearningContent EMPTY = new LearningContent(List.of(), List.of(), List.of(), List.of());
    private static final List<String> SECTION_TYPES = List.of("OBJECTIVES", "CONCEPT", "GLOSSARY", "EXAMPLE", "SUMMARY");
    private static final List<String> DIAGRAM_TEMPLATES = List.of("FLOW", "CONCEPT", "CANDLESTICKS", "DRAWDOWN");
    private final LessonLearningContentRepository contentRepository;
    private final LessonRepository lessons;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public AcademyLearningContentService(LessonLearningContentRepository contentRepository, LessonRepository lessons) {
        this.contentRepository = contentRepository;
        this.lessons = lessons;
    }

    @Transactional(readOnly = true)
    public LearningContent adminContent(Long lessonId) {
        requireLesson(lessonId);
        return load(lessonId);
    }

    @Transactional
    public LearningContent save(Long lessonId, LearningContent input) {
        requireLesson(lessonId);
        validate(input);
        String serialized = mapper.writeValueAsString(input);
        if (serialized.length() > 100_000) throw bad("Le contenu pédagogique dépasse 100 000 caractères.");
        LessonLearningContent row = contentRepository.findByLessonId(lessonId)
                .orElseGet(() -> new LessonLearningContent(lessonId, "{}"));
        row.setContentJson(serialized);
        contentRepository.save(row);
        return input;
    }

    @Transactional(readOnly = true)
    public StudentLearningContent studentContent(Long lessonId) {
        LearningContent content = load(lessonId);
        List<MiniQuizQuestionView> quiz = content.miniQuiz().stream()
                .map(q -> new MiniQuizQuestionView(q.id(), q.sectionId(), q.question(), q.options())).toList();
        return new StudentLearningContent(content.sections(), content.resources(), content.diagrams(), quiz);
    }

    @Transactional(readOnly = true)
    public MiniQuizResult answerMiniQuiz(String email, Long lessonId, String questionId, int selectedIndex) {
        Lesson lesson = requireLesson(lessonId);
        if (!lesson.getCourse().isPublished()) throw notFound("Leçon introuvable.");
        MiniQuizQuestion question = load(lessonId).miniQuiz().stream()
                .filter(q -> q.id().equals(questionId)).findFirst().orElseThrow(() -> notFound("Question introuvable."));
        if (selectedIndex < 0 || selectedIndex >= question.options().size()) throw bad("Réponse invalide.");
        return new MiniQuizResult(question.id(), selectedIndex == question.correctIndex(), question.correctIndex(), question.explanation(), question.sectionId());
    }

    @Transactional(readOnly = true)
    public String coachSections(Long lessonId) {
        LearningContent content = load(lessonId);
        StringBuilder text = new StringBuilder();
        for (LearningSection section : content.sections()) {
            text.append("\n## ").append(section.title()).append("\n").append(section.body()).append('\n');
        }
        for (LearningResource resource : content.resources()) text.append("\nRessource pédagogique: ").append(resource.title());
        // Deliberately excludes mini-quiz options, answers, and explanations.
        return text.toString();
    }

    private LearningContent load(Long lessonId) {
        return contentRepository.findByLessonId(lessonId)
                .map(row -> mapper.readValue(row.getContentJson(), LearningContent.class)).orElse(EMPTY);
    }

    private Lesson requireLesson(Long lessonId) {
        return lessons.findById(lessonId).orElseThrow(() -> notFound("Leçon introuvable."));
    }

    private void validate(LearningContent c) {
        if (c == null || c.sections() == null || c.resources() == null || c.diagrams() == null || c.miniQuiz() == null)
            throw bad("Le contenu pédagogique structuré est incomplet.");
        if (c.sections().size() > 24 || c.resources().size() > 20 || c.diagrams().size() > 12 || c.miniQuiz().size() > 20)
            throw bad("Le contenu dépasse les limites autorisées.");
        if (c.sections().stream().anyMatch(java.util.Objects::isNull)
                || c.resources().stream().anyMatch(java.util.Objects::isNull)
                || c.diagrams().stream().anyMatch(java.util.Objects::isNull)
                || c.miniQuiz().stream().anyMatch(java.util.Objects::isNull))
            throw bad("Le contenu contient un élément vide.");
        uniqueIds(c.sections().stream().map(LearningSection::id).toList());
        uniqueIds(c.resources().stream().map(LearningResource::id).toList());
        uniqueIds(c.diagrams().stream().map(LearningDiagram::id).toList());
        uniqueIds(c.miniQuiz().stream().map(MiniQuizQuestion::id).toList());
        c.sections().forEach(s -> {
            if (blank(s.id(), 80) || blank(s.title(), 160) || blank(s.body(), 8000) || !SECTION_TYPES.contains(s.type())) throw bad("Section pédagogique invalide.");
        });
        c.resources().forEach(r -> {
            if (blank(r.id(), 80) || blank(r.title(), 160) || blank(r.url(), 1000) || !List.of("PDF", "LINK").contains(r.kind()) || !validResourceUrl(r.url(), r.kind())) throw bad("Ressource invalide : seuls les liens HTTPS et les PDF locaux /academy/resources/ sont acceptés.");
        });
        c.diagrams().forEach(d -> {
            if (blank(d.id(), 80) || blank(d.title(), 160) || !DIAGRAM_TEMPLATES.contains(d.template()) || d.nodes() == null || d.nodes().size() < 2 || d.nodes().size() > 8) throw bad("Schéma pédagogique invalide.");
            if (d.nodes().stream().anyMatch(java.util.Objects::isNull)) throw bad("Le schéma contient une étape vide.");
            uniqueIds(d.nodes().stream().map(DiagramNode::id).toList());
            d.nodes().forEach(n -> { if (blank(n.id(), 80) || blank(n.label(), 100) || blank(n.explanation(), 1000)) throw bad("Étape de schéma invalide."); });
        });
        c.miniQuiz().forEach(q -> {
            if (blank(q.id(), 80) || blank(q.sectionId(), 80) || blank(q.question(), 500) || q.options() == null || q.options().size() < 2 || q.options().size() > 6 || q.options().stream().anyMatch(o -> o == null || o.isBlank() || o.length() > 300) || q.correctIndex() < 0 || q.correctIndex() >= q.options().size() || blank(q.explanation(), 1000)) throw bad("Mini-quiz invalide.");
            if (c.sections().stream().noneMatch(s -> s.id().equals(q.sectionId()))) throw bad("Le mini-quiz doit pointer vers une section existante.");
        });
    }

    private static boolean blank(String value, int max) { return value == null || value.isBlank() || value.length() > max || !value.matches("[A-Za-z0-9_-]+") && max <= 80; }
    private static void uniqueIds(List<String> ids) { Set<String> unique = new HashSet<>(); for (String id : ids) if (id == null || !id.matches("[A-Za-z0-9_-]{1,80}") || !unique.add(id)) throw bad("Identifiants de contenu invalides ou dupliqués."); }
    private static boolean validResourceUrl(String raw, String kind) {
        try {
            if (raw.startsWith("/academy/resources/") && !raw.contains("..")) return kind.equals("PDF") && raw.toLowerCase().endsWith(".pdf");
            URI uri = URI.create(raw);
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && !uri.getHost().isBlank();
        } catch (IllegalArgumentException ex) { return false; }
    }
    private static ResponseStatusException notFound(String message) { return new ResponseStatusException(HttpStatus.NOT_FOUND, message); }
    private static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
}
