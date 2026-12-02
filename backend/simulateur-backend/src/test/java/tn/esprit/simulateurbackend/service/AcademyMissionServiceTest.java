package tn.esprit.simulateurbackend.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;
import tn.esprit.simulateurbackend.dto.AcademyMissionDtos.Submission;
import tn.esprit.simulateurbackend.entity.AcademyMissionAttempt;
import tn.esprit.simulateurbackend.entity.User;
import tn.esprit.simulateurbackend.repository.AcademyMissionAttemptRepository;
import tn.esprit.simulateurbackend.repository.UserRepository;

import java.lang.reflect.Field;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AcademyMissionServiceTest {
    private AcademyMissionAttemptRepository attempts;
    private UserRepository users;
    private AcademyMissionService service;

    @BeforeEach void setUp() throws Exception {
        attempts = mock(AcademyMissionAttemptRepository.class);
        users = mock(UserRepository.class);
        service = new AcademyMissionService(attempts, users);
        User user = new User();
        Field id = User.class.getDeclaredField("id"); id.setAccessible(true); id.set(user, 17L);
        when(users.findByEmailIgnoreCase("learner@example.test")).thenReturn(Optional.of(user));
        when(attempts.findByUser_IdAndClientAttemptId(eq(17L), any())).thenReturn(Optional.empty());
        when(attempts.saveAndFlush(any())).thenAnswer(invocation -> {
            AcademyMissionAttempt row = invocation.getArgument(0);
            Field idField = AcademyMissionAttempt.class.getDeclaredField("id"); idField.setAccessible(true); idField.set(row, 1L);
            return row;
        });
    }

    @Test void protectCapitalScoresRiskAndUnderstandingInsteadOfProfit() {
        Submission result = submit("protect-capital", "{\"decision\":\"BUY\",\"riskPercent\":1,\"stopPrice\":48,\"quantity\":50,\"justification\":\"Le risque maximal est maîtrisé.\",\"stopGuaranteesRisk\":false}");
        assertEquals(100, result.attempt().scorePercent());
        assertTrue(result.attempt().passed());
        assertEquals(5, result.attempt().criteria().size());
        verify(attempts).saveAndFlush(any());
    }

    @Test void noTradeCanPassWithoutInventingSizingPoints() {
        Submission result = submit("protect-capital", "{\"decision\":\"NO_TRADE\",\"riskPercent\":0,\"stopPrice\":0,\"quantity\":0,\"justification\":\"J’attends davantage de clarté.\",\"stopGuaranteesRisk\":false}");
        assertTrue(result.attempt().passed());
        assertEquals(100, result.attempt().scorePercent());
        assertFalse(result.attempt().criteria().stream().filter(c -> c.id().equals("sizing")).findFirst().orElseThrow().applicable());
    }

    @Test void feeTrapChecksEveryNetCalculationAndSelection() {
        Submission result = submit("fee-trap", "{\"netAnswers\":{\"micro-move\":20,\"steady-move\":35,\"wide-move\":32},\"selectedTransactionId\":\"micro-move\",\"justification\":\"Les frais de la petite opération sont élevés.\"}");
        assertFalse(result.attempt().passed());
        assertEquals(20, result.attempt().scorePercent());
    }

    @Test void crashRewardsBestEligiblePortfolioAndRecomputesDrawdown() {
        Submission result = submit("survive-crash", "{\"peakAnswer\":11400,\"drawdownAnswer\":-7.55,\"selectedPortfolioId\":\"balanced\",\"justification\":\"Ce profil respecte mon seuil de risque.\"}");
        assertTrue(result.attempt().passed());
        assertEquals(100, result.attempt().scorePercent());
    }

    @Test void rejectsClientSuppliedScoreAndInvalidInputs() {
        assertThrows(RuntimeException.class, () -> submit("fee-trap", "{\"score\":100}"));
        verify(attempts, never()).saveAndFlush(any());
    }

    @Test void profileStartsAtZeroWithLockedBadgesAndUnevaluatedSkills() {
        when(attempts.findByUser_IdOrderByCompletedAtDescIdDesc(17L)).thenReturn(List.of());
        var profile = service.profile("learner@example.test");
        assertEquals(0, profile.totalXp());
        assertEquals("Explorateur", profile.level().title());
        assertEquals(100, profile.level().xpToNextLevel());
        assertTrue(profile.badges().stream().noneMatch(b -> b.earned() || b.awardedAt() != null));
        assertTrue(profile.competencies().stream().noneMatch(c -> c.evaluated() || c.bestScorePercent() != null));
        assertEquals(3, profile.missions().size());
    }

    @Test void xpAndBadgeAreGrantedOnceFromOfficialSuccessesAndLegacyAttempts() throws Exception {
        Instant first = Instant.parse("2026-01-01T10:00:00Z");
        Instant repeated = Instant.parse("2026-01-04T10:00:00Z");
        when(attempts.findByUser_IdOrderByCompletedAtDescIdDesc(17L)).thenReturn(List.of(
                attempt("protect-capital", 92, true, repeated),
                attempt("protect-capital", 88, true, first),
                attempt("fee-trap", 73, false, Instant.parse("2026-01-02T10:00:00Z"))));
        var profile = service.profile("learner@example.test");
        assertEquals(100, profile.totalXp());
        assertEquals("Apprenti Trader", profile.level().title());
        assertEquals(0, profile.level().progressPercent());
        var riskBadge = profile.badges().stream().filter(b -> b.key().equals("risk-guardian")).findFirst().orElseThrow();
        assertTrue(riskBadge.earned());
        assertEquals(first, riskBadge.awardedAt());
        assertFalse(profile.badges().stream().filter(b -> b.key().equals("cost-analyst")).findFirst().orElseThrow().earned());
        var costs = profile.competencies().stream().filter(c -> c.key().equals("transaction-costs")).findFirst().orElseThrow();
        assertTrue(costs.evaluated());
        assertEquals(73, costs.bestScorePercent());
        assertFalse(costs.missionPassed());
    }

    @Test void allThreeOfficialSuccessesUnlockMasterBadgeAndCapXpAtThreeHundred() throws Exception {
        when(attempts.findByUser_IdOrderByCompletedAtDescIdDesc(17L)).thenReturn(List.of(
                attempt("protect-capital", 100, true, Instant.parse("2026-02-01T00:00:00Z")),
                attempt("fee-trap", 100, true, Instant.parse("2026-02-02T00:00:00Z")),
                attempt("survive-crash", 100, true, Instant.parse("2026-02-03T00:00:00Z")),
                attempt("fee-trap", 100, true, Instant.parse("2026-02-04T00:00:00Z"))));
        var profile = service.profile("learner@example.test");
        assertEquals(300, profile.totalXp());
        assertEquals("Stratège Academy", profile.level().title());
        assertEquals(100, profile.level().progressPercent());
        var master = profile.badges().stream().filter(b -> b.key().equals("academy-mission-master")).findFirst().orElseThrow();
        assertTrue(master.earned());
        assertEquals(4, profile.badges().stream().filter(b -> b.earned()).count());
        assertEquals(Instant.parse("2026-02-03T00:00:00Z"), master.awardedAt());
    }

    @Test void profileAndMissionSubmissionRequireAnAuthenticatedUserAndKnownMission() {
        when(users.findByEmailIgnoreCase("missing@example.test")).thenReturn(Optional.empty());
        assertThrows(RuntimeException.class, () -> service.profile("missing@example.test"));
        assertThrows(RuntimeException.class, () -> service.submit("learner@example.test", "bad-id", UUID.randomUUID(), JsonMapper.builder().build().readTree("{}")));
        verify(attempts, never()).saveAndFlush(any());
    }

    @Test void profileRowsAreAlwaysLoadedUsingTheAuthenticatedAccountsUserId() throws Exception {
        User secondUser = new User();
        Field id = User.class.getDeclaredField("id"); id.setAccessible(true); id.set(secondUser, 18L);
        when(users.findByEmailIgnoreCase("second@example.test")).thenReturn(Optional.of(secondUser));
        when(attempts.findByUser_IdOrderByCompletedAtDescIdDesc(18L)).thenReturn(List.of());
        assertEquals(0, service.profile("second@example.test").totalXp());
        verify(attempts).findByUser_IdOrderByCompletedAtDescIdDesc(18L);
        verify(attempts, never()).findByUser_IdOrderByCompletedAtDescIdDesc(17L);
    }

    private static AcademyMissionAttempt attempt(String mission, int score, boolean passed, Instant completedAt) throws Exception {
        AcademyMissionAttempt row = new AcademyMissionAttempt();
        row.setMissionId(mission); row.setScorePercent(score); row.setPassed(passed);
        Field field = AcademyMissionAttempt.class.getDeclaredField("completedAt"); field.setAccessible(true); field.set(row, completedAt);
        return row;
    }

    private Submission submit(String mission, String answers) {
        return service.submit("learner@example.test", mission, UUID.randomUUID(), JsonMapper.builder().build().readTree(answers));
    }
}
