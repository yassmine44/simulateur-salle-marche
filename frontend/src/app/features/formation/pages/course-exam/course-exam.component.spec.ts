import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ExamAttempt, StudentExam } from '../../models/academy-learning.models';
import { FormationService } from '../../services/formation.service';
import { CourseExamComponent } from './course-exam.component';

const exam: StudentExam = { courseId: 4, courseTitle: 'Gestion du risque', version: 1, passPercent: 80, completedLessons: 1, requiredLessons: 1, eligible: true, badgeKey: 'risk-mastery', badgeTitle: 'Risk Mastery', questions: [{ id: 'q1', question: 'Quelle option ?', options: ['A', 'B'] }] };
const badge = { key: 'risk-mastery', title: 'Risk Mastery', description: 'Examen réussi.', courseId: 4, courseTitle: 'Gestion du risque', awardedAt: '2026-01-01T00:00:00Z' };
function result(passed: boolean, newlyAwarded: boolean): ExamAttempt {
  return { id: 1, requestId: '123e4567-e89b-12d3-a456-426614174000', courseId: 4, courseTitle: 'Gestion du risque', version: 1, scorePercent: passed ? 100 : 0, passPercent: 80, passed, evaluatedAt: '2026-01-01T00:00:00Z', results: [{ questionId: 'q1', question: 'Quelle option ?', selectedIndex: passed ? 1 : 0, correctIndex: 1, correct: passed, explanation: 'Revoir le concept.' }], badge: passed ? badge : null, newlyAwarded, replayed: false };
}

describe('CourseExamComponent', () => {
  let fixture: ComponentFixture<CourseExamComponent>;
  let service: jasmine.SpyObj<FormationService>;
  beforeEach(async () => {
    service = jasmine.createSpyObj<FormationService>('FormationService', ['getFinalExam', 'finalExamHistory', 'submitFinalExam']);
    service.getFinalExam.and.returnValue(of(exam));
    service.finalExamHistory.and.returnValue(of([]));
    service.submitFinalExam.and.returnValue(of(result(true, true)));
    await TestBed.configureTestingModule({
      imports: [CourseExamComponent],
      providers: [provideRouter([]), { provide: FormationService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '4' } } } }]
    }).compileComponents();
    fixture = TestBed.createComponent(CourseExamComponent);
  });

  it('keeps answer keys out of the loaded view and celebrates only an official new backend award', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Les réponses correctes ne sont accessibles qu’après');
    expect(fixture.nativeElement.textContent).not.toContain('Bonne réponse');
    fixture.componentInstance.select('q1', 1);
    fixture.componentInstance.submit();
    fixture.detectChanges();
    expect(service.submitFinalExam).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Risk Mastery');
    expect(fixture.nativeElement.textContent).toContain('Aucun XP supplémentaire');
  });

  it('does not repeat the celebration when the backend says the badge was already awarded', () => {
    service.submitFinalExam.and.returnValue(of(result(true, false)));
    fixture.detectChanges();
    fixture.componentInstance.select('q1', 1);
    fixture.componentInstance.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('badge était déjà attribué');
  });

  it('shows a failed official result without a badge or celebration', () => {
    service.submitFinalExam.and.returnValue(of(result(false, false)));
    fixture.detectChanges();
    fixture.componentInstance.select('q1', 0);
    fixture.componentInstance.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('À retravailler');
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });
});
