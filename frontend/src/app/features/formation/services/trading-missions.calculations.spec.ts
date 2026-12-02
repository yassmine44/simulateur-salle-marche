import { calculateDrawdown, calculateProfitLoss } from './academy-lab.calculations';
import {
  CRASH_PORTFOLIOS,
  CRASH_RISK_LIMIT_PERCENT,
  evaluateCrashMission,
  evaluateFeeTrapMission,
  FEE_TRAP_TRANSACTIONS
} from './trading-missions.calculations';

const validFeeAnswer = (overrides: Partial<Parameters<typeof evaluateFeeTrapMission>[0]> = {}) => ({
  netAnswers: { 'micro-move': -10, 'steady-move': 35, 'wide-move': 32 },
  selectedTransactionId: 'steady-move',
  justification: 'Les frais réduisent le brut et modifient mon classement net.',
  ...overrides
});

const validCrashAnswer = (overrides: Partial<Parameters<typeof evaluateCrashMission>[0]> = {}) => ({
  peakAnswer: 11400,
  drawdownAnswer: -7.55,
  selectedPortfolioId: 'balanced',
  justification: 'Je retiens le profil équilibré sous la limite de drawdown.',
  ...overrides
});

describe('Trading Mission Center calculations', () => {
  describe('Le piège des frais', () => {
    it('shows that a positive gross profit can become a net loss after fees', () => {
      const result = calculateProfitLoss(10, 10.2, 100, 15, 15);
      expect(result.grossProfitLoss).toBe(20);
      expect(result.netProfitLoss).toBe(-10);
      expect(result.netReturnPercent).toBeCloseTo(-0.99, 2);
    });

    it('supports zero fees and high fees with net return calculated on committed capital', () => {
      const noFees = calculateProfitLoss(10, 10.2, 100, 0, 0);
      expect(noFees.netProfitLoss).toBe(20);
      expect(noFees.netReturnPercent).toBe(2);
      const highFees = calculateProfitLoss(10, 10.2, 100, 30, 30);
      expect(highFees.netProfitLoss).toBe(-40);
      expect(highFees.totalFees).toBe(60);
    });

    it('calculates each fixed transaction and selects the highest net result', () => {
      const result = evaluateFeeTrapMission(validFeeAnswer());
      expect(result.valid).toBeTrue();
      expect(result.lines.map(line => line.calculation.netProfitLoss)).toEqual([-10, 35, 32]);
      expect(result.bestTransactionId).toBe('steady-move');
      expect(result.completed).toBeTrue();
    });

    it('flags incorrect net answers and a wrong best transaction choice', () => {
      const result = evaluateFeeTrapMission(validFeeAnswer({
        netAnswers: { 'micro-move': 20, 'steady-move': 35, 'wide-move': 32 },
        selectedTransactionId: 'micro-move'
      }));
      expect(result.valid).toBeTrue();
      expect(result.lines[0].answerCorrect).toBeFalse();
      expect(result.criteria.find(item => item.id === 'best-net')?.passed).toBeFalse();
      expect(result.completed).toBeFalse();
    });

    it('rejects missing values, an unknown transaction and a short justification', () => {
      expect(evaluateFeeTrapMission(validFeeAnswer({ netAnswers: { 'micro-move': null, 'steady-move': 35, 'wide-move': 32 } })).valid).toBeTrue();
      expect(evaluateFeeTrapMission(validFeeAnswer({ selectedTransactionId: 'unknown' })).valid).toBeFalse();
      expect(evaluateFeeTrapMission(validFeeAnswer({ justification: 'Trop court' })).valid).toBeFalse();
      expect(FEE_TRAP_TRANSACTIONS).toHaveSize(3);
    });
  });

  describe('Survivre au crash', () => {
    it('identifies zero and large drawdowns from peak to trough', () => {
      expect(calculateDrawdown([100, 110, 120]).maximumDrawdownPercent).toBe(0);
      expect(calculateDrawdown([100, 120, 90, 110]).maximumDrawdownPercent).toBeCloseTo(-25, 8);
    });

    it('compares profiles under the explicit limit and selects the best eligible return', () => {
      const result = evaluateCrashMission(validCrashAnswer());
      expect(result.valid).toBeTrue();
      expect(result.recommendedPortfolioId).toBe('balanced');
      expect(result.portfolioMetrics.find(item => item.portfolio.id === 'balanced')?.metrics.peakValue).toBe(11400);
      expect(result.portfolioMetrics.find(item => item.portfolio.id === 'balanced')?.metrics.maximumDrawdownPercent).toBeCloseTo(-7.55, 1);
      expect(result.portfolioMetrics.find(item => item.portfolio.id === 'aggressive')?.withinLimit).toBeFalse();
      expect(result.completed).toBeTrue();
      expect(CRASH_RISK_LIMIT_PERCENT).toBe(10);
      expect(CRASH_PORTFOLIOS).toHaveSize(3);
    });

    it('flags incorrect peak and drawdown answers and a risk-incompatible portfolio', () => {
      const result = evaluateCrashMission(validCrashAnswer({ peakAnswer: 12000, drawdownAnswer: -15, selectedPortfolioId: 'aggressive' }));
      expect(result.valid).toBeTrue();
      expect(result.criteria.find(item => item.id === 'peak')?.passed).toBeFalse();
      expect(result.criteria.find(item => item.id === 'drawdown')?.passed).toBeFalse();
      expect(result.criteria.find(item => item.id === 'risk-limit')?.passed).toBeFalse();
      expect(result.completed).toBeFalse();
    });

    it('rejects invalid answers, unknown profiles and insufficient justification', () => {
      expect(evaluateCrashMission(validCrashAnswer({ peakAnswer: null })).valid).toBeFalse();
      expect(evaluateCrashMission(validCrashAnswer({ drawdownAnswer: Number.NaN })).valid).toBeFalse();
      expect(evaluateCrashMission(validCrashAnswer({ selectedPortfolioId: 'missing' })).valid).toBeFalse();
      expect(evaluateCrashMission(validCrashAnswer({ justification: 'Trop court' })).valid).toBeFalse();
    });
  });
});
