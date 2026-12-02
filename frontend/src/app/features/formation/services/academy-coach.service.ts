import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CoachTurn { role: 'user' | 'assistant'; content: string; }
export interface CoachReply { reply: string; lessonContextUsed: boolean; lessonTitle: string | null; competencyContextUsed: boolean; disclaimer: string; }
export interface CoachRequest { lessonId: number | null; question: string; recentTurns: CoachTurn[]; }

@Injectable({ providedIn: 'root' })
export class AcademyCoachService {
  private readonly endpoint = 'http://localhost:8081/api/academy/coach/chat';
  constructor(private readonly http: HttpClient) {}
  ask(request: CoachRequest): Observable<CoachReply> {
    return this.http.post<CoachReply>(this.endpoint, request, { withCredentials: true });
  }
}
