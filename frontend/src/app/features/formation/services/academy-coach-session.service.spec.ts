import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { AcademyCoachService, CoachReply, CoachRequest } from './academy-coach.service';
import { AcademyCoachSessionService } from './academy-coach-session.service';

describe('AcademyCoachSessionService', () => {
  let service: AcademyCoachSessionService;
  let coach: jasmine.SpyObj<AcademyCoachService>;

  beforeEach(() => {
    coach = jasmine.createSpyObj<AcademyCoachService>('AcademyCoachService', ['ask']);
    coach.ask.and.returnValue(of(reply()));
    TestBed.configureTestingModule({ providers: [AcademyCoachSessionService, { provide: AcademyCoachService, useValue: coach }] });
    service = TestBed.inject(AcademyCoachSessionService);
  });

  it('sends only on explicit action and includes the verified lesson id', () => {
    expect(coach.ask).not.toHaveBeenCalled();
    service.question = 'Explique cette leçon.';
    service.send(18);
    expect(coach.ask).toHaveBeenCalledWith({ lessonId: 18, question: 'Explique cette leçon.', recentTurns: [] } satisfies CoachRequest);
    expect(service.messages.map(message => message.role)).toEqual(['user', 'assistant']);
    expect(service.messages[1].lessonTitle).toBe('Le risque');
  });

  it('uses general mode without claiming unavailable page context', () => {
    service.question = 'Comment fonctionne un drawdown ?';
    service.send(null);
    expect(coach.ask).toHaveBeenCalledWith({ lessonId: null, question: 'Comment fonctionne un drawdown ?', recentTurns: [] });
  });

  it('restores the draft and presents retryable provider errors', () => {
    coach.ask.and.returnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    service.question = 'Explique le risque.';
    service.send(null);
    expect(service.question).toBe('Explique le risque.');
    expect(service.error).toContain('indisponible');
    expect(service.messages).toEqual([]);
  });

  it('shares history until reset and ignores responses from a cleared session', () => {
    const pending = new Subject<CoachReply>();
    coach.ask.and.returnValue(pending);
    service.question = 'Question';
    service.send(null);
    service.newConversation();
    pending.next(reply());
    expect(service.messages).toEqual([]);
    expect(service.busy).toBeFalse();
  });
});

function reply(): CoachReply {
  return { reply: 'Explication.', lessonContextUsed: true, lessonTitle: 'Le risque', competencyContextUsed: false, disclaimer: 'Éducatif.' };
}
