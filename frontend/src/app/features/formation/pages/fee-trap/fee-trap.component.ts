import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AchievementDialogComponent } from '../../components/achievement-dialog/achievement-dialog.component';
import { AchievementCelebration, buildAchievementCelebration, evaluateOfficialMissionAchievement, officialMissionFeedback } from '../../services/academy-achievements';
import { calculateProfitLoss } from '../../services/academy-lab.calculations';
import { AcademyMissionService, MissionAttempt } from '../../services/academy-mission.service';
import {
  evaluateFeeTrapMission,
  FeeTrapResult,
  FEE_TRAP_TRANSACTIONS
} from '../../services/trading-missions.calculations';

function blankAnswers(): Record<string, number | null> {
  return Object.fromEntries(FEE_TRAP_TRANSACTIONS.map(transaction => [transaction.id, null]));
}

@Component({
  selector: 'app-fee-trap-mission',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AchievementDialogComponent],
  templateUrl: './fee-trap.component.html',
  styleUrl: './fee-trap.component.scss'
})
export class FeeTrapComponent {
  readonly transactions = FEE_TRAP_TRANSACTIONS;
  netAnswers: Record<string, number | null> = blankAnswers();
  selectedTransactionId = '';
  justification = '';
  result: FeeTrapResult | null = null;
  savedAttempt: MissionAttempt | null = null;
  saving = false;
  saveError = '';
  officialFeedback = '';
  celebration: AchievementCelebration | null = null;
  private clientAttemptId = crypto.randomUUID();
  private focusReturnElement: HTMLElement | null = null;

  constructor(private readonly missionService: AcademyMissionService) {}

  get previews() {
    return this.transactions.map(transaction => ({
      transaction,
      calculation: calculateProfitLoss(transaction.buyPrice, transaction.sellPrice, transaction.quantity, transaction.buyFee, transaction.sellFee)
    }));
  }

  get canLaunch(): boolean {
    return this.transactions.every(transaction => typeof this.netAnswers[transaction.id] === 'number' && Number.isFinite(this.netAnswers[transaction.id]))
      && !!this.selectedTransactionId && this.justification.trim().length >= 12;
  }

  runMission(): void {
    if (!this.canLaunch || this.saving) return;
    const answers = {
      netAnswers: { ...this.netAnswers },
      selectedTransactionId: this.selectedTransactionId,
      justification: this.justification
    };
    this.result = evaluateFeeTrapMission(answers);
    this.saving = true;
    this.saveError = '';
    this.officialFeedback = '';
    this.celebration = null;
    this.focusReturnElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const attemptKey = this.clientAttemptId;
    this.missionService.submitWithProfileSnapshot('fee-trap', attemptKey, answers).subscribe({
      next: context => {
        if (attemptKey !== this.clientAttemptId) return;
        this.savedAttempt = context.submission.attempt;
        this.saving = false;
        const achievement = evaluateOfficialMissionAchievement('fee-trap', context);
        this.officialFeedback = officialMissionFeedback(achievement);
        this.celebration = buildAchievementCelebration('Le piège des frais', achievement);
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
    this.netAnswers = blankAnswers();
    this.selectedTransactionId = '';
    this.justification = '';
    this.result = null;
    this.savedAttempt = null;
    this.saveError = '';
    this.officialFeedback = '';
    this.celebration = null;
  }
}
