import { CommonModule } from '@angular/common';
import { AfterViewChecked, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AcademyCoachSessionService } from '../../services/academy-coach-session.service';

@Component({
  selector: 'app-academy-floating-coach',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './academy-floating-coach.component.html',
  styleUrl: './academy-floating-coach.component.scss'
})
export class AcademyFloatingCoachComponent implements OnInit, OnDestroy, AfterViewChecked {
  readonly session = inject(AcademyCoachSessionService);
  private readonly router = inject(Router);
  private routeSubscription?: Subscription;
  @ViewChild('panel') private panel?: ElementRef<HTMLElement>;
  @ViewChild('conversation') private conversation?: ElementRef<HTMLDivElement>;
  @ViewChild('bubble') private bubble?: ElementRef<HTMLButtonElement>;
  open = false;
  invitationVisible = false;
  lessonId: number | null = null;
  followLatest = true;
  private previousMessageCount = 0;
  private scrollPending = false;

  readonly suggestions = [
    'Explique-moi cette notion simplement.',
    'Résume cette leçon en quelques points.',
    'Donne-moi un exemple pédagogique.',
    'Pose-moi une question pour vérifier ma compréhension.'
  ];

  ngOnInit(): void {
    this.syncRoute();
    this.routeSubscription = this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(() => this.syncRoute());
    try {
      if (!sessionStorage.getItem('six7-academy-coach-invited')) {
        this.invitationVisible = true;
        sessionStorage.setItem('six7-academy-coach-invited', '1');
      }
    } catch { /* Storage may be disabled; the invitation is still non-blocking. */ }
  }

  ngOnDestroy(): void { this.routeSubscription?.unsubscribe(); }

  ngAfterViewChecked(): void {
    if (this.session.messages.length !== this.previousMessageCount) {
      this.previousMessageCount = this.session.messages.length;
      this.scrollPending = this.followLatest;
    }
    if (!this.scrollPending || !this.followLatest) return;
    this.scrollPending = false;
    const scroller = this.conversation?.nativeElement;
    if (scroller) scroller.scrollTo({ top: scroller.scrollHeight });
  }

  openPanel(): void {
    this.invitationVisible = false;
    this.open = true;
    setTimeout(() => this.panel?.nativeElement.querySelector<HTMLElement>('textarea')?.focus());
  }

  closePanel(): void {
    this.open = false;
    setTimeout(() => this.bubble?.nativeElement.focus());
  }
  dismissInvitation(): void { this.invitationVisible = false; }
  useSuggestion(value: string): void { this.session.question = value; }
  send(): void { this.followLatest = true; this.scrollPending = true; this.session.send(this.lessonId); }

  onScroll(event: Event): void {
    const element = event.target as HTMLElement;
    this.followLatest = element.scrollHeight - element.scrollTop - element.clientHeight <= 72;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { if (this.open) this.closePanel(); }

  private syncRoute(): void {
    const match = this.router.url.match(/\/app\/formation\/lesson\/(\d+)(?:[?#]|$)/);
    const parsed = match ? Number(match[1]) : NaN;
    this.lessonId = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
}
