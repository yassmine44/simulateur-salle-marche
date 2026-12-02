import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AcademyCoachSessionService } from '../../services/academy-coach-session.service';
import { AcademyFloatingCoachComponent } from './academy-floating-coach.component';

describe('AcademyFloatingCoachComponent', () => {
  let fixture: ComponentFixture<AcademyFloatingCoachComponent>;
  let session: jasmine.SpyObj<AcademyCoachSessionService>;
  let router: Router;

  beforeEach(async () => {
    sessionStorage.removeItem('six7-academy-coach-invited');
    session = jasmine.createSpyObj<AcademyCoachSessionService>('AcademyCoachSessionService', ['send', 'newConversation'], {
      messages: [], question: '', busy: false, error: ''
    });
    await TestBed.configureTestingModule({
      imports: [AcademyFloatingCoachComponent],
      providers: [provideRouter([
        { path: 'app/formation/lesson/:id', component: EmptyRouteComponent },
        { path: 'app/formation/lab', component: EmptyRouteComponent }
      ]), { provide: AcademyCoachSessionService, useValue: session }]
    }).compileComponents();
    router = TestBed.inject(Router);
    await router.navigateByUrl('/app/formation/lesson/18');
    fixture = TestBed.createComponent(AcademyFloatingCoachComponent);
    fixture.detectChanges();
  });

  it('opens and closes without sending a request, and reopens as a compact bubble', () => {
    expect(session.send).not.toHaveBeenCalled();
    fixture.componentInstance.openPanel();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    fixture.componentInstance.closePanel();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.coach-bubble')).not.toBeNull();
    expect(session.send).not.toHaveBeenCalled();
  });

  it('shows one discreet first-entry invitation without making an AI request', () => {
    expect(fixture.nativeElement.querySelector('.invitation')?.textContent).toContain('Bonjour');
    expect(sessionStorage.getItem('six7-academy-coach-invited')).toBe('1');
    expect(session.send).not.toHaveBeenCalled();
    fixture.componentInstance.dismissInvitation();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.invitation')).toBeNull();
  });

  it('passes the current lesson identifier only when the learner sends a question', async () => {
    fixture.componentInstance.send();
    expect(session.send).toHaveBeenCalledWith(18);
    await router.navigateByUrl('/app/formation/lab');
    fixture.componentInstance.send();
    expect(session.send).toHaveBeenCalledWith(null);
  });

  it('offers the existing full coach route and keeps session reset explicit', () => {
    fixture.componentInstance.openPanel();
    fixture.detectChanges();
    const fullCoachLink = fixture.nativeElement.querySelector('a[routerLink="/app/formation/coach"]') as HTMLAnchorElement;
    expect(fullCoachLink).not.toBeNull();
    expect(fullCoachLink.href).toContain('/app/formation/coach?lessonId=18');
    fixture.componentInstance.session.newConversation();
    expect(session.newConversation).toHaveBeenCalled();
  });
});

@Component({ standalone: true, template: '' })
class EmptyRouteComponent {}
