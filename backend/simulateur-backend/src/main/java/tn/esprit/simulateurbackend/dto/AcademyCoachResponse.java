package tn.esprit.simulateurbackend.dto;

public record AcademyCoachResponse(
        String reply,
        boolean lessonContextUsed,
        String lessonTitle,
        boolean competencyContextUsed,
        String disclaimer
) {}
