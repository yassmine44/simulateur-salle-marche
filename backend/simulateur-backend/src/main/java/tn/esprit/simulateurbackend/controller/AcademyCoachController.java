package tn.esprit.simulateurbackend.controller;

import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.simulateurbackend.dto.AcademyCoachRequest;
import tn.esprit.simulateurbackend.dto.AcademyCoachResponse;
import tn.esprit.simulateurbackend.service.AcademyCoachService;

@RestController
@RequestMapping("/api/academy/coach")
public class AcademyCoachController {
    private final AcademyCoachService coach;
    public AcademyCoachController(AcademyCoachService coach) { this.coach = coach; }

    @PostMapping("/chat")
    public AcademyCoachResponse chat(@Valid @RequestBody AcademyCoachRequest request,
                                     Authentication authentication) {
        return coach.ask(authentication.getName(), request);
    }
}
