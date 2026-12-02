import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminCourse, AdminLesson } from '../../models/admin-formation.models';
import {
  AdminExam, ExamDraft, ExamQuestion, LearningContent, LearningDiagram,
  LearningDiagramTemplate, LearningSection, LearningSectionType
} from '../../models/academy-learning.models';
import { AdminFormationService } from '../../services/admin-formation.service';
import { AcademyLearningDiagramComponent } from '../../components/academy-learning-diagram/academy-learning-diagram.component';
import { AcademyAdminPendingChanges } from '../../guards/academy-admin-unsaved.guard';

@Component({
  selector: 'app-admin-course-learning',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AcademyLearningDiagramComponent],
  templateUrl: './admin-course-learning.component.html',
  styleUrl: './admin-course-learning.component.scss'
})
export class AdminCourseLearningComponent implements OnInit, AcademyAdminPendingChanges {
  readonly tabs = [
    { id: 'sections', label: 'Sections', hint: 'Objectifs et notions' },
    { id: 'resources', label: 'Documentation', hint: 'Liens et PDF' },
    { id: 'diagrams', label: 'Schémas', hint: 'Explications visuelles' },
    { id: 'miniQuiz', label: 'Mini-quiz', hint: 'Vérification formative' },
    { id: 'exam', label: 'Examen & badge', hint: 'Certification formation' }
  ] as const;
  activeTab: typeof this.tabs[number]['id'] = 'sections';
  course: AdminCourse | null = null;
  selectedLesson: AdminLesson | null = null;
  content: LearningContent = this.emptyContent();
  exam: AdminExam | null = null;
  draft: ExamDraft | null = null;
  loading = true;
  examLoading = true;
  busy = false;
  error = '';
  contentLoadError = '';
  examLoadError = '';
  contentLoadStatus: number | null = null;
  examLoadStatus: number | null = null;
  success = '';
  private contentDirty = false;
  private examDirty = false;
  private courseId = 0;
  courseLoadStatus: number | null = null;

  readonly sectionTypes: { value: LearningSectionType; label: string }[] = [
    { value: 'OBJECTIVES', label: 'Objectifs' }, { value: 'CONCEPT', label: 'Concept financier' },
    { value: 'GLOSSARY', label: 'Vocabulaire' }, { value: 'EXAMPLE', label: 'Exemple' }, { value: 'SUMMARY', label: 'Synthèse' }
  ];
  readonly diagramTypes: { value: LearningDiagramTemplate; label: string }[] = [
    { value: 'FLOW', label: 'Flux pédagogique' }, { value: 'CONCEPT', label: 'Carte de concepts' },
    { value: 'CANDLESTICKS', label: 'Lecture de chandeliers' }, { value: 'DRAWDOWN', label: 'Trajectoire et drawdown' }
  ];

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly admin: AdminFormationService
  ) {}

  get hasUnsavedChanges(): boolean {
    return this.contentDirty || this.examDirty;
  }

  get contentHasUnsavedChanges(): boolean {
    return this.contentDirty;
  }

  get activeLoadError(): string { return this.activeTab === 'exam' ? this.examLoadError : this.contentLoadError; }
  get canRetryCurrent(): boolean {
    const status = this.activeTab === 'exam' ? this.examLoadStatus : this.contentLoadStatus;
    return status === 0 || status === 500;
  }

  canDeactivate(): boolean {
    return !this.hasUnsavedChanges || this.confirmDiscard();
  }

  markContentDirty(event?: Event): void {
    const target = event?.target;
    if (target instanceof Element && target.closest('.lesson-select')) return;
    if (!this.loading && this.selectedLesson) this.contentDirty = true;
  }

  markExamDirty(): void {
    if (!this.examLoading && this.draft) this.examDirty = true;
  }

  @HostListener('window:beforeunload', ['$event'])
  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges) { event.preventDefault(); event.returnValue = ''; }
  }

  selectTab(tab: typeof this.tabs[number]['id']): void {
    this.activeTab = tab;
    this.error = '';
    this.success = '';
  }

  onTabKeydown(event: KeyboardEvent): void {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const current = event.currentTarget as HTMLElement;
    const tabButtons = Array.from(current.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? []);
    const currentIndex = tabButtons.indexOf(current as HTMLButtonElement);
    if (currentIndex < 0 || tabButtons.length === 0) return;
    event.preventDefault();
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabButtons.length - 1
      : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabButtons.length) % tabButtons.length;
    const nextTab = this.tabs[nextIndex];
    tabButtons[nextIndex].focus();
    this.selectTab(nextTab.id);
  }

  goBack(): void {
    void this.router.navigate(['/app/admin/formation']);
  }

  retryCurrent(): void {
    this.error = '';
    if (this.activeTab === 'exam') { this.examLoadError = ''; this.loadExam(); }
    else if (this.selectedLesson) this.selectLesson(this.selectedLesson);
    else this.loadCourse();
  }

  ngOnInit(): void {
    const requestedTab = this.route.snapshot.queryParamMap.get('tab');
    if (this.tabs.some(tab => tab.id === requestedTab)) this.activeTab = requestedTab as typeof this.activeTab;
    this.courseId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadCourse();
  }

  selectLesson(lesson: AdminLesson | null): void {
    if (this.contentHasUnsavedChanges && !this.confirmDiscard()) return;
    this.contentDirty = false;
    this.selectedLesson = lesson;
    if (!lesson?.id) {
      this.content = this.emptyContent();
      this.loading = false;
      return;
    }
    this.loading = true;
    this.error = '';
    this.contentLoadError = '';
    this.contentLoadStatus = null;
    this.content = this.emptyContent();
    this.admin.learningContent(lesson.id).subscribe({
      next: value => { this.content = value; this.contentDirty = false; this.loading = false; },
      error: err => { this.contentLoadError = this.errorFor(err, 'leçon'); this.contentLoadStatus = err?.status ?? null; this.loading = false; }
    });
  }

  selectLessonById(rawId: string): void {
    const lesson = this.course?.lessons.find(item => String(item.id) === rawId) ?? null;
    this.selectLesson(lesson);
  }

  addSection(): void { this.content.sections.push({ id: this.id(), title: '', type: 'CONCEPT', body: '' }); this.markContentDirty(); }
  removeSection(section: LearningSection): void {
    this.content.sections = this.content.sections.filter(item => item !== section);
    this.content.miniQuiz = this.content.miniQuiz.filter(question => question.sectionId !== section.id);
    this.markContentDirty();
  }
  addResource(): void { this.content.resources.push({ id: this.id(), title: '', url: '', kind: 'LINK' }); this.markContentDirty(); }
  removeResource(id: string): void { this.content.resources = this.content.resources.filter(resource => resource.id !== id); this.markContentDirty(); }
  addDiagram(): void {
    this.content.diagrams.push({ id: this.id(), title: '', template: 'CONCEPT', nodes: [
      { id: this.id(), label: '', explanation: '' }, { id: this.id(), label: '', explanation: '' }
    ] });
    this.markContentDirty();
  }
  addDiagramNode(diagram: LearningDiagram): void {
    if (diagram.nodes.length < 8) { diagram.nodes.push({ id: this.id(), label: '', explanation: '' }); this.markContentDirty(); }
  }
  removeDiagramNode(diagram: LearningDiagram, id: string): void {
    if (diagram.nodes.length > 2) { diagram.nodes = diagram.nodes.filter(node => node.id !== id); this.markContentDirty(); }
  }
  removeDiagram(id: string): void { this.content.diagrams = this.content.diagrams.filter(diagram => diagram.id !== id); this.markContentDirty(); }
  addMiniQuiz(): void {
    const section = this.content.sections[0];
    if (!section) { this.error = 'Ajoutez d’abord une section à associer au mini-quiz.'; return; }
    this.content.miniQuiz.push({ id: this.id(), sectionId: section.id, question: '', options: ['', ''], correctIndex: 0, explanation: '' });
    this.markContentDirty();
  }
  addMiniOption(question: LearningContent['miniQuiz'][number]): void { if (question.options.length < 6) { question.options.push(''); this.markContentDirty(); } }
  removeMiniOption(question: LearningContent['miniQuiz'][number], index: number): void {
    if (question.options.length > 2) {
      question.options.splice(index, 1);
      if (question.correctIndex >= question.options.length) question.correctIndex = 0;
      this.markContentDirty();
    }
  }
  removeMiniQuiz(id: string): void { this.content.miniQuiz = this.content.miniQuiz.filter(question => question.id !== id); this.markContentDirty(); }

  saveContent(): void {
    if (!this.selectedLesson?.id || this.busy) return;
    this.busy = true; this.error = ''; this.success = '';
    this.admin.saveLearningContent(this.selectedLesson.id, this.content).subscribe({
      next: value => {
        this.content = value;
        this.contentDirty = false;
        this.success = 'Contenu pédagogique enregistré.';
        this.busy = false;
      },
      error: err => { this.error = this.errorFor(err, 'contenu pédagogique'); this.busy = false; }
    });
  }

  loadExam(): void {
    if (!this.course?.id) return;
    this.examLoading = true;
    this.examLoadError = '';
    this.examLoadStatus = null;
    this.admin.courseExam(this.course.id).subscribe({
      next: exam => {
        this.exam = exam;
        this.draft = exam ? {
          passPercent: exam.passPercent, badgeKey: exam.badgeKey, badgeTitle: exam.badgeTitle,
          badgeDescription: exam.badgeDescription, questions: exam.questions.map(question => ({ ...question, options: [...question.options] }))
        } : this.newExamDraft();
        this.examDirty = false;
        this.examLoading = false;
      },
      error: err => { this.examLoadError = this.errorFor(err, 'examen'); this.examLoadStatus = err?.status ?? null; this.examLoading = false; }
    });
  }

  resetExamDraft(): void { this.draft = this.newExamDraft(); this.markExamDirty(); }
  addExamQuestion(): void {
    if (this.draft && this.draft.questions.length < 50) { this.draft.questions.push({ id: this.id(), question: '', options: ['', ''], correctIndex: 0, explanation: '' }); this.markExamDirty(); }
  }
  addExamOption(question: ExamQuestion): void { if (question.options.length < 6) { question.options.push(''); this.markExamDirty(); } }
  removeExamOption(question: ExamQuestion, index: number): void {
    if (question.options.length > 2) {
      question.options.splice(index, 1);
      if (question.correctIndex >= question.options.length) question.correctIndex = 0;
      this.markExamDirty();
    }
  }
  removeExamQuestion(id: string): void { if (this.draft) { this.draft.questions = this.draft.questions.filter(question => question.id !== id); this.markExamDirty(); } }

  saveExam(): void {
    if (!this.course?.id || !this.draft || this.busy) return;
    const problem = this.validateExam(this.draft);
    if (problem) { this.error = problem; this.success = ''; return; }
    this.busy = true; this.error = ''; this.success = '';
    this.admin.saveCourseExam(this.course.id, this.draft).subscribe({
      next: exam => {
        this.exam = exam;
        this.draft = {
          passPercent: exam.passPercent, badgeKey: exam.badgeKey, badgeTitle: exam.badgeTitle,
          badgeDescription: exam.badgeDescription, questions: exam.questions.map(question => ({ ...question, options: [...question.options] }))
        };
        this.examDirty = false;
        this.success = 'Nouvelle version d’examen enregistrée. Les tentatives précédentes restent liées à leur version.';
        this.busy = false;
      },
      error: err => { this.error = this.errorFor(err, 'examen'); this.busy = false; }
    });
  }

  private newExamDraft(): ExamDraft {
    const title = this.course?.title ?? 'Formation';
    return {
      passPercent: 80, badgeKey: `course-${this.course?.id ?? 'new'}-mastery`,
      badgeTitle: `${title} — Maîtrise`, badgeDescription: `Réussite officielle de l’examen final de ${title}.`, questions: []
    };
  }

  private loadCourse(): void {
    this.loading = true;
    this.error = '';
    this.courseLoadStatus = null;
    this.admin.getCourse(this.courseId).subscribe({
      next: course => { this.course = course; this.selectLesson(course.lessons[0] ?? null); this.loadExam(); },
      error: err => {
        this.error = this.errorFor(err, 'formation');
        this.courseLoadStatus = err?.status ?? null;
        this.loading = false;
        this.examLoading = false;
      }
    });
  }

  private emptyContent(): LearningContent { return { sections: [], resources: [], diagrams: [], miniQuiz: [] }; }

  private validateExam(draft: ExamDraft): string | null {
    if (!Number.isInteger(draft.passPercent) || draft.passPercent < 50 || draft.passPercent > 100) return 'Le seuil doit être un nombre entier entre 50 et 100 %.';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+){1,5}$/.test(draft.badgeKey.trim())) return 'La clé du badge doit être un identifiant stable en minuscules, par exemple bases-maitrise.';
    if (!draft.badgeTitle.trim() || !draft.badgeDescription.trim()) return 'Renseignez le nom et la description du badge.';
    if (draft.questions.length < 5) return 'Ajoutez au moins cinq questions à l’examen.';
    for (let i = 0; i < draft.questions.length; i++) {
      const question = draft.questions[i];
      if (!question.question.trim() || question.options.length < 2 || question.options.length > 6
        || question.options.some(option => !option.trim()) || !Number.isInteger(question.correctIndex)
        || question.correctIndex < 0 || question.correctIndex >= question.options.length || !question.explanation.trim()) {
        return 'Complétez les éléments de la question ' + (i + 1) + ' avant de publier.';
      }
    }
    return null;
  }

  private confirmDiscard(): boolean {
    return typeof window === 'undefined' || window.confirm('Des modifications ne sont pas enregistrées. Quitter et les abandonner ?');
  }

  private errorFor(error: { status?: number }, item: string): string {
    switch (error?.status) {
      case 0: return 'Le service Academy est momentanément indisponible. Vérifiez la connexion puis réessayez.';
      case 401: return 'Votre session a expiré. Reconnectez-vous pour continuer.';
      case 403: return 'Accès refusé : cet espace est réservé aux administrateurs.';
      case 404: return `Réponse 404 pour ${item} : l’endpoint F9.6 peut manquer dans l’instance Spring Boot, ou l’identifiant de formation ou de leçon est introuvable. Un contenu ou examen non configuré doit renvoyer un état vide. Vérifiez la version backend et les identifiants.`;
      case 500: return 'Le serveur Academy a rencontré une erreur. Réessayez plus tard ou contactez le support si elle persiste.';
      default: return `Impossible de charger la ${item}. Réessayez ; aucun contenu fictif n’a été affiché.`;
    }
  }

  private id(): string { return globalThis.crypto?.randomUUID?.() ?? `s7-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`; }
}
