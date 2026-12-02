package tn.esprit.simulateurbackend.controller;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import tn.esprit.simulateurbackend.dto.AcademyLearningDtos.*;
import tn.esprit.simulateurbackend.service.AcademyCertificationService;
import tn.esprit.simulateurbackend.service.AcademyLearningContentService;

@RestController
@RequestMapping("/api/admin/formation")
public class AdminAcademyLearningController {
    private final AcademyLearningContentService learning;
    private final AcademyCertificationService certification;
    public AdminAcademyLearningController(AcademyLearningContentService learning, AcademyCertificationService certification) {
        this.learning = learning; this.certification = certification;
    }
    @GetMapping("/lessons/{lessonId}/learning-content")
    public LearningContent getLearningContent(@PathVariable Long lessonId) { return learning.adminContent(lessonId); }
    @PutMapping("/lessons/{lessonId}/learning-content")
    public LearningContent saveLearningContent(@PathVariable Long lessonId, @RequestBody LearningContent content) { return learning.save(lessonId, content); }
    @GetMapping("/courses/{courseId}/exam")
    public ResponseEntity<AdminExam> getExam(@PathVariable Long courseId) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(certification.adminExam(courseId));
    }
    @PutMapping("/courses/{courseId}/exam")
    public AdminExam saveExam(@PathVariable Long courseId, @RequestBody ExamDraft draft) { return certification.saveExam(courseId, draft); }
}
