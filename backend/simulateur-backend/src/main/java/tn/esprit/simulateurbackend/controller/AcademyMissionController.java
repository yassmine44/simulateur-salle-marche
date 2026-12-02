package tn.esprit.simulateurbackend.controller;

import tools.jackson.databind.JsonNode;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.simulateurbackend.dto.AcademyMissionDtos.*;
import tn.esprit.simulateurbackend.service.AcademyMissionService;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/academy/missions")
public class AcademyMissionController {
    private final AcademyMissionService service;
    public AcademyMissionController(AcademyMissionService service) { this.service = service; }

    @PostMapping("/{missionId}/attempts")
    public ResponseEntity<Submission> submit(@PathVariable String missionId, @RequestBody JsonNode body, Authentication auth) {
        if (body == null || !body.isObject() || body.size() != 2 || !body.has("clientAttemptId") || !body.has("answers"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Envoyez uniquement clientAttemptId et answers.");
        JsonNode id = body.get("clientAttemptId");
        if (!id.isTextual()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "clientAttemptId doit être un UUID.");
        try { return ResponseEntity.ok(service.submit(auth.getName(), missionId, UUID.fromString(id.asText()), body.get("answers"))); }
        catch (IllegalArgumentException ex) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "clientAttemptId invalide."); }
    }

    @GetMapping("/attempts")
    public List<Attempt> history(Authentication auth) { return service.history(auth.getName()); }

    @GetMapping("/summary")
    public List<Summary> summary(Authentication auth) { return service.summaries(auth.getName()); }

    @GetMapping("/progress")
    public Progress progress(Authentication auth) { return service.progress(auth.getName()); }

    @GetMapping("/profile")
    public AcademyProfile profile(Authentication auth) { return service.profile(auth.getName()); }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<String> duplicateRace() { return ResponseEntity.status(HttpStatus.CONFLICT).body("Cette tentative a déjà été enregistrée. Rechargez l’historique."); }
}
