import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ExamAnswer, ExamAttempt, StudentExam } from '../../models/academy-learning.models';
import { AchievementDialogComponent, CertificationCelebration } from '../../components/achievement-dialog/achievement-dialog.component';
import { FormationService } from '../../services/formation.service';

@Component({
  selector: 'app-course-exam', standalone: true,
  imports: [CommonModule, RouterLink, AchievementDialogComponent],
  templateUrl: './course-exam.component.html', styleUrl: './course-exam.component.scss'
})
export class CourseExamComponent implements OnInit {
  exam: StudentExam | null = null;
  history: ExamAttempt[] = [];
  attempt: ExamAttempt | null = null;
  celebration: CertificationCelebration | null = null;
  selected: Record<string, number | null> = {};
  questionIndex = 0;
  loading = true; busy = false; error = ''; pendingRequestId: string | null = null;
  courseId = 0;
  constructor(private readonly route: ActivatedRoute, private readonly service: FormationService) {}
  ngOnInit(): void {
    this.courseId = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(this.courseId) || this.courseId <= 0) { this.error = 'Formation introuvable.'; this.loading = false; return; }
    this.load();
  }
  load(): void {
    this.loading = true; this.error = '';
    forkJoin({ exam: this.service.getFinalExam(this.courseId), history: this.service.finalExamHistory(this.courseId) }).subscribe({
      next: result => { this.exam = result.exam; this.history = result.history; this.loading = false; this.resetForm(); },
      error: err => { this.error = err?.status === 404 ? 'Aucun examen final n’est encore configuré pour cette formation.' : err?.status === 403 ? 'Termine toutes les leçons avant d’accéder aux questions de l’examen.' : 'L’examen final est momentanément indisponible.'; this.loading = false; }
    });
  }
  get currentQuestion() { return this.exam?.questions[this.questionIndex] ?? null; }
  get answeredCount(): number { return this.exam?.questions.filter(q => this.selected[q.id] !== null && this.selected[q.id] !== undefined).length ?? 0; }
  get allAnswered(): boolean { return !!this.exam?.questions.length && this.answeredCount === this.exam.questions.length; }
  select(questionId: string, index: number): void { this.selected[questionId] = index; this.pendingRequestId = null; }
  previous(): void { if (this.questionIndex > 0) this.questionIndex--; }
  next(): void { if (this.exam && this.questionIndex < this.exam.questions.length - 1) this.questionIndex++; }
  submit(): void {
    if (!this.exam?.eligible || !this.allAnswered || this.busy) return;
    this.busy = true; this.error = '';
    const answers: ExamAnswer[] = this.exam.questions.map(q => ({ questionId: q.id, selectedIndex: this.selected[q.id]! }));
    this.pendingRequestId ??= this.newId();
    this.service.submitFinalExam(this.courseId, this.pendingRequestId, this.exam.version, answers).subscribe({
      next: attempt => {
        this.attempt = attempt; this.busy = false; this.pendingRequestId = null;
        if (attempt.newlyAwarded && attempt.badge) this.celebration = { courseTitle: attempt.courseTitle, scorePercent: attempt.scorePercent, badge: attempt.badge };
        this.service.finalExamHistory(this.courseId).subscribe({ next: history => this.history = history });
      },
      error: err => { this.error = err?.error?.detail ?? err?.error?.message ?? (err?.status === 0 ? 'Connexion interrompue. Réessaie avec les mêmes réponses pour récupérer le résultat sans créer de doublon.' : 'La correction du serveur a échoué. Aucun résultat ni badge ne sera annoncé.'); this.busy = false; }
    });
  }
  retry(): void { this.attempt = null; this.celebration = null; this.resetForm(); }
  closeCelebration(): void { this.celebration = null; }
  private resetForm(): void { this.questionIndex = 0; this.selected = {}; this.pendingRequestId = null; for (const q of this.exam?.questions ?? []) this.selected[q.id] = null; }
  private newId(): string { return globalThis.crypto?.randomUUID?.() ?? 's7-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10); }
}
