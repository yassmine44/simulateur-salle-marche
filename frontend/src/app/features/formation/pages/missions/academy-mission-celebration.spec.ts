import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AcademyMissionService, AcademyProfile, MissionSubmissionWithProfiles } from '../../services/academy-mission.service';
import { ProtectCapitalComponent } from '../protect-capital/protect-capital.component';
import { FeeTrapComponent } from '../fee-trap/fee-trap.component';
import { SurviveCrashComponent } from '../survive-crash/survive-crash.component';

const ids = ['protect-capital', 'fee-trap', 'survive-crash'];
const badgeRows = [
  ['risk-guardian', 'Risk Guardian'], ['cost-analyst', 'Cost Analyst'],
  ['crash-survivor', 'Crash Survivor'], ['academy-mission-master', 'Academy Mission Master']
];

function snapshot(xp: number, passed: string[], earned: string[]): AcademyProfile {
  return {
    totalXp: xp,
    level: { key: 'explorer', title: 'Explorateur', minimumXp: 0, nextLevelXp: 100, progressPercent: 0, xpWithinLevel: 0, xpToNextLevel: 100 },
    badges: badgeRows.map(([key, title]) => ({ key, title, description: `${title} officiel.`, condition: 'Réussite officielle.', earned: earned.includes(key), awardedAt: earned.includes(key) ? '2026-01-01T00:00:00Z' : null })),
    competencies: [],
    missions: ids.map(missionId => ({ missionId, title: missionId, scenarioVersion: '1.0', attemptCount: 0, bestScorePercent: null, lastScorePercent: null, lastPassed: null, lastCompletedAt: null, competencies: [], everPassed: passed.includes(missionId) }))
  };
}

function successfulSubmission(missionId: string, replayed = false): MissionSubmissionWithProfiles {
  const badgeKeys: Record<string, string> = { 'protect-capital': 'risk-guardian', 'fee-trap': 'cost-analyst', 'survive-crash': 'crash-survivor' };
  const badgeKey = badgeKeys[missionId];
  const badgeTitle = badgeRows.find(([key]) => key === badgeKey)?.[1] ?? '';
  const before = snapshot(0, [], []);
  const after = snapshot(100, [missionId], [badgeKey]);
  after.badges = after.badges.map(badge => badge.key === badgeKey ? { ...badge, title: badgeTitle } : badge);
  return { submission: { attempt: { id: 1, clientAttemptId: 'attempt', missionId, scenarioVersion: '1.0', completedAt: '2026-01-02T00:00:00Z', scorePercent: 100, passed: true, answers: {}, criteria: [] }, replayed }, previousProfile: before, currentProfile: after };
}

describe('Academy mission celebration integration', () => {
  let missionService: jasmine.SpyObj<AcademyMissionService>;

  beforeEach(async () => {
    missionService = jasmine.createSpyObj<AcademyMissionService>('AcademyMissionService', ['submitWithProfileSnapshot']);
    await TestBed.configureTestingModule({
      imports: [ProtectCapitalComponent, FeeTrapComponent, SurviveCrashComponent],
      providers: [provideRouter([]), { provide: AcademyMissionService, useValue: missionService }]
    }).compileComponents();
  });

  it('shows Risk Guardian and the confirmed XP after the protect-capital endpoint succeeds', () => {
    missionService.submitWithProfileSnapshot.and.returnValue(of(successfulSubmission('protect-capital')));
    const fixture = TestBed.createComponent(ProtectCapitalComponent);
    const component = fixture.componentInstance;
    component.justification = 'Le budget reste adapté à mon risque.';
    component.setStopGuaranteesRisk('false');
    fixture.detectChanges();
    component.runMission();
    fixture.detectChanges();

    expect(component.celebration?.badges[0].title).toBe('Risk Guardian');
    expect(fixture.nativeElement.textContent).toContain('+100 XP');
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('shows Cost Analyst after the official fee-trap response', () => {
    missionService.submitWithProfileSnapshot.and.returnValue(of(successfulSubmission('fee-trap')));
    const fixture = TestBed.createComponent(FeeTrapComponent);
    const component = fixture.componentInstance;
    component.netAnswers = { 'micro-move': -10, 'steady-move': 35, 'wide-move': 32 };
    component.selectedTransactionId = 'steady-move';
    component.justification = 'Je compare les résultats nets.';
    fixture.detectChanges();
    component.runMission();
    fixture.detectChanges();

    expect(component.celebration?.badges[0].title).toBe('Cost Analyst');
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('shows Crash Survivor after the official survive-crash response', () => {
    missionService.submitWithProfileSnapshot.and.returnValue(of(successfulSubmission('survive-crash')));
    const fixture = TestBed.createComponent(SurviveCrashComponent);
    const component = fixture.componentInstance;
    component.peakAnswer = 11400;
    component.drawdownAnswer = -7.55;
    component.selectedPortfolioId = 'balanced';
    component.justification = 'Le rendement respecte ma limite.';
    fixture.detectChanges();
    component.runMission();
    fixture.detectChanges();

    expect(component.celebration?.badges[0].title).toBe('Crash Survivor');
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('does not report success or show rewards when the API submission fails', () => {
    missionService.submitWithProfileSnapshot.and.returnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    const fixture = TestBed.createComponent(FeeTrapComponent);
    const component = fixture.componentInstance;
    component.netAnswers = { 'micro-move': -10, 'steady-move': 35, 'wide-move': 32 };
    component.selectedTransactionId = 'steady-move';
    component.justification = 'Je compare les résultats nets.';
    fixture.detectChanges();
    component.runMission();
    fixture.detectChanges();

    expect(component.savedAttempt).toBeNull();
    expect(component.celebration).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('aucune récompense n’est annoncée');
  });

  it('does not celebrate an idempotent retry even if the response contains a newly earned badge', () => {
    missionService.submitWithProfileSnapshot.and.returnValue(of(successfulSubmission('protect-capital', true)));
    const fixture = TestBed.createComponent(ProtectCapitalComponent);
    const component = fixture.componentInstance;
    component.justification = 'Le budget reste adapté à mon risque.';
    component.setStopGuaranteesRisk('false');
    fixture.detectChanges();
    component.runMission();
    fixture.detectChanges();

    expect(component.celebration).toBeNull();
    expect(component.officialFeedback).toContain('déjà enregistrée');
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });
});
