import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  COURSE_LEVEL_LABELS,
  CourseLevel,
  FormationCourse
} from '../../models/formation.models';

import { FormationService }
  from '../../services/formation.service';


type LevelFilter = 'ALL' | CourseLevel;

interface LearningStep {
  number: string;
  title: string;
  description: string;
  action: string;
  route: string;
  fragment?: string;
}

interface AcademyExperience {
  eyebrow: string;
  title: string;
  description: string;
  highlights: string[];
  action: string;
  route: string;
  theme: 'lab' | 'missions' | 'coach';
}


@Component({
  selector: 'app-formation',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  templateUrl: './formation.component.html',
  styleUrl: './formation.component.scss'
})
export class FormationComponent implements OnInit {

  private readonly formationService =
    inject(FormationService);

  readonly levelLabels = COURSE_LEVEL_LABELS;

  readonly learningSteps: LearningStep[] = [
    {
      number: '01',
      title: 'Apprendre',
      description: 'Cours structurés, leçons et quiz pour construire tes repères.',
      action: 'Voir les formations',
      route: '/app/formation',
      fragment: 'catalogue'
    },
    {
      number: '02',
      title: 'Pratiquer',
      description: 'Manipule les notions dans les trois ateliers du Lab.',
      action: 'Ouvrir Academy Lab',
      route: '/app/formation/lab'
    },
    {
      number: '03',
      title: 'Se challenger',
      description: 'Prends des décisions dans des scénarios de marché simulés.',
      action: 'Explorer les missions',
      route: '/app/formation/missions'
    },
    {
      number: '04',
      title: 'Progresser',
      description: 'Consulte tes résultats officiels et tes compétences Academy.',
      action: 'Voir mon profil',
      route: '/app/formation/missions/progression'
    }
  ];

  readonly experiences: AcademyExperience[] = [
    {
      eyebrow: 'EXPÉRIMENTER',
      title: 'Academy Lab',
      description: 'Explore des outils financiers dans un environnement pédagogique, sans ordre réel.',
      highlights: ['Position Sizing', 'Profit & Loss', 'Drawdown Explorer'],
      action: 'Explorer le Lab',
      route: '/app/formation/lab',
      theme: 'lab'
    },
    {
      eyebrow: 'DÉCIDER',
      title: 'Trading Mission Center',
      description: 'Évalue tes décisions avec des scénarios simulés sur le risque, les frais et les marchés.',
      highlights: ['Protège ton capital', 'Le piège des frais', 'Survivre au crash'],
      action: 'Explorer les missions',
      route: '/app/formation/missions',
      theme: 'missions'
    },
    {
      eyebrow: 'COMPRENDRE',
      title: 'SIX7 AI Learning Coach',
      description: 'Pose tes questions et approfondis les notions avec un compagnon pédagogique contextuel.',
      highlights: ['Explications financières', 'Contexte de leçon', 'Profil de compétences'],
      action: 'Discuter avec le coach',
      route: '/app/formation/coach',
      theme: 'coach'
    }
  ];

  readonly filters: { key: LevelFilter; label: string }[] = [
    { key: 'ALL', label: 'Toutes' },
    { key: 'BEGINNER', label: COURSE_LEVEL_LABELS.BEGINNER },
    { key: 'INTERMEDIATE', label: COURSE_LEVEL_LABELS.INTERMEDIATE },
    { key: 'ADVANCED', label: COURSE_LEVEL_LABELS.ADVANCED }
  ];

  courses: FormationCourse[] = [];

  selectedFilter: LevelFilter = 'ALL';

  searchQuery = '';

  loading = true;

  errorMessage = '';


  ngOnInit(): void {

    this.formationService
      .getCourses()
      .subscribe({

        next: (courses) => {
          this.courses = courses;
          this.loading = false;
        },

        error: () => {
          this.errorMessage =
            'Impossible de charger les formations. Réessayez plus tard.';
          this.loading = false;
        }
      });
  }


  get filteredCourses(): FormationCourse[] {
    const query = this.normalize(this.searchQuery.trim());
    return this.courses.filter(course => {
      const matchesLevel = this.selectedFilter === 'ALL' || course.level === this.selectedFilter;
      const searchable = this.normalize(`${course.title} ${course.category} ${course.description}`);
      return matchesLevel && (!query || searchable.includes(query));
    });
  }

  get inProgressCourses(): FormationCourse[] {
    return this.courses
      .filter(course => course.completedLessons > 0 && course.completedLessons < course.lessonCount)
      .sort((a, b) => b.completedLessons - a.completedLessons || a.id - b.id);
  }

  get resumeCourse(): FormationCourse | null {
    return this.inProgressCourses[0] ?? null;
  }

  get recommendedCourse(): FormationCourse | null {
    const eligible = this.courses.filter(course => course.completedLessons < course.lessonCount);
    if (eligible.length === 0) return null;
    const hasProgress = this.completedLessons > 0;
    const targetLevel = this.resumeCourse?.level ?? (hasProgress ? this.highestCompletedLevel : 'BEGINNER');
    return eligible.find(course => course.completedLessons === 0 && course.level === targetLevel)
      ?? eligible.find(course => course.level === targetLevel)
      ?? eligible.find(course => course.completedLessons === 0)
      ?? eligible[0];
  }

  get recommendationReason(): string {
    if (this.completedLessons === 0) return 'Un parcours débutant pour poser des bases solides.';
    if (this.resumeCourse) return `Un cours ${this.levelLabels[this.resumeCourse.level].toLowerCase()} adapté à ton parcours actuel.`;
    return 'Un nouveau parcours pour poursuivre ta progression.';
  }

  private get highestCompletedLevel(): CourseLevel {
    const rank: Record<CourseLevel, number> = { BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3 };
    return this.courses
      .filter(course => course.completedLessons >= course.lessonCount && course.lessonCount > 0)
      .sort((a, b) => rank[b.level] - rank[a.level] || a.id - b.id)[0]?.level ?? 'BEGINNER';
  }

  private normalize(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  }

  clearSearch(): void { this.searchQuery = ''; }


  get totalLessons(): number {

    return this.courses.reduce(
      (sum, course) => sum + course.lessonCount,
      0
    );
  }


  get completedLessons(): number {

    return this.courses.reduce(
      (sum, course) => sum + course.completedLessons,
      0
    );
  }


  get overallPercent(): number {

    return this.totalLessons === 0
      ? 0
      : Math.round(
        this.completedLessons * 100 / this.totalLessons
      );
  }


  selectFilter(filter: LevelFilter): void {
    this.selectedFilter = filter;
  }


  actionLabel(course: FormationCourse): string {

    if (course.completedLessons === 0) {
      return 'Commencer';
    }

    return course.completedLessons >= course.lessonCount
      ? 'Revoir'
      : 'Continuer';
  }

  courseVisualTheme(course: FormationCourse): string {
    const title = this.normalize(course.title);
    const category = this.normalize(course.category);
    if (title.includes('portefeuille') || title.includes('diversification') || category.includes('portefeuille')) return 'portfolio';
    if (title.includes('psychologie') || title.includes('discipline') || category.includes('psychologie')) return 'psychology';
    if (title.includes('crise') || title.includes('krach') || title.includes('drawdown') || title.includes('historique')) return 'crisis';
    if (title.includes('analyse technique') || title.includes('indicateur') || title.includes('graphique')) return 'technical';
    if (title.includes('risque') || title.includes('capital') || title.includes('stop loss')) return 'risk';
    if (title.includes('base') || title.includes('fondament')) return 'foundation';
    if (category.includes('risque') || category.includes('risk') || category.includes('capital')) return 'risk';
    if (category.includes('crise') || category.includes('histoire')) return 'crisis';
    if (category.includes('marche') || category.includes('market') || category.includes('analyse') || category.includes('trading') || category.includes('execution')) return 'technical';
    return 'foundation';
  }

  hideBrokenIllustration(event: Event): void {
    (event.currentTarget as HTMLImageElement).hidden = true;
  }
}
