import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AcademyMissionService, AcademyProfile } from './academy-mission.service';

describe('AcademyMissionService', () => {
  let service: AcademyMissionService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AcademyMissionService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('submits only client attempt id and answers with credentials enabled', () => {
    service.submit('fee-trap', 'stable-key', { selectedTransactionId: 'steady-move' }).subscribe();
    const req = http.expectOne('http://localhost:8081/api/academy/missions/fee-trap/attempts');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.body).toEqual({ clientAttemptId: 'stable-key', answers: { selectedTransactionId: 'steady-move' } });
    req.flush({ attempt: {}, replayed: false });
  });

  it('loads authenticated mission progress', () => {
    service.progress().subscribe();
    const req = http.expectOne('http://localhost:8081/api/academy/missions/progress');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ availableMissionCount: 3, attemptedMissionCount: 1, passedMissionCount: 1, totalAttempts: 1, completionPercent: 33 });
  });

  it('loads the authoritative Academy XP and achievement profile', () => {
    service.academyProfile().subscribe();
    const req = http.expectOne('http://localhost:8081/api/academy/missions/profile');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ totalXp: 100, level: { title: 'Apprenti Trader' }, badges: [], competencies: [], missions: [] });
  });

  it('takes official profile snapshots around a successful submission without changing the REST contract', () => {
    const previous = { totalXp: 0, badges: [], competencies: [], missions: [] } as unknown as AcademyProfile;
    const current = { ...previous, totalXp: 100 };
    let result: any;

    service.submitWithProfileSnapshot('protect-capital', 'attempt-key', { decision: 'NO_TRADE' }).subscribe(value => result = value);
    const beforeRequest = http.expectOne('http://localhost:8081/api/academy/missions/profile');
    expect(beforeRequest.request.method).toBe('GET');
    expect(beforeRequest.request.withCredentials).toBeTrue();
    beforeRequest.flush(previous);

    const submitRequest = http.expectOne('http://localhost:8081/api/academy/missions/protect-capital/attempts');
    expect(submitRequest.request.method).toBe('POST');
    expect(submitRequest.request.body).toEqual({ clientAttemptId: 'attempt-key', answers: { decision: 'NO_TRADE' } });
    submitRequest.flush({ attempt: { passed: true }, replayed: false });

    const afterRequest = http.expectOne('http://localhost:8081/api/academy/missions/profile');
    afterRequest.flush(current);
    expect(result.previousProfile.totalXp).toBe(0);
    expect(result.currentProfile.totalXp).toBe(100);
    expect(result.submission.replayed).toBeFalse();
  });

  it('continues official submission when the initial profile snapshot is unavailable', () => {
    let result: any;
    service.submitWithProfileSnapshot('fee-trap', 'attempt-key', {}).subscribe(value => result = value);
    http.expectOne('http://localhost:8081/api/academy/missions/profile').flush('unavailable', { status: 503, statusText: 'Unavailable' });
    http.expectOne('http://localhost:8081/api/academy/missions/fee-trap/attempts').flush({ attempt: { passed: true }, replayed: false });
    http.expectOne('http://localhost:8081/api/academy/missions/profile').flush({ totalXp: 100, badges: [], competencies: [], missions: [] });

    expect(result.previousProfile).toBeNull();
    expect(result.currentProfile.totalXp).toBe(100);
    expect(result.submission.attempt.passed).toBeTrue();
  });

  it('does not refresh the profile after an unsuccessful official mission attempt', () => {
    let result: any;
    service.submitWithProfileSnapshot('survive-crash', 'attempt-key', {}).subscribe(value => result = value);
    http.expectOne('http://localhost:8081/api/academy/missions/profile').flush({ totalXp: 0, badges: [], competencies: [], missions: [] });
    http.expectOne('http://localhost:8081/api/academy/missions/survive-crash/attempts').flush({ attempt: { passed: false }, replayed: false });

    expect(result.currentProfile).toBeNull();
    expect(result.submission.attempt.passed).toBeFalse();
  });
});
