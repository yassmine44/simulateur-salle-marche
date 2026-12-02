import { FeeTrapComponent } from './fee-trap.component';
import { AcademyMissionService } from '../../services/academy-mission.service';
import { of } from 'rxjs';

describe('FeeTrapComponent', () => {
  it('restarts answers, transaction selection, justification and debrief', () => {
    const service = jasmine.createSpyObj<AcademyMissionService>('AcademyMissionService', ['submitWithProfileSnapshot']);
    service.submitWithProfileSnapshot.and.returnValue(of({ submission: { attempt: {} as any, replayed: false }, previousProfile: null, currentProfile: null }));
    const component = new FeeTrapComponent(service);
    component.netAnswers = { 'micro-move': -10, 'steady-move': 35, 'wide-move': 32 };
    component.selectedTransactionId = 'steady-move';
    component.justification = 'Les frais influencent mon classement.';
    component.runMission();
    expect(component.result).not.toBeNull();

    component.restart();

    expect(Object.values(component.netAnswers)).toEqual([null, null, null]);
    expect(component.selectedTransactionId).toBe('');
    expect(component.justification).toBe('');
    expect(component.result).toBeNull();
    expect(component.canLaunch).toBeFalse();
  });
});
