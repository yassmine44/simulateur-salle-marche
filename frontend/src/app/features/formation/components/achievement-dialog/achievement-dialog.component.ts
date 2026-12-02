import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AcademyBadge } from '../../services/academy-mission.service';
import { CourseBadge } from '../../models/academy-learning.models';

export interface AchievementCelebration {
  missionTitle: string;
  badges: AcademyBadge[];
  newlyAwardedXp: number | null;
  masterUnlocked: boolean;
}

export interface CertificationCelebration { courseTitle: string; scorePercent: number; badge: CourseBadge; }

@Component({
  selector: 'app-achievement-dialog',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './achievement-dialog.component.html',
  styleUrl: './achievement-dialog.component.scss'
})
export class AchievementDialogComponent implements AfterViewInit {
  @Input() celebration: AchievementCelebration | null = null;
  @Input() certification: CertificationCelebration | null = null;
  @Output() dismissed = new EventEmitter<void>();
  @ViewChild('dialogPanel') private dialogPanel?: ElementRef<HTMLElement>;

  get hasPositiveXp(): boolean {
    return (this.celebration?.newlyAwardedXp ?? 0) > 0;
  }

  ngAfterViewInit(): void {
    requestAnimationFrame(() => this.dialogPanel?.nativeElement.focus());
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.celebration && !this.certification) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.dismissed.emit();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = this.dialogPanel?.nativeElement.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === this.dialogPanel?.nativeElement)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

}
