package tn.esprit.simulateurbackend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record AcademyCoachRequest(
        Long lessonId,
        @NotBlank @Size(max = 1000) String question,
        @Size(max = 8) List<@Valid ConversationTurn> recentTurns
) {
    public record ConversationTurn(
            @NotBlank @Pattern(regexp = "user|assistant") String role,
            @NotBlank @Size(max = 800) String content
    ) {}
}
