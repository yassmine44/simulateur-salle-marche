package tn.esprit.simulateurbackend.dto;

import tools.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.List;

public final class AcademyMissionDtos {
    private AcademyMissionDtos() {}
    public record Criterion(String id, String label, String competencyId, boolean applicable,
                            boolean passed, int weight, String explanation) {}
    public record Attempt(long id, String clientAttemptId, String missionId, String scenarioVersion,
                          Instant completedAt, int scorePercent, boolean passed,
                          JsonNode answers, List<Criterion> criteria) {}
    public record Submission(Attempt attempt, boolean replayed) {}
    public record Summary(String missionId, String title, String scenarioVersion, long attemptCount,
                          Integer bestScorePercent, Integer lastScorePercent, Boolean lastPassed,
                          Instant lastCompletedAt, List<String> competencies, boolean everPassed) {}
    public record Progress(int availableMissionCount, long attemptedMissionCount,
                           long passedMissionCount, long totalAttempts, int completionPercent) {}
    public record Level(String key, String title, int minimumXp, Integer nextLevelXp,
                        int progressPercent, int xpWithinLevel, int xpToNextLevel) {}
    public record Badge(String key, String title, String description, String condition,
                        boolean earned, Instant awardedAt) {}
    public record Competency(String key, String title, String description, boolean evaluated,
                             Integer bestScorePercent, String masteryLevel, boolean missionPassed,
                             List<String> linkedMissionIds) {}
    public record AcademyProfile(int totalXp, Level level, List<Badge> badges,
                                 List<Competency> competencies, List<Summary> missions) {}
}
