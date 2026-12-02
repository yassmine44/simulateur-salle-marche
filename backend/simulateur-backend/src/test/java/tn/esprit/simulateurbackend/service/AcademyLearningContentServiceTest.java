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
import tn.esprit.simulateurbackend.entity.Course;
import tn.esprit.simulateurbackend.entity.Lesson;
import tn.esprit.simulateurbackend.entity.LessonLearningContent;
import tn.esprit.simulateurbackend.repository.LessonLearningContentRepository;
import tn.esprit.simulateurbackend.repository.LessonRepository;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AcademyLearningContentServiceTest {
    @Mock LessonLearningContentRepository content;
    @Mock LessonRepository lessons;
    AcademyLearningContentService service;
    Lesson lesson;
    @BeforeEach void setup() { service = new AcademyLearningContentService(content, lessons); lesson = mock(Lesson.class); when(lesson.getCourse()).thenReturn(mock(Course.class)); when(lesson.getCourse().isPublished()).thenReturn(true); when(lessons.findById(8L)).thenReturn(Optional.of(lesson)); }

    @Test void studentReceivesSectionsAndDiagramButNoMiniQuizAnswerKey() {
        LearningContent value = content();
        when(content.findByLessonId(8L)).thenReturn(Optional.of(new LessonLearningContent(8L, json(value))));
        StudentLearningContent student = service.studentContent(8L);
        assertEquals(1, student.sections().size()); assertEquals(1, student.diagrams().size());
        assertFalse(student.miniQuiz().get(0).toString().contains("correctIndex"));
        assertFalse(student.miniQuiz().get(0).toString().contains("explanation"));
    }

    @Test void adminGetsEmptyContentWhenLessonHasNoEnrichmentRow() {
        LearningContent result = service.adminContent(8L);
        assertNotNull(result);
        assertTrue(result.sections().isEmpty());
        assertTrue(result.resources().isEmpty());
        assertTrue(result.diagrams().isEmpty());
        assertTrue(result.miniQuiz().isEmpty());
    }

    @Test void serverReturnsMiniQuizFeedbackAndCoachContextNeverIncludesAnswerKey() {
        LearningContent value = content();
        when(content.findByLessonId(8L)).thenReturn(Optional.of(new LessonLearningContent(8L, json(value))));
        MiniQuizResult result = service.answerMiniQuiz("student@example.test", 8L, "mini-1", 1);
        assertTrue(result.correct()); assertEquals("risk", result.sectionId());
        String coach = service.coachSections(8L);
        assertTrue(coach.contains("Le stop définit une sortie.")); assertFalse(coach.contains("secret-correction"));
    }

    @Test void rejectsUnsafeResourcesAndUnknownDiagramTemplates() {
        LearningContent unsafe = new LearningContent(List.of(), List.of(new LearningResource("r", "PDF", "javascript:alert(1)", "PDF")), List.of(), List.of());
        assertThrows(ResponseStatusException.class, () -> service.save(8L, unsafe));
        LearningContent badDiagram = new LearningContent(List.of(), List.of(), List.of(new LearningDiagram("d", "D", "RAW_SVG", List.of(new DiagramNode("1", "A", "A"), new DiagramNode("2", "B", "B")))), List.of());
        assertThrows(ResponseStatusException.class, () -> service.save(8L, badDiagram));
        verify(content, never()).save(any());
    }

    private LearningContent content() { return new LearningContent(List.of(new LearningSection("risk", "Risque", "CONCEPT", "Le stop définit une sortie.")), List.of(), List.of(new LearningDiagram("d", "Risque", "FLOW", List.of(new DiagramNode("a", "Entrée", "Définir le risque."), new DiagramNode("b", "Sortie", "Mesurer la perte.")))), List.of(new MiniQuizQuestion("mini-1", "risk", "Question?", List.of("Non", "Oui"), 1, "secret-correction"))); }
    private String json(Object value) { return tools.jackson.databind.json.JsonMapper.builder().build().writeValueAsString(value); }
}
