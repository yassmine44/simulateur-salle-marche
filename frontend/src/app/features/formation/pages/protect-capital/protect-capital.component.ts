import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AchievementDialogComponent } from '../../components/achievement-dialog/achievement-dialog.component';
import { buildAchievementCelebration, evaluateOfficialMissionAchievement, officialMissionFeedback, AchievementCelebration } from '../../services/academy-achievements';
import { calculatePositionSizing } from '../../services/academy-lab.calculations';
import { AcademyMissionService, MissionAttempt } from '../../services/academy-mission.service';
import {
  MISSION_CAPITAL,
  MISSION_MAX_RISK_AMOUNT,
  PROTECT_CAPITAL_SCENARIO,
  ProtectCapitalInput,
  ProtectCapitalResult,
  runProtectCapitalMission
} from '../../services/protect-capital-mission';

@Component({
  selector: 'app-protect-capital',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AchievementDialogComponent],
  templateUrl: './protect-capital.component.html',
  styleUrl: './protect-capital.component.scss'
})
export class ProtectCapitalComponent {
  readonly capital = MISSION_CAPITAL;
  readonly maxRiskAmount = MISSION_MAX_RISK_AMOUNT;
  readonly scenario = PROTECT_CAPITAL_SCENARIO;
  readonly chartPoints = '38,145 160,94 282,119 404,178 526,153 648,57';

  decision: ProtectCapitalInput['decision'] = 'BUY';
  riskPercent = 1;
  stopPrice = 48;
  quantity = 50;
  justification = '';
  stopGuaranteesRisk: boolean | null = null;
  stopGuaranteesRiskChoice: string | null = null;
  result: ProtectCapitalResult | null = null;
  savedAttempt: MissionAttempt | null = null;
  saving = false;
  saveError = '';
  officialFeedback = '';
  celebration: AchievementCelebration | null = null;
  private clientAttemptId = crypto.randomUUID();
  private focusReturnElement: HTMLElement | null = null;

  constructor(private readonly missionService: AcademyMissionService) {}

  get sizing() {
    return calculatePositionSizing(this.capital, this.riskPercent, this.scenario.entryPrice, this.stopPrice);
  }

  get theoreticalRisk(): number {
    return this.decision === 'BUY' && this.sizing.valid
      ? this.quantity * this.sizing.riskPerShare
      : 0;
  }

  get riskBarWidth(): number {
    return Math.min(100, this.theoreticalRisk / this.maxRiskAmount * 100);
  }

  get canLaunch(): boolean {
    if (this.justification.trim().length < 12 || this.stopGuaranteesRisk === null) return false;
    if (this.decision === 'NO_TRADE') return true;
    return this.sizing.valid && Number.isInteger(this.quantity) && this.quantity > 0;
  }

  runMission(): void {
    if (!this.canLaunch || this.saving) return;
    const input = {
      decision: this.decision,
      riskPercent: this.riskPercent,
      stopPrice: this.stopPrice,
      quantity: this.quantity,
      justification: this.justification,
      stopGuaranteesRisk: this.stopGuaranteesRisk
    };
    this.result = runProtectCapitalMission(input);
    this.saving = true;
    this.saveError = '';
    this.officialFeedback = '';
    this.celebration = null;
    this.focusReturnElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const attemptKey = this.clientAttemptId;
    this.missionService.submitWithProfileSnapshot('protect-capital', attemptKey, input as unknown as Record<string, unknown>).subscribe({
      next: context => {
        if (attemptKey !== this.clientAttemptId) return;
        this.savedAttempt = context.submission.attempt;
        this.saving = false;
        const achievement = evaluateOfficialMissionAchievement('protect-capital', context);
        this.officialFeedback = officialMissionFeedback(achievement);
        this.celebration = buildAchievementCelebration('Protège ton capital', achievement);
      },
      error: (error: HttpErrorResponse) => { if (attemptKey === this.clientAttemptId) { this.saving = false; this.saveError = error.status === 401 ? 'Connecte-toi pour enregistrer cette tentative.' : 'Enregistrement impossible. Réessaie sans modifier tes réponses.'; } }
    });
  }

  clearResult(): void {
    if (this.result || this.savedAttempt) this.clientAttemptId = crypto.randomUUID();
    this.result = null;
    this.savedAttempt = null;
    this.saveError = '';
    this.officialFeedback = '';
    this.celebration = null;
    this.saving = false;
  }

  closeCelebration(): void {
    this.celebration = null;
    requestAnimationFrame(() => {
      if (this.focusReturnElement?.isConnected) this.focusReturnElement.focus();
    });
  }

  setStopGuaranteesRisk(value: string | null): void {
    this.stopGuaranteesRiskChoice = value;
    this.stopGuaranteesRisk = value === null ? null : value === 'true';
  }

  restart(): void {
    this.clientAttemptId = crypto.randomUUID();
    this.decision = 'BUY';
    this.riskPercent = 1;
    this.stopPrice = 48;
    this.quantity = 50;
    this.justification = '';
    this.stopGuaranteesRisk = null;
    this.stopGuaranteesRiskChoice = null;
    this.result = null;
    this.savedAttempt = null;
    this.saveError = '';
    this.officialFeedback = '';
    this.celebration = null;
  }
}
