package tn.esprit.simulateurbackend.dto;

import tn.esprit.simulateurbackend.dto.AcademyLearningDtos.StudentLearningContent;
import java.util.List;

public record FormationLessonResponse(

        Long id,

        Long courseId,

        String courseTitle,

        String title,

        String content,

        int durationMinutes,

        String videoUrl,

        boolean completed,

        Integer bestScorePercent,

        Long previousLessonId,

        Long nextLessonId,

        List<FormationQuizQuestionResponse> quiz,

        StudentLearningContent learningContent

) {
}
