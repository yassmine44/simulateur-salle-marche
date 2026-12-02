import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import {
  AcademyBadge, AcademyCompetency, AcademyMissionService, AcademyProfile,
  MissionAttempt, MissionSummary
} from '../../services/academy-mission.service';
import { CourseBadge } from '../../models/academy-learning.models';
import { FormationService } from '../../services/formation.service';

@Component({
  selector: 'app-mission-progress',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './mission-progress.component.html',
  styleUrl: './mission-progress.component.scss'
})
export class MissionProgressComponent implements OnInit {
  loading = true;
  error = '';
  profile: AcademyProfile | null = null;
  history: MissionAttempt[] = [];
  courseBadges: CourseBadge[] = [];

  constructor(private readonly service: AcademyMissionService, private readonly formation: FormationService) {}
  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.error = '';
    forkJoin({ profile: this.service.academyProfile(), history: this.service.history(), courseBadges: this.formation.certificationBadges().pipe(catchError(() => of([] as CourseBadge[]))) }).subscribe({
      next: data => { this.profile = data.profile; this.history = data.history; this.courseBadges = data.courseBadges; this.loading = false; },
      error: error => { this.profile = null; this.history = []; this.error = this.errorMessage(error); this.loading = false; }
    });
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) return 'Ta session a expiré ou tu n’es pas connecté. Connecte-toi puis réessaie.';
      if (error.status === 403) return 'Ton compte n’est pas autorisé à consulter cette progression.';
      if (error.status === 404) return 'L’API Academy demandée est introuvable sur le serveur. Vérifie que le backend lancé inclut F5.1/F5.2, puis redémarre-le.';
      if (error.status >= 500) return 'Le serveur Academy a rencontré une erreur. Réessaie plus tard ou consulte les journaux du backend.';
      if (error.status === 0) return 'Le serveur Academy est injoignable. Vérifie qu’il fonctionne sur le port 8081.';
    }
    return 'La progression Academy est momentanément indisponible. Réessaie.';
  }

  routeFor(id: string): string {
    return ({
      'protect-capital': '/app/formation/mission/protege-ton-capital',
      'fee-trap': '/app/formation/mission/piege-des-frais',
      'survive-crash': '/app/formation/mission/survivre-au-crash'
    } as Record<string, string>)[id] ?? '/app/formation/missions';
  }

  passedCount(attempt: MissionAttempt): number { return attempt.criteria.filter(c => c.passed && c.applicable).length; }
  applicableCount(attempt: MissionAttempt): number { return attempt.criteria.filter(c => c.applicable).length; }
  missionTitle(id: string): string { return this.profile?.missions.find(mission => mission.missionId === id)?.title ?? id; }
  earnedBadges(): AcademyBadge[] { return this.profile?.badges.filter(badge => badge.earned) ?? []; }
  lockedBadges(): AcademyBadge[] { return this.profile?.badges.filter(badge => !badge.earned) ?? []; }
  competencyStatus(skill: AcademyCompetency): string { return skill.evaluated ? (skill.missionPassed ? 'Mission réussie' : 'Mission évaluée, réussite non validée') : 'Non évaluée'; }
  missionStatus(mission: MissionSummary): string { return mission.everPassed ? 'Réussie' : mission.attemptCount === 0 ? 'Non tentée' : 'À retravailler'; }

  get attemptedMissionCount(): number { return this.profile?.missions.filter(mission => mission.attemptCount > 0).length ?? 0; }
  get passedMissionCount(): number { return this.profile?.missions.filter(mission => mission.everPassed).length ?? 0; }
  get evaluatedCompetencyCount(): number { return this.profile?.competencies.filter(skill => skill.evaluated).length ?? 0; }
  get nextMission(): MissionSummary | null { return this.profile?.missions.find(mission => !mission.everPassed) ?? null; }

  recommendationReason(mission: MissionSummary): string {
    return mission.attemptCount === 0
      ? 'Cette mission n’a pas encore été tentée. Découvre les critères et valide tes premiers acquis.'
      : 'Cette mission a déjà été évaluée sans être validée. Reprends les critères indiqués dans ton bilan.';
  }

  skillAction(skill: AcademyCompetency): string {
    if (!skill.evaluated) return 'Découvrir la mission';
    return skill.missionPassed ? 'Rejouer la mission' : 'Revoir la mission';
  }

  badgeIcon(key: string): string {
    return ({
      'risk-guardian': '◈',
      'cost-analyst': '⌁',
      'crash-survivor': '↘',
      'academy-mission-master': '✦'
    } as Record<string, string>)[key] ?? '◇';
  }
}
