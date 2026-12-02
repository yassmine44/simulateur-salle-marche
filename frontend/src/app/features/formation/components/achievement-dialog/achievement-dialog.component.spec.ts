import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AcademyBadge } from '../../services/academy-mission.service';
import { AchievementCelebration, AchievementDialogComponent } from './achievement-dialog.component';

const riskBadge: AcademyBadge = {
  key: 'risk-guardian', title: 'Risk Guardian', description: 'Maîtrise du risque.',
  condition: 'Réussite officielle.', earned: true, awardedAt: '2026-01-02T00:00:00Z'
};

describe('AchievementDialogComponent', () => {
  let fixture: ComponentFixture<AchievementDialogComponent>;
  let component: AchievementDialogComponent;
  const celebration: AchievementCelebration = {
    missionTitle: 'Protège ton capital', badges: [riskBadge], newlyAwardedXp: 100, masterUnlocked: false
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AchievementDialogComponent],
      providers: [provideRouter([])]
    }).compileComponents();
    fixture = TestBed.createComponent(AchievementDialogComponent);
    component = fixture.componentInstance;
    component.celebration = celebration;
    fixture.detectChanges();
  });

  it('renders the confirmed badge and real XP in a labelled modal', () => {
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    const text = dialog.textContent ?? '';
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('achievement-title');
    expect(text).toContain('Félicitations !');
    expect(text).toContain('Mission réussie');
    expect(text).toContain('Risk Guardian');
    expect(text).toContain('+100 XP');
    expect(fixture.nativeElement.querySelector('.profile-button').getAttribute('href')).toBe('/app/formation/missions/progression');
  });

  it('closes on Escape and traps keyboard focus inside the dialog', () => {
    const dismissed = jasmine.createSpy('dismissed');
    component.dismissed.subscribe(dismissed);
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    const close = fixture.nativeElement.querySelector('.close-dialog') as HTMLButtonElement;
    const continueButton = fixture.nativeElement.querySelector('.continue-button') as HTMLButtonElement;

    continueButton.focus();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true });
    document.dispatchEvent(tab);
    expect(document.activeElement).toBe(close);

    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBeTrue();
    expect(dismissed).toHaveBeenCalledTimes(1);
    expect(dialog.getAttribute('tabindex')).toBe('-1');
  });

  it('shows the special master distinction without inventing XP', () => {
    component.celebration = {
      missionTitle: 'Survivre au crash',
      badges: [riskBadge, { ...riskBadge, key: 'academy-mission-master', title: 'Academy Mission Master' }],
      newlyAwardedXp: 0,
      masterUnlocked: true
    };
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(fixture.nativeElement.querySelector('.achievement-dialog').classList).toContain('master-dialog');
    expect(text).toContain('Academy Mission Master');
    expect(text).toContain('n’ajoute aucun XP');
    expect(text).not.toContain('+0 XP');
  });
});
