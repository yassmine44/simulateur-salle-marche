import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  calculateDrawdown,
  calculatePositionSizing,
  calculateProfitLoss,
  SIMULATED_TRAJECTORIES
} from '../../services/academy-lab.calculations';

type Workshop = 'sizing' | 'pnl' | 'drawdown';

@Component({
  selector: 'app-academy-lab',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './academy-lab.component.html',
  styleUrl: './academy-lab.component.scss'
})
export class AcademyLabComponent {
  activeWorkshop: Workshop = 'sizing';

  capital = 10000;
  riskPercent = 1;
  entryPrice = 100;
  stopPrice = 95;

  buyPrice = 100;
  sellPrice = 108;
  quantity = 25;
  buyFee = 2;
  sellFee = 2;

  readonly trajectories = SIMULATED_TRAJECTORIES;
  selectedTrajectoryId = SIMULATED_TRAJECTORIES[0].id;
  challengeFeedback = '';
  challengeCorrect: boolean | null = null;
  challengeAnswer: string | null = null;

  get sizing() {
    return calculatePositionSizing(this.capital, this.riskPercent, this.entryPrice, this.stopPrice);
  }

  get pnl() {
    return calculateProfitLoss(this.buyPrice, this.sellPrice, this.quantity, this.buyFee, this.sellFee);
  }

  get selectedTrajectory() {
    return this.trajectories.find(item => item.id === this.selectedTrajectoryId) ?? this.trajectories[0];
  }

  get drawdown() {
    return calculateDrawdown(this.selectedTrajectory.values);
  }

  get challengeOptions(): { label: string; value: string }[] {
    switch (this.activeWorkshop) {
      case 'sizing': return [
        { label: 'Non, le risque et le capital imposent tous deux une limite.', value: 'both' },
        { label: 'Oui, le budget de risque est la seule limite.', value: 'risk' }
      ];
      case 'pnl': return [
        { label: 'Oui, le P&L brut inclut déjà les frais.', value: 'yes' },
        { label: 'Non, les frais sont déduits pour obtenir le net.', value: 'no' }
      ];
      default: return [
        { label: 'La perte depuis un sommet précédent.', value: 'peak' },
        { label: 'La performance entre le début et la fin.', value: 'total' }
      ];
    }
  }

  get chartPaths(): { id: string; label: string; path: string; color: string }[] {
    const colors: Record<string, string> = { steady: '#19b6a5', volatile: '#6c8cf5', recovery: '#f1a84a' };
    return this.trajectories.map(series => ({
      id: series.id,
      label: series.label,
      color: colors[series.id],
      path: this.valuePath(series.values)
    }));
  }

  get drawdownAreaPath(): string {
    const values = this.drawdown.drawdownsPercent;
    if (!values.length) return '';
    const x = (index: number) => 44 + index * (552 / (values.length - 1));
    const maxDepth = Math.max(10, Math.abs(this.drawdown.maximumDrawdownPercent));
    const y = (value: number) => 226 + Math.abs(value) / maxDepth * 74;
    const firstX = x(0);
    const lastX = x(values.length - 1);
    return `M ${firstX} 226 ${values.map((value, index) => `L ${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ')} L ${lastX} 226 Z`;
  }

  get riskVisualWidth(): number {
    return this.sizing.valid ? Math.min(100, Math.max(5, this.sizing.riskPerShare / this.entryPrice * 100)) : 0;
  }

  get pnlVisualWidth(): number {
    return this.pnl.valid && this.pnl.invested > 0
      ? Math.min(100, Math.max(2, Math.abs(this.pnl.netProfitLoss) / this.pnl.invested * 400))
      : 0;
  }

  selectWorkshop(workshop: Workshop): void {
    this.activeWorkshop = workshop;
    this.clearChallenge();
  }

  onTabKeydown(event: KeyboardEvent): void {
    const tabs: { id: Workshop; element: HTMLButtonElement }[] = Array.from(
      (event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]')
    ).map((element, index) => ({
      id: (['sizing', 'pnl', 'drawdown'] as Workshop[])[index],
      element
    }));
    const current = tabs.findIndex(tab => tab.id === this.activeWorkshop);
    let next = current;
    if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    this.selectWorkshop(tabs[next].id);
    tabs[next].element.focus();
  }

  answerChallenge(value: string): void {
    this.challengeAnswer = value;
    const correct = this.activeWorkshop === 'sizing' ? value === 'both'
      : this.activeWorkshop === 'pnl' ? value === 'no'
      : value === 'peak';
    this.challengeCorrect = correct;
    this.challengeFeedback = correct
      ? 'Exact. Garde cette distinction en tête pour interpréter le résultat.'
      : this.activeWorkshop === 'sizing'
        ? 'La quantité retenue doit respecter à la fois le budget de risque et le capital disponible.'
        : this.activeWorkshop === 'pnl'
          ? 'Le P&L brut compare les prix avant frais. Le P&L net déduit les frais d’achat et de vente.'
          : 'Le drawdown mesure la baisse depuis un sommet antérieur, tandis que la performance compare début et fin.';
  }

  resetWorkshop(): void {
    if (this.activeWorkshop === 'sizing') {
      this.capital = 10000; this.riskPercent = 1; this.entryPrice = 100; this.stopPrice = 95;
    } else if (this.activeWorkshop === 'pnl') {
      this.buyPrice = 100; this.sellPrice = 108; this.quantity = 25; this.buyFee = 2; this.sellFee = 2;
    } else {
      this.selectedTrajectoryId = this.trajectories[0].id;
    }
    this.clearChallenge();
  }

  clearChallenge(): void {
    this.challengeFeedback = '';
    this.challengeCorrect = null;
    this.challengeAnswer = null;
  }

  private valuePath(values: number[]): string {
    const low = Math.min(...this.trajectories.flatMap(series => series.values));
    const high = Math.max(...this.trajectories.flatMap(series => series.values));
    const spread = high - low || 1;
    return values.map((value, index) => {
      const x = 44 + index * (552 / (values.length - 1));
      const y = 24 + (high - value) / spread * 148;
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
  }
}
