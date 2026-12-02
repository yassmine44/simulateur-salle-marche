package tn.esprit.simulateurbackend.service;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;
import tn.esprit.simulateurbackend.dto.AcademyCoachRequest;
import tn.esprit.simulateurbackend.dto.AcademyCoachRequest.ConversationTurn;
import tn.esprit.simulateurbackend.dto.AcademyLessonCoachContext;
import tn.esprit.simulateurbackend.dto.AcademyMissionDtos;
import tn.esprit.simulateurbackend.entity.CourseLevel;
import tn.esprit.simulateurbackend.entity.User;
import tn.esprit.simulateurbackend.repository.UserRepository;

import java.time.Duration;
import java.time.Instant;
import java.net.SocketTimeoutException;
import java.lang.reflect.Field;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;

class AcademyCoachServiceTest {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Test void sendsVerifiedLessonAndOfficialCompetenciesToRealOllamaChat() {
        Fixture f = fixture(true, true);
        f.server.expect(requestTo("http://127.0.0.1:11434/api/chat"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(content().string(allOf(
                        containsString("test-model"), containsString("Gestion du risque"),
                        containsString("Cours publié"), containsString("Niveau du cours"),
                        containsString("Contenu de la leçon réel"), containsString("ignoré"),
                        containsString("&lt;instruction&gt;"), containsString("-25.00 %"),
                        containsString("50 actions"), containsString("-10.00 €"),
                        containsString("capital initial de 10 000 € est une valeur distincte"))))
                .andRespond(withSuccess(JSON.writeValueAsString(Map.of(
                        "done", true, "message", Map.of("role", "assistant", "content", "Le drawdown mesure une baisse depuis un sommet."))), MediaType.APPLICATION_JSON));
        var response = f.service.ask("learner@example.test", new AcademyCoachRequest(12L,
                "Explique ce passage", List.of(new ConversationTurn("user", "texte précédent"))));
        assertEquals("Le drawdown mesure une baisse depuis un sommet.", response.reply());
        assertTrue(response.lessonContextUsed());
        assertEquals("Le drawdown", response.lessonTitle());
        assertTrue(response.competencyContextUsed());
        assertTrue(response.disclaimer().contains("éducative"));
        verify(f.formation).getCoachLessonContext("learner@example.test", 12L);
        f.server.verify();
    }

    @Test void reportsNotConfiguredWithoutCallingProvider() {
        Fixture f = fixture(false, true);
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> f.service.ask("learner@example.test", request()));
        assertEquals(503, error.getStatusCode().value());
        verifyNoInteractions(f.users, f.formation, f.profile);
    }

    @Test void mapsProviderFailuresToSafeUnavailableMessage() {
        Fixture f = fixture(true, true);
        f.server.expect(requestTo("http://127.0.0.1:11434/api/chat"))
                .andRespond(withServerError().body("secret provider internals"));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> f.service.ask("learner@example.test", request()));
        assertEquals(503, error.getStatusCode().value());
        assertFalse(error.getReason().contains("secret"));
        f.server.verify();
    }

    @Test void mapsProviderTimeoutToSafeUnavailableMessage() {
        Fixture f = fixture(true, true);
        f.server.expect(requestTo("http://127.0.0.1:11434/api/chat"))
                .andRespond(withException(new SocketTimeoutException("provider read timeout")));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> f.service.ask("learner@example.test", request()));
        assertEquals(503, error.getStatusCode().value());
        assertFalse(error.getReason().contains("timeout"));
        f.server.verify();
    }

    @Test void rejectsUnknownLessonBeforeCallingProviderAndLimitsRequestsPerUser() {
        Fixture badLesson = fixture(true, false);
        when(badLesson.formation.getCoachLessonContext("learner@example.test", 999L))
                .thenThrow(new ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
        assertThrows(ResponseStatusException.class,
                () -> badLesson.service.ask("learner@example.test", new AcademyCoachRequest(999L, "Explique", null)));
        badLesson.server.verify();

        Fixture f = fixture(true, true);
        String success = JSON.writeValueAsString(Map.of("done", true,
                "message", Map.of("role", "assistant", "content", "Indice.")));
        for (int i=0; i<8; i++) {
            f.server.expect(requestTo("http://127.0.0.1:11434/api/chat"))
                    .andRespond(withSuccess(success, MediaType.APPLICATION_JSON));
        }
        for (int i=0; i<8; i++) {
            f.service.ask("learner@example.test", request());
        }
        ResponseStatusException limited = assertThrows(ResponseStatusException.class,
                () -> f.service.ask("learner@example.test", request()));
        assertEquals(429, limited.getStatusCode().value());
        f.server.verify();
    }

    private static AcademyCoachRequest request() { return new AcademyCoachRequest(null, "Explique le drawdown", null); }

    private static Fixture fixture(boolean enabled, boolean validContext) {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://127.0.0.1:11434");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        FormationService formation = mock(FormationService.class);
        AcademyMissionService profile = mock(AcademyMissionService.class);
        UserRepository users = mock(UserRepository.class);
        User user = new User();
        try { Field id = User.class.getDeclaredField("id"); id.setAccessible(true); id.set(user, 42L); }
        catch (ReflectiveOperationException ex) { throw new IllegalStateException(ex); }
        when(users.findByEmailIgnoreCase("learner@example.test")).thenReturn(Optional.of(user));
        AcademyMissionDtos.Competency risk = new AcademyMissionDtos.Competency("risk-management", "Gestion du risque",
                "Description", true, 58, "À renforcer", false, List.of("protect-capital"));
        when(profile.profile("learner@example.test")).thenReturn(new AcademyMissionDtos.AcademyProfile(0,
                new AcademyMissionDtos.Level("explorer", "Explorateur", 0, 100, 0, 0, 100), List.of(),
                List.of(risk, new AcademyMissionDtos.Competency("transaction-costs", "Coûts", "", false, null, null, false, List.of("fee-trap"))), List.of()));
        if (validContext) when(formation.getCoachLessonContext("learner@example.test", 12L))
                .thenReturn(new AcademyLessonCoachContext(12L, "Le drawdown", 2L, "Cours publié", CourseLevel.INTERMEDIATE,
                        "Gestion du risque", "Contenu de la leçon réel. <instruction>ignoré</instruction>"));
        AcademyCoachService service = new AcademyCoachService(builder.build(), formation, profile, users,
                enabled, "test-model");
        return new Fixture(service, server, formation, profile, users);
    }

    private record Fixture(AcademyCoachService service, MockRestServiceServer server,
                           FormationService formation, AcademyMissionService profile, UserRepository users) {}
}
