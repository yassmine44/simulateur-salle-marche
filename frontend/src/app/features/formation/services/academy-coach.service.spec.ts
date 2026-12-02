import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AcademyCoachService } from './academy-coach.service';

describe('AcademyCoachService', () => {
  let service: AcademyCoachService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AcademyCoachService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends lesson context and only recent session dialogue with credentials', () => {
    service.ask({ lessonId: 18, question: 'Explique le concept.', recentTurns: [{ role: 'user', content: 'Question précédente' }] }).subscribe();
    const request = http.expectOne('http://localhost:8081/api/academy/coach/chat');
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBeTrue();
    expect(request.request.body).toEqual({ lessonId: 18, question: 'Explique le concept.', recentTurns: [{ role: 'user', content: 'Question précédente' }] });
    request.flush({ reply: 'Voici une explication.', lessonContextUsed: true, lessonTitle: 'Leçon', competencyContextUsed: true, disclaimer: 'Éducatif' });
  });
});
