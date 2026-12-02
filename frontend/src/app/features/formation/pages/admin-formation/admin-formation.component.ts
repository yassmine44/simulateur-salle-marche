import { Component, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import {
  AdminCourse,
  AdminLesson,
  AdminQuizQuestion
} from '../../models/admin-formation.models';

import {
  COURSE_LEVEL_LABELS,
  CourseLevel,
  LessonBlock,
  parseLessonContent,
  youtubeVideoId
} from '../../models/formation.models';

import { AdminFormationService }
  from '../../services/admin-formation.service';
import { AcademyAdminPendingChanges } from '../../guards/academy-admin-unsaved.guard';


const MAX_OPTIONS = 6;

const MIN_OPTIONS = 2;


@Component({
  selector: 'app-admin-formation',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './admin-formation.component.html',
  styleUrl: './admin-formation.component.scss'
})
export class AdminFormationComponent implements OnInit, AcademyAdminPendingChanges {

  editorTab: 'information' | 'lessons' | 'interactive' | 'certification' = 'information';

  typeFilter: CourseLevel | 'ALL' = 'ALL';

  statusFilter: 'ALL' | 'PUBLISHED' | 'DRAFT' = 'ALL';

  categoryFilter = '';

  searchQuery = '';

  previewLessonContent = false;

  private readonly adminService =
    inject(AdminFormationService);
  private readonly router = inject(Router);

  readonly levelLabels = COURSE_LEVEL_LABELS;

  readonly levels: { key: CourseLevel; label: string }[] = [
    { key: 'BEGINNER', label: COURSE_LEVEL_LABELS.BEGINNER },
    { key: 'INTERMEDIATE', label: COURSE_LEVEL_LABELS.INTERMEDIATE },
    { key: 'ADVANCED', label: COURSE_LEVEL_LABELS.ADVANCED }
  ];

  courses: AdminCourse[] = [];

  // Formation en cours d'édition (null = on affiche la liste).
  editing: AdminCourse | null = null;

  // Leçon en cours d'édition (null = formulaire fermé).
  lessonForm: AdminLesson | null = null;

  loading = true;

  busy = false;

  errorMessage = '';

  successMessage = '';
  private courseBaseline = '';
  private lessonBaseline = '';

  get hasUnsavedChanges(): boolean {
    return (!!this.editing && JSON.stringify(this.editing) !== this.courseBaseline)
      || (!!this.lessonForm && JSON.stringify(this.lessonForm) !== this.lessonBaseline);
  }

  canDeactivate(): boolean {
    return !this.hasUnsavedChanges || this.confirmAction('Des modifications ne sont pas enregistrées. Quitter cette page et les abandonner ?');
  }

  @HostListener('window:beforeunload', ['$event'])
  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  get categories(): string[] {
    return [...new Set(this.courses.map(course => course.category.trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'fr'));
  }

  get filteredCourses(): AdminCourse[] {
    const query = this.normalize(this.searchQuery.trim());
    return this.courses.filter(course => {
      const matchesLevel = this.typeFilter === 'ALL' || course.level === this.typeFilter;
      const matchesStatus = this.statusFilter === 'ALL'
        || (this.statusFilter === 'PUBLISHED' ? course.published : !course.published);
      const matchesCategory = !this.categoryFilter || course.category === this.categoryFilter;
      const matchesQuery = !query || this.normalize(`${course.title} ${course.category} ${course.description}`).includes(query);
      return matchesLevel && matchesStatus && matchesCategory && matchesQuery;
    });
  }

  get publishedCount(): number {
    return this.courses.filter(course => course.published).length;
  }

  get draftCount(): number {
    return this.courses.length - this.publishedCount;
  }

  get lessonCount(): number {
    return this.courses.reduce((count, course) => count + course.lessonCount, 0);
  }


  ngOnInit(): void {
    this.loadCourses();
  }


  // =========================
  // LISTE
  // =========================

  loadCourses(): void {

    this.loading = true;
    this.errorMessage = '';

    this.adminService
      .listCourses()
      .subscribe({

        next: (courses) => {
          this.courses = courses;
          this.loading = false;
        },

        error: (error) => {
          this.errorMessage = this.extractError(
            error,
            'Impossible de charger les formations.'
          );
          this.loading = false;
        }
      });
  }


  // =========================
  // FORMATION
  // =========================

  newCourse(): void {

    this.clearMessages();
    this.lessonForm = null;

    const nextOrder = this.courses.reduce(
      (max, course) => Math.max(max, course.displayOrder),
      0
    ) + 1;

    this.editing = {
      id: null,
      title: '',
      description: '',
      level: 'BEGINNER',
      category: '',
      displayOrder: nextOrder,
      published: false,
      lessonCount: 0,
      lessons: []
    };
    this.editorTab = 'information';
    this.courseBaseline = JSON.stringify(this.editing);
  }


  editCourse(course: AdminCourse, tab: 'information' | 'lessons' = 'information'): void {

    if (course.id === null) {
      return;
    }

    this.clearMessages();
    this.lessonForm = null;
    this.busy = true;

    this.adminService
      .getCourse(course.id)
      .subscribe({

        next: (full) => {
          this.editing = full;
          this.courseBaseline = JSON.stringify(full);
          this.editorTab = tab;
          this.busy = false;
        },

        error: (error) => {
          this.errorMessage = this.extractError(
            error,
            'Impossible de charger la formation.'
          );
          this.busy = false;
        }
      });
  }


  backToList(): void {

    if (!this.canDeactivate()) return;

    this.editing = null;
    this.lessonForm = null;
    this.courseBaseline = '';
    this.lessonBaseline = '';
    this.clearMessages();
    this.loadCourses();
  }


  saveCourse(): void {

    const course = this.editing;

    if (!course || this.busy) {
      return;
    }

    const problem = this.validateCourse(course);

    if (problem) {
      this.errorMessage = problem;
      return;
    }

    this.clearMessages();
    this.busy = true;

    const isNew = course.id === null;

    const request = isNew
      ? this.adminService.createCourse(course)
      : this.adminService.updateCourse(course);

    request.subscribe({

      next: (saved) => {

        this.editing = saved;
        this.courseBaseline = JSON.stringify(saved);

        this.successMessage = isNew
          ? 'Formation créée. Ajoutez maintenant ses leçons.'
          : 'Formation enregistrée.';

        this.busy = false;
      },

      error: (error) => {
        this.errorMessage = this.extractError(
          error,
          'Impossible d’enregistrer la formation.'
        );
        this.busy = false;
      }
    });
  }


  deleteCourse(course: AdminCourse): void {

    if (course.id === null || this.busy) {
      return;
    }

    const confirmed = this.confirmAction(
      `Supprimer la formation « ${course.title} » `
      + 'avec toutes ses leçons et la progression associée ?'
    );

    if (!confirmed) {
      return;
    }

    const courseId = course.id;

    this.clearMessages();
    this.busy = true;

    this.adminService
      .deleteCourse(courseId)
      .subscribe({

        next: () => {
          this.courses = this.courses.filter(c => c.id !== courseId);
          this.successMessage = 'Formation supprimée.';
          this.busy = false;
        },

        error: (error) => {
          this.errorMessage = this.extractError(
            error,
            'Impossible de supprimer la formation.'
          );
          this.busy = false;
        }
      });
  }


  // =========================
  // LEÇON
  // =========================

  newLesson(): void {

    if (!this.editing) {
      return;
    }

    this.clearMessages();
    this.previewLessonContent = false;

    const nextOrder = this.editing.lessons.reduce(
      (max, lesson) => Math.max(max, lesson.displayOrder),
      0
    ) + 1;

    this.lessonForm = {
      id: null,
      title: '',
      content: '',
      durationMinutes: 5,
      displayOrder: nextOrder,
      videoUrl: '',
      quiz: []
    };
    this.lessonBaseline = JSON.stringify(this.lessonForm);
  }


  editLesson(lesson: AdminLesson): void {

    this.clearMessages();
    this.previewLessonContent = false;

    // Copie profonde : on n'altère la liste qu'après enregistrement.
    this.lessonForm = {
      ...lesson,
      quiz: lesson.quiz.map(question => ({
        ...question,
        options: [...question.options]
      }))
    };
    this.lessonBaseline = JSON.stringify(this.lessonForm);
  }


  cancelLesson(): void {

    if (this.lessonForm && JSON.stringify(this.lessonForm) !== this.lessonBaseline
      && !this.confirmAction('Abandonner les modifications non enregistrées de cette leçon ?')) return;

    this.lessonForm = null;
    this.lessonBaseline = '';
    this.previewLessonContent = false;
    this.clearMessages();
  }


  saveLesson(): void {

    const course = this.editing;
    const lesson = this.lessonForm;

    if (!course || course.id === null || !lesson || this.busy) {
      return;
    }

    const problem = this.validateLesson(lesson);

    if (problem) {
      this.errorMessage = problem;
      return;
    }

    this.clearMessages();
    this.busy = true;

    const request = lesson.id === null
      ? this.adminService.createLesson(course.id, lesson)
      : this.adminService.updateLesson(lesson);

    request.subscribe({

      next: (saved) => {
        this.editing = saved;
        this.courseBaseline = JSON.stringify(saved);
        this.lessonForm = null;
        this.lessonBaseline = '';
        this.successMessage = 'Leçon enregistrée.';
        this.busy = false;
      },

      error: (error) => {
        this.errorMessage = this.extractError(
          error,
          'Impossible d’enregistrer la leçon.'
        );
        this.busy = false;
      }
    });
  }

  openLearningStudio(tab: 'sections' | 'resources' | 'diagrams' | 'miniQuiz' | 'exam'): void {
    if (!this.editing?.id) {
      this.errorMessage = 'Enregistrez d’abord la formation pour ouvrir son Learning Studio.';
      this.editorTab = 'information';
      return;
    }
    void this.router.navigate(['/app/admin/formation/course', this.editing.id, 'learning'], { queryParams: { tab } });
  }


  deleteLesson(lesson: AdminLesson): void {

    if (lesson.id === null || this.busy) {
      return;
    }

    const confirmed = this.confirmAction(
      `Supprimer la leçon « ${lesson.title} » ? La progression des étudiants `
      + 'associée à cette leçon sera également supprimée.'
    );

    if (!confirmed) {
      return;
    }

    this.clearMessages();
    this.busy = true;

    this.adminService
      .deleteLesson(lesson.id)
      .subscribe({

        next: (saved) => {
          this.editing = saved;
          this.courseBaseline = JSON.stringify(saved);
          this.lessonForm = null;
          this.lessonBaseline = '';
          this.successMessage = 'Leçon supprimée.';
          this.busy = false;
        },

        error: (error) => {
          this.errorMessage = this.extractError(
            error,
            'Impossible de supprimer la leçon.'
          );
          this.busy = false;
        }
      });
  }


  // =========================
  // QUIZ
  // =========================

  addQuestion(): void {

    if (!this.lessonForm || this.lessonForm.quiz.length >= 20) return;

    this.lessonForm?.quiz.push({
      question: '',
      options: ['', ''],
      correctIndex: 0,
      explanation: ''
    });
  }


  removeQuestion(index: number): void {
    this.lessonForm?.quiz.splice(index, 1);
  }


  addOption(question: AdminQuizQuestion): void {

    if (question.options.length < MAX_OPTIONS) {
      question.options.push('');
    }
  }


  removeOption(
    question: AdminQuizQuestion,
    optionIndex: number
  ): void {

    if (question.options.length <= MIN_OPTIONS) {
      return;
    }

    question.options.splice(optionIndex, 1);

    if (question.correctIndex === optionIndex) {
      question.correctIndex = 0;
    } else if (question.correctIndex > optionIndex) {
      question.correctIndex--;
    }
  }


  canAddOption(question: AdminQuizQuestion): boolean {
    return question.options.length < MAX_OPTIONS;
  }


  canRemoveOption(question: AdminQuizQuestion): boolean {
    return question.options.length > MIN_OPTIONS;
  }


  // =========================
  // VALIDATION CÔTÉ CLIENT
  // =========================

  private validateCourse(course: AdminCourse): string | null {

    if (!course.title.trim()) {
      return 'Le titre est obligatoire.';
    }

    if (!course.description.trim()) {
      return 'La description est obligatoire.';
    }

    if (!course.category.trim()) {
      return 'La catégorie est obligatoire.';
    }

    if (!Number.isInteger(course.displayOrder) || course.displayOrder < 0) {
      return 'L’ordre doit être un nombre positif.';
    }

    if (course.published && !this.isCoursePublishable(course)) {
      return 'Ajoutez au moins une leçon complète avant de publier cette formation.';
    }

    return null;
  }


  private validateLesson(lesson: AdminLesson): string | null {

    if (!lesson.title.trim()) {
      return 'Le titre de la leçon est obligatoire.';
    }

    if (!lesson.content.trim()) {
      return 'Le contenu de la leçon est obligatoire.';
    }

    if (!Number.isInteger(lesson.durationMinutes) || lesson.durationMinutes < 1 || lesson.durationMinutes > 240) {
      return 'La durée doit être un nombre entier compris entre 1 et 240 minutes.';
    }

    if (!Number.isInteger(lesson.displayOrder) || lesson.displayOrder < 0) {
      return 'L’ordre doit être un nombre positif.';
    }

    if (lesson.title.length > 200 || lesson.content.length > 20000) {
      return 'Le titre est limité à 200 caractères et le contenu à 20 000 caractères.';
    }

    if (lesson.videoUrl.trim() && !youtubeVideoId(lesson.videoUrl)) {
      return 'Le lien vidéo doit être un lien YouTube valide '
        + '(ex. https://www.youtube.com/watch?v=XXXXXXXXXXX).';
    }

    if (lesson.quiz.length > 20) return 'Un quiz ne peut pas dépasser 20 questions.';

    for (let i = 0; i < lesson.quiz.length; i++) {

      const question = lesson.quiz[i];

      const label = `Question ${i + 1}`;

      if (!question.question.trim()) {
        return `${label} : l’énoncé est obligatoire.`;
      }

      if (question.options.length < MIN_OPTIONS || question.options.length > MAX_OPTIONS) {
        return `${label} : une question doit avoir entre ${MIN_OPTIONS} et ${MAX_OPTIONS} options.`;
      }

      if (question.options.some(option => !option.trim() || option.length > 300)) {
        return `${label} : toutes les options doivent être remplies et ne pas dépasser 300 caractères.`;
      }

      if (
        !Number.isInteger(question.correctIndex)
        || question.correctIndex < 0
        || question.correctIndex >= question.options.length
      ) {
        return `${label} : choisissez la bonne réponse.`;
      }
    }

    return null;
  }

  get lessonPreviewBlocks(): LessonBlock[] {
    return parseLessonContent(this.lessonForm?.content ?? '');
  }

  isCoursePublishable(course: AdminCourse): boolean {
    return course.lessons.length > 0 && course.lessons.every(lesson =>
      !!lesson.title.trim() && !!lesson.content.trim()
    );
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.typeFilter = 'ALL';
    this.statusFilter = 'ALL';
    this.categoryFilter = '';
  }

  private normalize(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }


  // =========================
  // OUTILS
  // =========================

  private clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }


  private confirmAction(message: string): boolean {

    return typeof window === 'undefined'
      ? false
      : window.confirm(message);
  }


  private extractError(
    error: unknown,
    fallback: string
  ): string {

    const httpError = error as {
      status?: number;
      error?: {
        detail?: string;
        message?: string;
        errors?: Record<string, string>;
      };
    };

    if (httpError?.status === 401) {
      return 'Session expirée. Reconnectez-vous pour gérer les formations.';
    }

    if (httpError?.status === 403) {
      return 'Accès refusé : réservé aux administrateurs.';
    }

    if (httpError?.status === 0) {
      return 'Serveur indisponible. Vérifiez votre connexion et réessayez.';
    }

    if (httpError?.status === 500) {
      return 'Le serveur n’a pas pu traiter cette demande. Réessayez plus tard.';
    }

    const fieldErrors = httpError?.error?.errors;

    if (fieldErrors && typeof fieldErrors === 'object') {

      const messages = Object.values(fieldErrors);

      if (messages.length > 0) {
        return messages.join(' ');
      }
    }

    return httpError?.error?.detail
      || httpError?.error?.message
      || fallback;
  }
}
