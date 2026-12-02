import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AchievementDialogComponent } from '../../components/achievement-dialog/achievement-dialog.component';
import { AchievementCelebration, buildAchievementCelebration, evaluateOfficialMissionAchievement, officialMissionFeedback } from '../../services/academy-achievements';
import { calculateDrawdown } from '../../services/academy-lab.calculations';
import { AcademyMissionService, MissionAttempt } from '../../services/academy-mission.service';
import {
  CRASH_PORTFOLIOS,
  CRASH_RISK_LIMIT_PERCENT,
  CrashMissionResult,
  evaluateCrashMission
} from '../../services/trading-missions.calculations';

@Component({
  selector: 'app-survive-crash-mission',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AchievementDialogComponent],
  templateUrl: './survive-crash.component.html',
  styleUrl: './survive-crash.component.scss'
})
export class SurviveCrashComponent {
  readonly portfolios = CRASH_PORTFOLIOS;
  readonly riskLimit = CRASH_RISK_LIMIT_PERCENT;
  peakAnswer: number | null = null;
  drawdownAnswer: number | null = null;
  selectedPortfolioId = '';
  justification = '';
  result: CrashMissionResult | null = null;
  savedAttempt: MissionAttempt | null = null;
  saving = false;
  saveError = '';
  officialFeedback = '';
  celebration: AchievementCelebration | null = null;
  private clientAttemptId = crypto.randomUUID();
  private focusReturnElement: HTMLElement | null = null;

  constructor(private readonly missionService: AcademyMissionService) {}

  get chartPaths() {
    const colors: Record<string, string> = { defensive: '#19b6a5', balanced: '#6c8cf5', aggressive: '#e78957' };
    return this.portfolios.map(portfolio => ({
      portfolio,
      color: colors[portfolio.id],
      valuePath: this.makeValuePath(portfolio.values),
      drawdownPath: this.makeDrawdownPath(portfolio.values)
    }));
  }

  get balancedMetrics() {
    const portfolio = this.portfolios.find(item => item.id === 'balanced')!;
    return calculateDrawdown(portfolio.values);
  }

  get selectedPortfolio() {
    return this.portfolios.find(item => item.id === this.selectedPortfolioId) ?? null;
  }

  get canLaunch(): boolean {
    return typeof this.peakAnswer === 'number' && Number.isFinite(this.peakAnswer)
      && typeof this.drawdownAnswer === 'number' && Number.isFinite(this.drawdownAnswer)
      && !!this.selectedPortfolioId && this.justification.trim().length >= 12;
  }

  runMission(): void {
    if (!this.canLaunch || this.saving) return;
    const answers = {
      peakAnswer: this.peakAnswer,
      drawdownAnswer: this.drawdownAnswer,
      selectedPortfolioId: this.selectedPortfolioId,
      justification: this.justification
    };
    this.result = evaluateCrashMission(answers);
    this.saving = true;
    this.saveError = '';
    this.officialFeedback = '';
    this.celebration = null;
    this.focusReturnElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const attemptKey = this.clientAttemptId;
    this.missionService.submitWithProfileSnapshot('survive-crash', attemptKey, answers).subscribe({
      next: context => {
        if (attemptKey !== this.clientAttemptId) return;
        this.savedAttempt = context.submission.attempt;
        this.saving = false;
        const achievement = evaluateOfficialMissionAchievement('survive-crash', context);
        this.officialFeedback = officialMissionFeedback(achievement);
        this.celebration = buildAchievementCelebration('Survivre au crash', achievement);
      },
      error: (error: HttpErrorResponse) => { if (attemptKey === this.clientAttemptId) { this.saving = false; this.saveError = error.status === 401 ? 'Connecte-toi pour enregistrer cette tentative.' : 'Enregistrement impossible. Réessaie sans modifier tes réponses.'; } }
    });
  }

  clearResult(): void { if (this.result || this.savedAttempt) this.clientAttemptId = crypto.randomUUID(); this.result = null; this.savedAttempt = null; this.saveError = ''; this.officialFeedback = ''; this.celebration = null; this.saving = false; }

  closeCelebration(): void {
    this.celebration = null;
    requestAnimationFrame(() => {
      if (this.focusReturnElement?.isConnected) this.focusReturnElement.focus();
    });
  }

  restart(): void {
    this.clientAttemptId = crypto.randomUUID();
    this.peakAnswer = null;
    this.drawdownAnswer = null;
    this.selectedPortfolioId = '';
    this.justification = '';
    this.result = null;
    this.savedAttempt = null;
    this.saveError = '';
    this.officialFeedback = '';
    this.celebration = null;
  }

  private makeValuePath(values: number[]): string {
    const all = this.portfolios.flatMap(item => item.values);
    const min = Math.min(...all);
    const spread = Math.max(...all) - min || 1;
    return values.map((value, index) => {
      const x = 40 + index * (540 / (values.length - 1));
      const y = 20 + (Math.max(...all) - value) / spread * 110;
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
  }

  private makeDrawdownPath(values: number[]): string {
    const drawdowns = calculateDrawdown(values).drawdownsPercent;
    const depth = Math.max(...this.portfolios.map(item => Math.abs(calculateDrawdown(item.values).maximumDrawdownPercent)), 1);
    return drawdowns.map((value, index) => {
      const x = 40 + index * (540 / (drawdowns.length - 1));
      const y = 180 + Math.abs(value) / depth * 55;
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
  }
}
