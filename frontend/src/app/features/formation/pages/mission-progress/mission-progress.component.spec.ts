import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AcademyMissionService, AcademyProfile, MissionAttempt } from '../../services/academy-mission.service';
import { MissionProgressComponent } from './mission-progress.component';
import { FormationService } from '../../services/formation.service';
import { CourseBadge } from '../../models/academy-learning.models';

const profile: AcademyProfile = {
  totalXp: 0,
  level: { key: 'explorer', title: 'Explorateur', minimumXp: 0, nextLevelXp: 100, progressPercent: 0, xpWithinLevel: 0, xpToNextLevel: 100 },
  badges: [{ key: 'risk-guardian', title: 'Risk Guardian', description: 'Gestion du risque.', condition: 'Réussir Protecte ton capital.', earned: false, awardedAt: null }],
  competencies: [{ key: 'risk-management', title: 'Gestion du risque', description: 'Scénarios de mission.', evaluated: false, bestScorePercent: null, masteryLevel: null, missionPassed: false, linkedMissionIds: ['protect-capital'] }],
  missions: [{ missionId: 'protect-capital', title: 'Protège ton capital', scenarioVersion: '1.0', attemptCount: 0, bestScorePercent: null, lastScorePercent: null, lastPassed: null, lastCompletedAt: null, competencies: ['risk-management'], everPassed: false }]
};

describe('MissionProgressComponent', () => {
  let fixture: ComponentFixture<MissionProgressComponent>;
  let service: jasmine.SpyObj<AcademyMissionService>;
  let formation: jasmine.SpyObj<FormationService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<AcademyMissionService>('AcademyMissionService', ['academyProfile', 'history']);
    service.academyProfile.and.returnValue(of(profile));
    service.history.and.returnValue(of([]));
    formation = jasmine.createSpyObj<FormationService>('FormationService', ['certificationBadges']);
    formation.certificationBadges.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [MissionProgressComponent],
      providers: [provideRouter([]), { provide: AcademyMissionService, useValue: service }, { provide: FormationService, useValue: formation }]
    }).compileComponents();
    fixture = TestBed.createComponent(MissionProgressComponent);
  });

  it('shows backend empty states, locked badge and unevaluated competency without a fake score', () => {
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('0 XP');
    expect(text).toContain('Non évaluée');
    expect(text).toContain('Verrouillé');
    expect(text).toContain('Non évalué');
  });

  it('shows API errors and provides a retry action', () => {
    service.academyProfile.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Progression indisponible');
    expect(fixture.nativeElement.textContent).toContain('port 8081');
    expect(fixture.nativeElement.textContent).not.toContain('Connecte-toi');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('explains authentication, authorization, missing endpoint and server errors distinctly', () => {
    for (const [status, expected] of [
      [401, 'Connecte-toi'], [403, 'pas autorisé'], [404, 'inclut F5.1/F5.2'], [500, 'erreur']
    ] as const) {
      service.academyProfile.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      fixture.componentInstance.load();
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain(expected);
    }
  });

  it('renders authoritative XP, earned badges and evaluated competencies from the Academy profile API', () => {
    service.academyProfile.and.returnValue(of({
      ...profile,
      totalXp: 100,
      badges: [{ ...profile.badges[0], earned: true, awardedAt: '2026-01-02T10:00:00Z' }],
      competencies: [{ ...profile.competencies[0], evaluated: true, bestScorePercent: 80, masteryLevel: 'Confirmée', missionPassed: true }]
    }));
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('100 XP');
    expect(text).toContain('Risk Guardian');
    expect(text).toContain('80 %');
    expect(text).toContain('Confirmée');
  });

  it('shows only backend-confirmed course certification badges separately from mission badges', () => {
    const badge: CourseBadge = { key: 'course-1-mastery', title: 'Foundations Mastery', description: 'Examen final réussi.', courseId: 1, courseTitle: 'Bases', awardedAt: '2026-02-03T10:00:00Z' };
    formation.certificationBadges.and.returnValue(of([badge]));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Badges de formation');
    expect(fixture.nativeElement.textContent).toContain('Foundations Mastery');
    expect(fixture.nativeElement.textContent).toContain('Examen final réussi.');
  });

  it('recommends an unsuccessful real mission for a learner with zero XP without inventing a score', () => {
    service.academyProfile.and.returnValue(of({
      ...profile,
      missions: [{ ...profile.missions[0], attemptCount: 1, bestScorePercent: 35, lastScorePercent: 35, lastPassed: false, everPassed: false }]
    }));
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('0 XP');
    expect(text).toContain('Protège ton capital');
    expect(text).toContain('Reprendre la mission');
    expect(text).toContain('sans être validée');
    expect(fixture.componentInstance.nextMission?.missionId).toBe('protect-capital');
  });

  it('shows each official mission result and leaves an unattempted mission without a fabricated score', () => {
    service.academyProfile.and.returnValue(of({
      ...profile,
      missions: [
        { ...profile.missions[0], attemptCount: 1, bestScorePercent: 60, lastScorePercent: 60, lastPassed: false, everPassed: false },
        { ...profile.missions[0], missionId: 'fee-trap', title: 'Le piège des frais', attemptCount: 2, bestScorePercent: 90, lastScorePercent: 75, lastPassed: false, everPassed: true },
        { ...profile.missions[0], missionId: 'survive-crash', title: 'Survivre au crash', attemptCount: 0, bestScorePercent: null, lastScorePercent: null, lastPassed: null, everPassed: false }
      ]
    }));
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('60 %');
    expect(text).toContain('90 %');
    expect(text).toContain('Le piège des frais');
    expect(text).toContain('Survivre au crash');
    expect(text).toContain('Pas encore évaluée');
    expect(fixture.componentInstance.nextMission?.missionId).toBe('protect-capital');
  });

  it('refreshes the backend profile and maps mission links', () => {
    fixture.detectChanges();
    fixture.componentInstance.load();
    expect(service.academyProfile).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.routeFor('fee-trap')).toBe('/app/formation/mission/piege-des-frais');
  });
});
