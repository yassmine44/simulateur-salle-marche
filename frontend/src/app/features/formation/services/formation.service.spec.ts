import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormationService } from './formation.service';

describe('FormationService F9.6', () => {
  let service: FormationService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(FormationService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('requests only the public, answer-key-free exam contract with session credentials', () => {
    service.getFinalExam(12).subscribe(exam => {
      expect(exam.eligible).toBeTrue();
      expect('correctIndex' in exam.questions[0]).toBeFalse();
    });
    const request = http.expectOne('http://localhost:8081/api/formation/courses/12/exam');
    expect(request.request.withCredentials).toBeTrue();
    request.flush({ courseId: 12, courseTitle: 'Risque', version: 2, passPercent: 80, completedLessons: 3, requiredLessons: 3, eligible: true, badgeKey: 'course-12-mastery', badgeTitle: 'Risk Mastery', questions: [{ id: 'q1', question: 'Risque ?', options: ['A', 'B'] }] });
  });

  it('submits an idempotency key and selected answers for official server correction', () => {
    const submission = { requestId: '123e4567-e89b-12d3-a456-426614174000', version: 2, answers: [{ questionId: 'q1', selectedIndex: 1 }] };
    service.submitFinalExam(12, submission.requestId, submission.version, submission.answers).subscribe(result => {
      expect(result.passed).toBeTrue();
      expect(result.badge?.key).toBe('course-12-mastery');
      expect(result.newlyAwarded).toBeTrue();
    });
    const request = http.expectOne('http://localhost:8081/api/formation/courses/12/exam/attempts');
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBeTrue();
    expect(request.request.body).toEqual(submission);
    request.flush({ id: 2, ...submission, courseId: 12, courseTitle: 'Risque', scorePercent: 100, passPercent: 80, passed: true, evaluatedAt: '2026-01-01T00:00:00Z', results: [], badge: { key: 'course-12-mastery', title: 'Risk Mastery', description: 'Vérifié.', courseId: 12, courseTitle: 'Risque', awardedAt: '2026-01-01T00:00:00Z' }, newlyAwarded: true, replayed: false, version: 2 });
  });

  it('uses the independent certification-badge profile endpoint', () => {
    service.certificationBadges().subscribe(items => expect(items.length).toBe(1));
    const request = http.expectOne('http://localhost:8081/api/formation/certifications/badges');
    request.flush([{ key: 'course-1-mastery', title: 'Maîtrise', description: 'Réussite.', courseId: 1, courseTitle: 'Bases', awardedAt: '2026-01-01T00:00:00Z' }]);
  });
});
