import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminFormationService } from '../../services/admin-formation.service';
import { AdminCourseLearningComponent } from './admin-course-learning.component';

const course = { id: 3, title: 'Les bases', description: 'Introduction', level: 'BEGINNER' as const, category: 'Bases', displayOrder: 1, published: true, lessonCount: 1, lessons: [{ id: 9, title: 'Risque', content: 'Texte historique', durationMinutes: 10, displayOrder: 1, videoUrl: '', quiz: [] }] };
const emptyContent = () => ({ sections: [], resources: [], diagrams: [], miniQuiz: [] });

describe('AdminCourseLearningComponent', () => {
  let fixture: ComponentFixture<AdminCourseLearningComponent>;
  let service: jasmine.SpyObj<AdminFormationService>;
  beforeEach(async () => {
    service = jasmine.createSpyObj<AdminFormationService>('AdminFormationService', ['getCourse', 'learningContent', 'courseExam', 'saveLearningContent', 'saveCourseExam']);
    service.getCourse.and.returnValue(of(course));
    service.learningContent.and.returnValue(of(emptyContent()));
    service.courseExam.and.returnValue(of(null));
    service.saveLearningContent.and.returnValue(of(emptyContent()));
    service.saveCourseExam.and.returnValue(of({ courseId: 3, version: 1, passPercent: 80, badgeKey: 'course-3-mastery', badgeTitle: 'Maîtrise', badgeDescription: 'Réussite.', questions: [], createdAt: '2026-01-01T00:00:00Z' }));
    await TestBed.configureTestingModule({ imports: [AdminCourseLearningComponent], providers: [
      provideRouter([]), { provide: AdminFormationService, useValue: service },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '3' }, queryParamMap: { get: () => null } } } }
    ] }).compileComponents();
    fixture = TestBed.createComponent(AdminCourseLearningComponent);
  });

  it('loads old lessons without structured content and provides an 80 percent draft exam', () => {
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedLesson?.content).toBe('Texte historique');
    expect(fixture.componentInstance.content.sections).toEqual([]);
    expect(fixture.componentInstance.draft?.passPercent).toBe(80);
    expect(fixture.componentInstance.hasUnsavedChanges).toBeFalse();
  });

  it('supports adding and saving a structured lesson section', () => {
    fixture.detectChanges();
    fixture.componentInstance.addSection();
    fixture.componentInstance.content.sections[0] = { id: 'objectives', title: 'Objectifs', type: 'OBJECTIVES', body: 'Comprendre le risque.' };
    fixture.componentInstance.saveContent();
    expect(service.saveLearningContent).toHaveBeenCalledWith(9, jasmine.objectContaining({
      sections: [jasmine.objectContaining({ id: 'objectives', body: 'Comprendre le risque.' })]
    }));
    expect(fixture.componentInstance.success).toContain('enregistré');
  });

  it('clears the dirty state after a successful lesson save', () => {
    fixture.detectChanges();
    fixture.componentInstance.addSection();
    expect(fixture.componentInstance.hasUnsavedChanges).toBeTrue();
    fixture.componentInstance.saveContent();
    expect(fixture.componentInstance.hasUnsavedChanges).toBeFalse();
  });

  it('tracks direct editor input and keeps the dirty state after a failed save', () => {
    fixture.detectChanges();
    fixture.componentInstance.addSection();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('.studio-panel input') as HTMLInputElement;
    input.value = 'Objectifs de la leçon';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(fixture.componentInstance.hasUnsavedChanges).toBeTrue();

    service.saveLearningContent.and.returnValue(throwError(() => ({ status: 500 })));
    fixture.componentInstance.saveContent();
    expect(fixture.componentInstance.hasUnsavedChanges).toBeTrue();
  });

  it('tracks exam fields and clears their dirty state after a successful save', () => {
    fixture.detectChanges();
    fixture.componentInstance.selectTab('exam');
    fixture.detectChanges();
    const threshold = fixture.nativeElement.querySelector('.exam-panel input[type="number"]') as HTMLInputElement;
    threshold.value = '85';
    threshold.dispatchEvent(new Event('input', { bubbles: true }));
    expect(fixture.componentInstance.hasUnsavedChanges).toBeTrue();

    fixture.componentInstance.draft!.questions = Array.from({ length: 5 }, (_, index) => ({
      id: `q-${index}`, question: `Question ${index + 1}`, options: ['Choix A', 'Choix B'],
      correctIndex: 0, explanation: 'Explication pédagogique.'
    }));
    fixture.componentInstance.saveExam();
    expect(service.saveCourseExam).toHaveBeenCalled();
    expect(fixture.componentInstance.hasUnsavedChanges).toBeFalse();
  });

  it('blocks an incomplete final exam before calling the API', () => {
    fixture.detectChanges();
    fixture.componentInstance.saveExam();
    expect(service.saveCourseExam).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error).toContain('au moins cinq questions');
  });

  it('keeps lesson edits when switching between Learning Studio tabs', () => {
    fixture.detectChanges();
    fixture.componentInstance.addSection();
    fixture.componentInstance.content.sections[0] = { id: 'risk', title: 'Risque', type: 'CONCEPT', body: 'Calcul pédagogique.' };
    fixture.componentInstance.selectTab('resources');
    fixture.componentInstance.selectTab('miniQuiz');
    expect(fixture.componentInstance.content.sections[0].body).toBe('Calcul pédagogique.');
    expect(fixture.componentInstance.hasUnsavedChanges).toBeTrue();
  });

  it('changes Learning Studio tabs when a tab is activated', () => {
    fixture.detectChanges();
    const resourcesTab = fixture.nativeElement.querySelector('#studio-tab-resources') as HTMLButtonElement;
    resourcesTab.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab).toBe('resources');
    expect(resourcesTab.getAttribute('aria-selected')).toBe('true');
  });

  it('asks before leaving when the current lesson contains unsaved changes', () => {
    fixture.detectChanges();
    fixture.componentInstance.addSection();
    spyOn(window, 'confirm').and.returnValue(false);
    expect(fixture.componentInstance.canDeactivate()).toBeFalse();
    expect(window.confirm).toHaveBeenCalled();
  });

  it('shows an authorization error instead of an empty-content state', () => {
    service.learningContent.and.returnValue(throwError(() => ({ status: 403 })));
    fixture.detectChanges();
    fixture.detectChanges();
    expect(fixture.componentInstance.contentLoadError).toContain('réservé aux administrateurs');
    expect(fixture.nativeElement.textContent).not.toContain('Aucune section enrichie');
  });

  [
    { status: 0, message: 'momentanément indisponible' },
    { status: 401, message: 'session a expiré' },
    { status: 404, message: 'l’endpoint F9.6 peut manquer' },
    { status: 500, message: 'erreur' }
  ].forEach(({ status, message }) => {
    it(`distinguishes lesson load failure ${status} from an empty lesson`, () => {
      service.learningContent.and.returnValue(throwError(() => ({ status })));
      fixture.detectChanges();
      fixture.detectChanges();
      expect(fixture.componentInstance.contentLoadError.toLowerCase()).toContain(message.toLowerCase());
      expect(fixture.nativeElement.textContent).not.toContain('Aucune section enrichie');
      if (status === 404) expect(fixture.componentInstance.contentLoadError).toContain('doit renvoyer un état vide');
    });
  });

  it('shows a genuine empty state when the API returns no configured content', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucune section enrichie');
    expect(fixture.componentInstance.contentLoadError).toBe('');
  });

  it('retries a temporary content failure without substituting demo data', () => {
    service.learningContent.and.returnValues(throwError(() => ({ status: 0 })), of(emptyContent()));
    fixture.detectChanges();
    expect(fixture.componentInstance.contentLoadError).toContain('momentanément indisponible');
    const retry = fixture.nativeElement.querySelector('.retry-button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.contentLoadError).toBe('');
    expect(fixture.componentInstance.content.sections).toEqual([]);
  });

  it('does not offer retry for a missing lesson resource', () => {
    service.learningContent.and.returnValue(throwError(() => ({ status: 404 })));
    fixture.detectChanges();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.retry-button')).toBeNull();
  });

  it('keeps the exam scoped to the whole course and shows the existing student lesson preview', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Texte historique');
    fixture.componentInstance.selectTab('exam');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Une certification pour l’ensemble du parcours');
    expect(fixture.nativeElement.textContent).not.toContain('Leçon à enrichir');
  });

  it('supports arrow-key navigation across Learning Studio tabs', () => {
    fixture.detectChanges();
    const first = fixture.nativeElement.querySelector('[role="tab"]') as HTMLButtonElement;
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab).toBe('resources');
    expect(document.activeElement?.id).toBe('studio-tab-resources');
  });
});
