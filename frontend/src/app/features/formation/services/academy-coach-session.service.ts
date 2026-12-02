import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AcademyCoachService, CoachReply, CoachTurn } from './academy-coach.service';
import { CoachContentBlock, parseCoachMarkdown } from '../pages/learning-coach/learning-coach.markdown';

export interface AcademyCoachMessage extends CoachTurn {
  id: number;
  lessonTitle?: string | null;
  disclaimer?: string;
  competencyContextUsed?: boolean;
  blocks?: CoachContentBlock[];
}

/** In-memory Academy chat shared by the full page and the floating widget. */
@Injectable({ providedIn: 'root' })
export class AcademyCoachSessionService {
  messages: AcademyCoachMessage[] = [];
  question = '';
  busy = false;
  error = '';
  private nextId = 1;
  private version = 0;

  constructor(private readonly coach: AcademyCoachService) {}

  send(lessonId: number | null): void {
    const text = this.question.trim();
    if (!text || text.length > 1000 || this.busy) return;

    const turns: CoachTurn[] = this.messages.slice(-8).map(({ role, content }) => ({ role, content }));
    const userId = this.nextId++;
    const version = this.version;
    this.messages = [...this.messages, { id: userId, role: 'user', content: text }];
    this.question = '';
    this.error = '';
    this.busy = true;

    this.coach.ask({ lessonId, question: text, recentTurns: turns }).subscribe({
      next: response => {
        if (version !== this.version) return;
        this.messages = [...this.messages, this.toMessage(response)];
        this.busy = false;
      },
      error: err => {
        if (version !== this.version) return;
        this.messages = this.messages.filter(message => message.id !== userId);
        this.question = text;
        this.error = this.messageFor(err);
        this.busy = false;
      }
    });
  }

  newConversation(): void {
    this.version++;
    this.messages = [];
    this.question = '';
    this.error = '';
    this.busy = false;
    this.nextId = 1;
  }

  private toMessage(response: CoachReply): AcademyCoachMessage {
    return {
      id: this.nextId++, role: 'assistant', content: response.reply,
      blocks: parseCoachMarkdown(response.reply),
      lessonTitle: response.lessonContextUsed ? response.lessonTitle : null,
      competencyContextUsed: response.competencyContextUsed,
      disclaimer: response.disclaimer
    };
  }

  private messageFor(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 503) return error.error?.detail ?? 'Le tuteur IA n’est pas configuré ou le fournisseur est momentanément indisponible.';
    if (error instanceof HttpErrorResponse && error.status === 429) return 'Tu as atteint la limite de questions pour cette minute. Réessaie bientôt.';
    if (error instanceof HttpErrorResponse && error.status === 401) return 'Connecte-toi pour utiliser le tuteur Academy.';
    if (error instanceof HttpErrorResponse && error.status === 404) return 'Cette leçon est introuvable ou n’est pas publiée.';
    return 'La réponse du tuteur est indisponible pour le moment. Vérifie ta connexion et réessaie.';
  }
}
