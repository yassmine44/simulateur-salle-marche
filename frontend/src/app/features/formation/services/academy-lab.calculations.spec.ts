import {
  calculateDrawdown,
  calculatePositionSizing,
  calculateProfitLoss
} from './academy-lab.calculations';

describe('academy lab financial calculations', () => {
  describe('calculatePositionSizing', () => {
    it('limits whole-share quantity by both risk budget and available capital', () => {
      const byRisk = calculatePositionSizing(10000, 1, 100, 95);
      expect(byRisk.valid).toBeTrue();
      expect(byRisk.riskBudget).toBe(100);
      expect(byRisk.riskPerShare).toBe(5);
      expect(byRisk.quantity).toBe(20);
      expect(byRisk.requiredCapital).toBe(2000);
      expect(byRisk.theoreticalLoss).toBe(100);

      const byCapital = calculatePositionSizing(1000, 10, 300, 290);
      expect(byCapital.quantity).toBe(3);
      expect(byCapital.requiredCapital).toBe(900);
      expect(byCapital.theoreticalLoss).toBe(30);

      const reference = calculatePositionSizing(10000, 1, 50, 48);
      expect(reference.riskBudget).toBe(100);
      expect(reference.riskPerShare).toBe(2);
      expect(reference.quantity).toBe(50);
      expect(reference.requiredCapital).toBe(2500);
      expect(reference.theoreticalLoss).toBe(100);
    });

    it('returns zero whole shares when the risk allowance is below one share risk', () => {
      const result = calculatePositionSizing(1000, 0.1, 500, 400);
      expect(result.valid).toBeTrue();
      expect(result.quantity).toBe(0);
      expect(result.theoreticalLoss).toBe(0);
    });

    it('rejects invalid prices, risk percentages and non-finite inputs', () => {
      expect(calculatePositionSizing(0, 1, 100, 90).valid).toBeFalse();
      expect(calculatePositionSizing(1000, 0, 100, 90).valid).toBeFalse();
      expect(calculatePositionSizing(1000, 101, 100, 90).valid).toBeFalse();
      expect(calculatePositionSizing(1000, 1, 100, 100).valid).toBeFalse();
      expect(calculatePositionSizing(1000, 1, 100, 110).valid).toBeFalse();
      expect(calculatePositionSizing(Number.NaN, 1, 100, 90).valid).toBeFalse();
    });
  });

  describe('calculateProfitLoss', () => {
    it('calculates gross and net gains after fees', () => {
      const result = calculateProfitLoss(100, 110, 10, 2.5, 2.5);
      expect(result.valid).toBeTrue();
      expect(result.invested).toBe(1000);
      expect(result.grossProfitLoss).toBe(100);
      expect(result.totalFees).toBe(5);
      expect(result.netProfitLoss).toBe(95);
      expect(result.netReturnPercent).toBeCloseTo(9.48, 2);

      const feesTurnGrossProfitIntoNetLoss = calculateProfitLoss(10, 10.2, 100, 15, 15);
      expect(feesTurnGrossProfitIntoNetLoss.grossProfitLoss).toBe(20);
      expect(feesTurnGrossProfitIntoNetLoss.totalFees).toBe(30);
      expect(feesTurnGrossProfitIntoNetLoss.netProfitLoss).toBe(-10);
    });

    it('handles losses, flat prices and fee-only losses', () => {
      expect(calculateProfitLoss(100, 90, 2, 0, 0).netProfitLoss).toBe(-20);
      expect(calculateProfitLoss(100, 100, 1, 0, 0).netProfitLoss).toBe(0);
      expect(calculateProfitLoss(100, 100, 1, 1, 2).netProfitLoss).toBe(-3);
    });

    it('rejects zero prices, zero quantity and negative fees', () => {
      expect(calculateProfitLoss(0, 10, 1, 0, 0).valid).toBeFalse();
      expect(calculateProfitLoss(10, 10, 0, 0, 0).valid).toBeFalse();
      expect(calculateProfitLoss(10, 10, 1, -1, 0).valid).toBeFalse();
      expect(calculateProfitLoss(10, 10, Number.POSITIVE_INFINITY, 0, 0).valid).toBeFalse();
    });
  });

  describe('calculateDrawdown', () => {
    it('calculates total performance, running peak, per-period drawdown and maximum drawdown', () => {
      const result = calculateDrawdown([100, 120, 90, 110]);
      expect(result.valid).toBeTrue();
      expect(result.totalPerformancePercent).toBeCloseTo(10, 10);
      expect(result.peakValue).toBe(120);
      expect(result.drawdownsPercent[0]).toBe(0);
      expect(result.drawdownsPercent[2]).toBeCloseTo(-25, 10);
      expect(result.maximumDrawdownPercent).toBeCloseTo(-25, 10);

      const capitalAndHistoricalPeakAreDistinct = calculateDrawdown([10000, 12000, 9000]);
      expect(capitalAndHistoricalPeakAreDistinct.peakValue).toBe(12000);
      expect(capitalAndHistoricalPeakAreDistinct.totalPerformancePercent).toBeCloseTo(-10, 10);
      expect(capitalAndHistoricalPeakAreDistinct.drawdownsPercent[2]).toBe(-25);
      expect(capitalAndHistoricalPeakAreDistinct.maximumDrawdownPercent).toBe(-25);
    });

    it('handles a new high with no drawdown and rejects invalid series', () => {
      expect(calculateDrawdown([100, 110, 120]).maximumDrawdownPercent).toBe(0);
      expect(calculateDrawdown([100]).valid).toBeFalse();
      expect(calculateDrawdown([100, 0]).valid).toBeFalse();
      expect(calculateDrawdown([100, Number.NaN]).valid).toBeFalse();
    });
  });
});
