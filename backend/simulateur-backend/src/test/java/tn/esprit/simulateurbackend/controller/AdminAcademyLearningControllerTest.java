package tn.esprit.simulateurbackend.controller;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import tn.esprit.simulateurbackend.service.AcademyCertificationService;
import tn.esprit.simulateurbackend.service.AcademyLearningContentService;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AdminAcademyLearningControllerTest {
    private final AcademyLearningContentService learning = mock(AcademyLearningContentService.class);
    private final AcademyCertificationService certification = mock(AcademyCertificationService.class);
    private final AdminAcademyLearningController controller =
            new AdminAcademyLearningController(learning, certification);

    @Test
    void mapsTheAdminLearningEndpointsAtTheFrontendBasePath() throws Exception {
        assertEquals("/api/admin/formation", AdminAcademyLearningController.class
                .getAnnotation(RequestMapping.class).value()[0]);
        assertEquals("/lessons/{lessonId}/learning-content", AdminAcademyLearningController.class
                .getMethod("getLearningContent", Long.class).getAnnotation(GetMapping.class).value()[0]);
        assertEquals("/courses/{courseId}/exam", AdminAcademyLearningController.class
                .getMethod("getExam", Long.class).getAnnotation(GetMapping.class).value()[0]);
    }

    @Test
    void unconfiguredExamIsAnExplicitSuccessfulEmptyResponse() {
        when(certification.adminExam(1L)).thenReturn(null);

        var response = controller.getExam(1L);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(MediaType.APPLICATION_JSON, response.getHeaders().getContentType());
        assertNull(response.getBody());
    }
}
