import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AcademyCoachService, CoachReply, CoachRequest } from '../../services/academy-coach.service';
import { LearningCoachComponent } from './learning-coach.component';

describe('LearningCoachComponent', () => {
  let fixture: ComponentFixture<LearningCoachComponent>;
  let service: jasmine.SpyObj<AcademyCoachService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<AcademyCoachService>('AcademyCoachService', ['ask']);
    service.ask.and.returnValue(of(reply()));
    await TestBed.configureTestingModule({
      imports: [LearningCoachComponent],
      providers: [
        provideRouter([]),
        { provide: AcademyCoachService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => key === 'lessonId' ? '18' : null } } } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(LearningCoachComponent);
    fixture.detectChanges();
  });

  it('sends a question with the current lesson id and renders the backend answer as plain text', () => {
    fixture.componentInstance.question = 'Explique le drawdown.';
    fixture.componentInstance.send();
    expect(service.ask).toHaveBeenCalledWith({ lessonId: 18, question: 'Explique le drawdown.', recentTurns: [] } satisfies CoachRequest);
    expect(fixture.componentInstance.messages.length).toBe(2);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="log"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Réponse à visée éducative');
  });

  it('renders coach Markdown structurally and keeps model HTML as text', () => {
    service.ask.and.returnValue(of({
      ...reply(),
      reply: '## Définition\n\n**Drawdown** depuis un sommet.\n- Pic : `12 000 €`\n- Creux : `9 000 €`\n\n<img src=x onerror=alert(1)>'
    }));
    fixture.componentInstance.question = 'Explique le drawdown.';
    fixture.componentInstance.send();
    fixture.detectChanges();
    const answer = fixture.nativeElement.querySelector('.formatted-answer') as HTMLElement;
    expect(answer.querySelector('h3')?.textContent).toContain('Définition');
    expect(answer.querySelector('strong')?.textContent).toBe('Drawdown');
    expect(answer.querySelector('ul li code')?.textContent).toBe('12 000 €');
    expect(answer.querySelector('img')).toBeNull();
    expect(answer.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('prevents concurrent sends and ignores a response after starting a new chat', () => {
    const pending = new Subject<CoachReply>();
    service.ask.and.returnValue(pending);
    fixture.componentInstance.question = 'Question';
    fixture.componentInstance.send();
    fixture.componentInstance.question = 'Deuxième envoi';
    fixture.componentInstance.send();
    expect(service.ask).toHaveBeenCalledTimes(1);
    fixture.componentInstance.newConversation();
    pending.next(reply());
    expect(fixture.componentInstance.messages).toEqual([]);
    expect(fixture.componentInstance.busy).toBeFalse();
  });

  it('follows new replies only while the learner is reading the latest messages', () => {
    const firstReply = new Subject<CoachReply>();
    service.ask.and.returnValue(firstReply);
    fixture.componentInstance.question = 'Première question';
    fixture.componentInstance.send();
    fixture.detectChanges();
    const scroller = fixture.nativeElement.querySelector('.conversation') as HTMLDivElement;
    Object.defineProperties(scroller, {
      scrollHeight: { configurable: true, value: 1000 },
      clientHeight: { configurable: true, value: 300 },
      scrollTop: { configurable: true, writable: true, value: 700 }
    });
    const scrollSpy = spyOn(scroller, 'scrollTo').and.stub();

    fixture.componentInstance.onConversationScroll({ target: scroller } as unknown as Event);
    firstReply.next(reply());
    fixture.detectChanges();
    expect(scrollSpy).toHaveBeenCalledWith({ top: 1000 });

    const secondReply = new Subject<CoachReply>();
    service.ask.and.returnValue(secondReply);
    fixture.componentInstance.question = 'Deuxième question';
    fixture.componentInstance.send();
    fixture.detectChanges();
    const afterSendScrolls = scrollSpy.calls.count();
    scroller.scrollTop = 120;
    fixture.componentInstance.onConversationScroll({ target: scroller } as unknown as Event);
    secondReply.next(reply());
    fixture.detectChanges();
    expect(scrollSpy.calls.count()).toBe(afterSendScrolls);
  });

  it('shows configuration errors, restores the question for retry, and resets the session locally', () => {
    service.ask.and.returnValue(throwError(() => new HttpErrorResponse({ status: 503, error: { detail: 'Le tuteur IA Academy n’est pas configuré.' } })));
    fixture.componentInstance.question = 'Explique ma réponse.';
    fixture.componentInstance.send();
    expect(fixture.componentInstance.error).toContain('pas configuré');
    expect(fixture.componentInstance.question).toBe('Explique ma réponse.');
    expect(fixture.componentInstance.messages).toEqual([]);
    fixture.componentInstance.newConversation();
    expect(fixture.componentInstance.error).toBe('');
    expect(fixture.componentInstance.question).toBe('');
  });
});

function reply(): CoachReply {
  return { reply: 'Le drawdown est le recul depuis un sommet.', lessonContextUsed: true, lessonTitle: 'Le drawdown', competencyContextUsed: true, disclaimer: 'Réponse à visée éducative.' };
}
