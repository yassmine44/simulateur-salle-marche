import { SurviveCrashComponent } from './survive-crash.component';
import { AcademyMissionService } from '../../services/academy-mission.service';
import { of } from 'rxjs';

describe('SurviveCrashComponent', () => {
  it('restarts numerical answers, selected portfolio, justification and debrief', () => {
    const service = jasmine.createSpyObj<AcademyMissionService>('AcademyMissionService', ['submitWithProfileSnapshot']);
    service.submitWithProfileSnapshot.and.returnValue(of({ submission: { attempt: {} as any, replayed: false }, previousProfile: null, currentProfile: null }));
    const component = new SurviveCrashComponent(service);
    component.peakAnswer = 11400;
    component.drawdownAnswer = -7.55;
    component.selectedPortfolioId = 'balanced';
    component.justification = 'Le profil équilibre risque et rendement.';
    component.runMission();
    expect(component.result).not.toBeNull();

    component.restart();

    expect(component.peakAnswer).toBeNull();
    expect(component.drawdownAnswer).toBeNull();
    expect(component.selectedPortfolioId).toBe('');
    expect(component.justification).toBe('');
    expect(component.result).toBeNull();
    expect(component.canLaunch).toBeFalse();
  });
});
