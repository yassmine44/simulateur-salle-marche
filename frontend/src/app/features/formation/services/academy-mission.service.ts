import { Injectable } from '@angular/core';
import { CourseBadge } from '../models/academy-learning.models';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, switchMap } from 'rxjs';

export interface MissionCriterion { id: string; label: string; competencyId: string; applicable: boolean; passed: boolean; weight: number; explanation: string; }
export interface MissionAttempt { id: number; clientAttemptId: string; missionId: string; scenarioVersion: string; completedAt: string; scorePercent: number; passed: boolean; answers: Record<string, unknown>; criteria: MissionCriterion[]; }
export interface MissionSubmission { attempt: MissionAttempt; replayed: boolean; }
export interface MissionSummary { missionId: string; title: string; scenarioVersion: string; attemptCount: number; bestScorePercent: number | null; lastScorePercent: number | null; lastPassed: boolean | null; lastCompletedAt: string | null; competencies: string[]; everPassed: boolean; }
export interface MissionProgress { availableMissionCount: number; attemptedMissionCount: number; passedMissionCount: number; totalAttempts: number; completionPercent: number; }
export interface AcademyLevel { key: string; title: string; minimumXp: number; nextLevelXp: number | null; progressPercent: number; xpWithinLevel: number; xpToNextLevel: number; }
export interface AcademyBadge { key: string; title: string; description: string; condition: string; earned: boolean; awardedAt: string | null; }
export interface AcademyCompetency { key: string; title: string; description: string; evaluated: boolean; bestScorePercent: number | null; masteryLevel: string | null; missionPassed: boolean; linkedMissionIds: string[]; }
export interface AcademyProfile { totalXp: number; level: AcademyLevel; badges: AcademyBadge[]; courseBadges?: CourseBadge[]; competencies: AcademyCompetency[]; missions: MissionSummary[]; }
export interface MissionSubmissionWithProfiles {
  submission: MissionSubmission;
  previousProfile: AcademyProfile | null;
  currentProfile: AcademyProfile | null;
}

@Injectable({ providedIn: 'root' })
export class AcademyMissionService {
  private readonly baseUrl = 'http://localhost:8081/api/academy/missions';
  constructor(private readonly http: HttpClient) {}

  submit(missionId: string, clientAttemptId: string, answers: Record<string, unknown>): Observable<MissionSubmission> {
    return this.http.post<MissionSubmission>(`${this.baseUrl}/${encodeURIComponent(missionId)}/attempts`, { clientAttemptId, answers }, { withCredentials: true });
  }

  submitWithProfileSnapshot(missionId: string, clientAttemptId: string, answers: Record<string, unknown>): Observable<MissionSubmissionWithProfiles> {
    return this.academyProfile().pipe(
      catchError(() => of(null)),
      switchMap(previousProfile => this.submit(missionId, clientAttemptId, answers).pipe(
        switchMap(submission => {
          if (!submission.attempt.passed) {
            return of({ submission, previousProfile, currentProfile: null });
          }
          return this.academyProfile().pipe(
            map(currentProfile => ({ submission, previousProfile, currentProfile })),
            catchError(() => of({ submission, previousProfile, currentProfile: null }))
          );
        })
      ))
    );
  }
  history(): Observable<MissionAttempt[]> { return this.http.get<MissionAttempt[]>(`${this.baseUrl}/attempts`, { withCredentials: true }); }
  summaries(): Observable<MissionSummary[]> { return this.http.get<MissionSummary[]>(`${this.baseUrl}/summary`, { withCredentials: true }); }
  progress(): Observable<MissionProgress> { return this.http.get<MissionProgress>(`${this.baseUrl}/progress`, { withCredentials: true }); }
  academyProfile(): Observable<AcademyProfile> { return this.http.get<AcademyProfile>(`${this.baseUrl}/profile`, { withCredentials: true }); }
}
