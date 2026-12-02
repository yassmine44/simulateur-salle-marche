import { CommonModule } from '@angular/common';
import { AfterViewChecked, Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AcademyCoachSessionService, AcademyCoachMessage } from '../../services/academy-coach-session.service';

@Component({
  selector: 'app-learning-coach', standalone: true, imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './learning-coach.component.html', styleUrl: './learning-coach.component.scss'
})
export class LearningCoachComponent implements OnInit, AfterViewChecked {
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(AcademyCoachSessionService);
  lessonId: number | null = null;
  private scrollPending = false;
  private followLatest = true;
  private previousMessageCount = 0;
  @ViewChild('conversationScroller') private conversationScroller?: ElementRef<HTMLDivElement>;
  readonly suggestions = [
    'Explique-moi le drawdown simplement.',
    'Comment calculer un risque par position ?',
    'Pourquoi le résultat net tient-il compte des frais ?',
    'Pose-moi une question pour vérifier ma compréhension.'
  ];

  get question(): string { return this.session.question; }
  set question(value: string) { this.session.question = value; }
  get messages(): AcademyCoachMessage[] { return this.session.messages; }
  get busy(): boolean { return this.session.busy; }
  get error(): string { return this.session.error; }

  ngOnInit(): void {
    const raw = this.route.snapshot.queryParamMap.get('lessonId');
    const parsed = raw === null ? null : Number(raw);
    this.lessonId = parsed !== null && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }

  ngAfterViewChecked(): void {
    if (this.messages.length !== this.previousMessageCount) {
      this.previousMessageCount = this.messages.length;
      this.scrollPending = this.followLatest;
    }
    if (!this.scrollPending || !this.followLatest) return;
    this.scrollPending = false;
    const scroller = this.conversationScroller?.nativeElement;
    if (scroller) scroller.scrollTo({ top: scroller.scrollHeight });
  }

  onConversationScroll(event: Event): void {
    const scroller = event.target as HTMLElement | null;
    if (!scroller) return;
    this.followLatest = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 72;
  }
  useSuggestion(value: string): void { this.question = value; }

  send(): void {
    this.followLatest = true;
    this.scrollPending = true;
    this.session.send(this.lessonId);
  }

  newConversation(): void {
    this.scrollPending = false;
    this.previousMessageCount = 0;
    this.followLatest = true;
    this.session.newConversation();
  }
}
