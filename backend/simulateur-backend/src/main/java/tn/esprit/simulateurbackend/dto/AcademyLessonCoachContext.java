package tn.esprit.simulateurbackend.dto;

import tn.esprit.simulateurbackend.entity.CourseLevel;

public record AcademyLessonCoachContext(
        Long lessonId,
        String lessonTitle,
        Long courseId,
        String courseTitle,
        CourseLevel courseLevel,
        String category,
        String lessonContent
) {}
