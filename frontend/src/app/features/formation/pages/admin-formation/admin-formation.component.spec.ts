import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AdminCourse } from '../../models/admin-formation.models';
import { AdminFormationService } from '../../services/admin-formation.service';
import { AdminFormationComponent } from './admin-formation.component';

const courses: AdminCourse[] = [
  {
    id: 1, title: 'Bases des marchés', description: 'Découvrir les marchés financiers',
    level: 'BEGINNER', category: 'Fondamentaux', displayOrder: 1, published: true,
    lessonCount: 1, lessons: [{ id: 10, title: 'Introduction', content: 'Contenu', durationMinutes: 5, displayOrder: 1, videoUrl: '', quiz: [] }]
  },
  {
    id: 2, title: 'Gérer son risque', description: 'Protéger son capital',
    level: 'INTERMEDIATE', category: 'Risque', displayOrder: 2, published: false,
    lessonCount: 0, lessons: []
  }
];

describe('AdminFormationComponent', () => {
  let fixture: ComponentFixture<AdminFormationComponent>;
  let component: AdminFormationComponent;
  let service: jasmine.SpyObj<AdminFormationService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<AdminFormationService>('AdminFormationService', [
      'listCourses', 'getCourse', 'createCourse', 'updateCourse', 'deleteCourse',
      'createLesson', 'updateLesson', 'deleteLesson'
    ]);
    service.listCourses.and.returnValue(of(courses));

    await TestBed.configureTestingModule({
      imports: [AdminFormationComponent],
      providers: [provideRouter([]), { provide: AdminFormationService, useValue: service }]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminFormationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('filters the catalogue by accent-insensitive text, level, category and publication', () => {
    component.searchQuery = 'marchés';
    expect(component.filteredCourses.map(course => course.id)).toEqual([1]);

    component.searchQuery = '';
    component.typeFilter = 'INTERMEDIATE';
    component.categoryFilter = 'Risque';
    component.statusFilter = 'DRAFT';
    expect(component.filteredCourses.map(course => course.id)).toEqual([2]);
    expect(component.publishedCount).toBe(1);
    expect(component.draftCount).toBe(1);
  });

  it('exposes real Learning Studio and certification links on course cards', () => {
    const links = Array.from(fixture.nativeElement.querySelectorAll('.course-actions a')) as HTMLAnchorElement[];
    expect(links.length).toBe(6);
    expect(links.map(link => link.textContent?.trim())).toContain('Parcours interactif');
    expect(links.map(link => link.textContent?.trim())).toContain('Schémas & mini-quiz');
    expect(links.map(link => link.textContent?.trim())).toContain('Examen & badge');
    expect(fixture.nativeElement.querySelectorAll('.course-action-grid').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('.course-destructive .danger-button').length).toBe(2);
    expect(links.every(link => link.classList.contains('studio-link') && link.classList.contains('course-action'))).toBeTrue();
    expect(links.slice(0, 3).map(link => link.getAttribute('href'))).toEqual([
      '/app/admin/formation/course/1/learning?tab=sections',
      '/app/admin/formation/course/1/learning?tab=miniQuiz',
      '/app/admin/formation/course/1/learning?tab=exam'
    ]);
    expect(fixture.nativeElement.textContent).toContain('1 leçon');
    expect(fixture.nativeElement.textContent).toContain('0 leçons');
  });

  it('creates new courses as drafts', () => {
    component.newCourse();
    expect(component.editing?.published).toBeFalse();
    expect(component.editing?.lessons).toEqual([]);
  });

  it('warns before navigating away from an edited course', () => {
    component.newCourse();
    component.editing!.title = 'Draft modifié';
    spyOn(window, 'confirm').and.returnValue(false);
    expect(component.canDeactivate()).toBeFalse();
    expect(window.confirm).toHaveBeenCalled();
  });

  it('opens the requested editor section after loading the existing course', () => {
    service.getCourse.and.returnValue(of(courses[0]));
    component.editCourse(courses[0], 'lessons');
    expect(component.editorTab).toBe('lessons');
    expect(component.editing?.lessons.length).toBe(1);
  });

  it('blocks publication of a course without complete lessons', () => {
    component.editing = {
      id: 3, title: 'Nouveau cours', description: 'Description', level: 'BEGINNER',
      category: 'Fondamentaux', displayOrder: 3, published: true, lessonCount: 0, lessons: []
    };

    component.saveCourse();

    expect(service.createCourse).not.toHaveBeenCalled();
    expect(service.updateCourse).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('au moins une leçon complète');
  });

  it('previews lesson text through the existing safe content parser', () => {
    component.newCourse();
    component.editing = { ...courses[0], id: 1 };
    component.lessonForm = {
      id: null, title: 'Leçon', content: '## Repère\n\nTexte pédagogique.\n- Première notion',
      durationMinutes: 5, displayOrder: 2, videoUrl: '', quiz: []
    };

    expect(component.lessonPreviewBlocks).toEqual([
      { type: 'heading', text: 'Repère' },
      { type: 'paragraph', text: 'Texte pédagogique.' },
      { type: 'list', items: ['Première notion'] }
    ]);
  });
});
