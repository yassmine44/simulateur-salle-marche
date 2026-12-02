import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes as productionRoutes } from '../../../../app.routes';
import { academyAdminUnsavedGuard } from '../../guards/academy-admin-unsaved.guard';
import { AdminFormationService } from '../../services/admin-formation.service';
import { AdminFormationComponent } from '../admin-formation/admin-formation.component';
import { AdminCourseLearningComponent } from './admin-course-learning.component';

const course = {
  id: 3, title: 'Les bases', description: 'Introduction', level: 'BEGINNER' as const,
  category: 'Bases', displayOrder: 1, published: true, lessonCount: 1,
  lessons: [{ id: 9, title: 'Risque', content: 'Texte historique', durationMinutes: 10, displayOrder: 1, videoUrl: '', quiz: [] }]
};
const emptyContent = { sections: [], resources: [], diagrams: [], miniQuiz: [] };
const productionAcademyAdminRoutes = productionRoutes
  .find(route => route.path === 'app')?.children
  ?.filter(route => route.path === 'admin/formation' || route.path === 'admin/formation/course/:id/learning')
  .map(route => ({ ...route, canActivate: [] })) ?? [];

describe('AdminCourseLearning navigation guard', () => {
  let service: jasmine.SpyObj<AdminFormationService>;
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(async () => {
    service = jasmine.createSpyObj<AdminFormationService>('AdminFormationService', [
      'listCourses', 'getCourse', 'learningContent', 'courseExam', 'saveLearningContent', 'saveCourseExam'
    ]);
    service.listCourses.and.returnValue(of([course]));
    service.getCourse.and.returnValue(of(course));
    service.learningContent.and.returnValue(of(emptyContent));
    service.courseExam.and.returnValue(of(null));
    service.saveLearningContent.and.returnValue(of(emptyContent));

    await TestBed.configureTestingModule({
      providers: [
        // Reuse the actual lazy-loaded route objects. Only admin authentication is
        // bypassed here so the router can mount the real page components in tests.
        provideRouter([{ path: 'app', children: productionAcademyAdminRoutes }]),
        { provide: AdminFormationService, useValue: service }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create('/app/admin/formation');
    await harness.fixture.whenStable();
    harness.detectChanges();
  });

  async function clickLearningLink(): Promise<void> {
    const link = harness.routeNativeElement?.querySelector<HTMLAnchorElement>('a.studio-link');
    expect(link).withContext('a real Learning Studio link is rendered on the course card').not.toBeNull();
    link?.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  async function clickBackLink(): Promise<void> {
    const link = harness.routeNativeElement?.querySelector<HTMLAnchorElement>('.learning-back-link');
    expect(link).withContext('the persistent Academy Admin Studio link is rendered').not.toBeNull();
    link?.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function learningComponent(): AdminCourseLearningComponent {
    return harness.routeDebugElement!.componentInstance as AdminCourseLearningComponent;
  }

  function adminComponent(): AdminFormationComponent {
    return harness.routeDebugElement!.componentInstance as AdminFormationComponent;
  }

  it('navigates from the real Academy Admin Studio course card to the real Learning Studio route', async () => {
    const confirm = spyOn(window, 'confirm');
    const consoleError = spyOn(console, 'error');
    await clickLearningLink();
    expect(router.url).toBe('/app/admin/formation/course/3/learning?tab=sections');
    expect(harness.routeDebugElement!.componentInstance instanceof AdminCourseLearningComponent).toBeTrue();
    expect(confirm).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('returns immediately from the real Learning Studio route when there are no changes', async () => {
    await clickLearningLink();
    const confirm = spyOn(window, 'confirm');
    const consoleError = spyOn(console, 'error');
    await clickBackLink();
    expect(router.url).toBe('/app/admin/formation');
    expect(harness.routeDebugElement!.componentInstance instanceof AdminFormationComponent).toBeTrue();
    expect(confirm).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('fails closed without throwing if the guard is ever attached to an incompatible component', () => {
    const consoleError = spyOn(console, 'error');
    const result = academyAdminUnsavedGuard({} as never, {} as never, {} as never, {} as never);
    expect(result).toBeFalse();
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  it('keeps Academy Admin Studio on cancel and allows retry after confirmation', async () => {
    const component = adminComponent();
    component.newCourse();
    component.editing!.title = 'Formation modifiée';
    const confirm = spyOn(window, 'confirm').and.returnValue(false);

    await router.navigateByUrl('/app/admin/formation/course/3/learning?tab=sections');
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(router.url).toBe('/app/admin/formation');
    expect(confirm).toHaveBeenCalledTimes(1);

    confirm.and.returnValue(true);
    await router.navigateByUrl('/app/admin/formation/course/3/learning?tab=sections');
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(router.url).toBe('/app/admin/formation/course/3/learning?tab=sections');
    expect(harness.routeDebugElement!.componentInstance instanceof AdminCourseLearningComponent).toBeTrue();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('keeps Learning Studio on cancel and allows a confirmed retry', async () => {
    await clickLearningLink();
    learningComponent().addSection();
    const confirm = spyOn(window, 'confirm').and.returnValue(false);
    await clickBackLink();
    expect(router.url).toContain('/app/admin/formation/course/3/learning');
    expect(confirm).toHaveBeenCalledTimes(1);

    confirm.and.returnValue(true);
    await clickBackLink();
    expect(router.url).toBe('/app/admin/formation');
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('returns without prompting after a successful Learning Studio save', async () => {
    await clickLearningLink();
    const component = learningComponent();
    component.addSection();
    component.saveContent();
    expect(component.hasUnsavedChanges).toBeFalse();
    const confirm = spyOn(window, 'confirm');
    await clickBackLink();
    expect(router.url).toBe('/app/admin/formation');
    expect(confirm).not.toHaveBeenCalled();
  });
});
