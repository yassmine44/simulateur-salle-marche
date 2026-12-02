package tn.esprit.simulateurbackend.controller;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import tn.esprit.simulateurbackend.dto.AcademyLearningDtos.*;
import tn.esprit.simulateurbackend.service.AcademyCertificationService;
import tn.esprit.simulateurbackend.service.AcademyLearningContentService;
import java.util.List;

@RestController
@RequestMapping("/api/formation")
public class AcademyCertificationController {
    private final AcademyCertificationService certification;
    private final AcademyLearningContentService learning;
    public AcademyCertificationController(AcademyCertificationService certification, AcademyLearningContentService learning) {
        this.certification = certification; this.learning = learning;
    }
    @GetMapping("/courses/{courseId}/exam")
    public StudentExam getExam(@PathVariable Long courseId, Authentication auth) { return certification.studentExam(auth.getName(), courseId); }
    @PostMapping("/courses/{courseId}/exam/attempts")
    public ExamAttempt submit(@PathVariable Long courseId, @RequestBody ExamSubmission request, Authentication auth) { return certification.submit(auth.getName(), courseId, request); }
    @GetMapping("/courses/{courseId}/exam/attempts")
    public List<ExamAttempt> history(@PathVariable Long courseId, Authentication auth) { return certification.history(auth.getName(), courseId); }
    @GetMapping("/certifications/badges")
    public List<CourseBadge> badges(Authentication auth) { return certification.badges(auth.getName()); }
    @PostMapping("/lessons/{lessonId}/mini-quiz/{questionId}")
    public MiniQuizResult answerMiniQuiz(@PathVariable Long lessonId, @PathVariable String questionId,
                                         @RequestBody MiniQuizAnswer answer, Authentication auth) {
        return learning.answerMiniQuiz(auth.getName(), lessonId, questionId, answer.selectedIndex());
    }
}
