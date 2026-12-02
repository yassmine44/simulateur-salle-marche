import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FormationCourse } from '../../models/formation.models';
import { FormationService } from '../../services/formation.service';
import { FormationComponent } from './formation.component';

const courses: FormationCourse[] = [
  {
    id: 11,
    title: 'Les bases des marchés',
    description: 'Comprendre les marchés financiers.',
    level: 'BEGINNER',
    category: 'Marchés financiers',
    lessonCount: 5,
    completedLessons: 2,
    totalMinutes: 70,
    progressPercent: 40
  },
  {
    id: 12,
    title: 'Gestion du risque',
    description: 'Maîtriser le capital et le risque.',
    level: 'INTERMEDIATE',
    category: 'Gestion du risque',
    lessonCount: 4,
    completedLessons: 0,
    totalMinutes: 55,
    progressPercent: 0
  },
  {
    id: 13,
    title: 'Analyse avancée',
    description: 'Approfondir les outils d’analyse.',
    level: 'ADVANCED',
    category: 'Analyse',
    lessonCount: 3,
    completedLessons: 3,
    totalMinutes: 45,
    progressPercent: 100
  }
];

describe('FormationComponent', () => {
  let fixture: ComponentFixture<FormationComponent>;
  let component: FormationComponent;
  let formationService: jasmine.SpyObj<FormationService>;

  beforeEach(async () => {
    formationService = jasmine.createSpyObj<FormationService>('FormationService', ['getCourses']);
    formationService.getCourses.and.returnValue(of(courses));

    await TestBed.configureTestingModule({
      imports: [FormationComponent],
      providers: [provideRouter([]), { provide: FormationService, useValue: formationService }]
    }).compileComponents();

    fixture = TestBed.createComponent(FormationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('uses only backend course progress for the hero and resumes a course with real progress', () => {
    expect(component.completedLessons).toBe(5);
    expect(component.totalLessons).toBe(12);
    expect(component.overallPercent).toBe(42);
    expect(component.resumeCourse?.id).toBe(11);
    expect(fixture.nativeElement.textContent).toContain('Reprendre mon parcours');
    expect(fixture.nativeElement.textContent).toContain('2 / 5');
  });

  it('preserves accent-insensitive search and level filters', () => {
    component.searchQuery = 'marchés financiers';
    expect(component.filteredCourses.map(course => course.id)).toEqual([11]);

    component.searchQuery = '';
    component.selectFilter('INTERMEDIATE');
    expect(component.filteredCourses.map(course => course.id)).toEqual([12]);
    expect(component.actionLabel(courses[1])).toBe('Commencer');
    expect(component.actionLabel(courses[0])).toBe('Continuer');
    expect(component.actionLabel(courses[2])).toBe('Revoir');
  });

  it('keeps the real learning journey and experience routes visible', () => {
    const anchors = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];
    const hrefs = anchors.map(anchor => anchor.getAttribute('href'));

    expect(fixture.nativeElement.textContent).toContain('Ton parcours pour maîtriser les marchés');
    expect(fixture.nativeElement.textContent).toContain('Position Sizing');
    expect(fixture.nativeElement.textContent).toContain('Protège ton capital');
    expect(fixture.nativeElement.textContent).toContain('SIX7 AI Learning Coach');
    expect(hrefs).toContain('/app/formation/lab');
    expect(hrefs).toContain('/app/formation/missions');
    expect(hrefs).toContain('/app/formation/coach');
    expect(hrefs).toContain('/app/formation/missions/progression');
    expect(hrefs).toContain('/app/formation/course/11');
    expect(hrefs).toContain('/app/formation/course/12');
  });

  it('retains the course catalogue and shows only backend course facts', () => {
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Les bases des marchés');
    expect(text).toContain('5 leçons');
    expect(text).toContain('70 min');
    expect(text).not.toContain('Dernière leçon consultée');
    expect(component.courseVisualTheme(courses[0])).toBe('foundation');
    expect(component.courseVisualTheme(courses[1])).toBe('risk');
    expect(component.courseVisualTheme(courses[2])).toBe('technical');
  });

  it('selects distinct course art for technical analysis and market crises', () => {
    const crisisCourse = { ...courses[0], title: 'Comprendre les crises historiques', category: 'Histoire des marchés' };

    expect(component.courseVisualTheme(courses[0])).toBe('foundation');
    expect(component.courseVisualTheme(courses[1])).toBe('risk');
    expect(component.courseVisualTheme(courses[2])).toBe('technical');
    expect(component.courseVisualTheme(crisisCourse)).toBe('crisis');
  });

  it('selects distinct illustration themes for the two prepared demonstration courses', () => {
    const portfolioCourse = { ...courses[0], title: 'Gestion de portefeuille et diversification', category: 'Gestion de portefeuille' };
    const psychologyCourse = { ...courses[0], title: 'Psychologie et discipline du trader', category: 'Psychologie et discipline' };

    expect(component.courseVisualTheme(portfolioCourse)).toBe('portfolio');
    expect(component.courseVisualTheme(psychologyCourse)).toBe('psychology');
  });
});
