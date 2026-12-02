import {
  MISSION_CAPITAL,
  ProtectCapitalInput,
  runProtectCapitalMission
} from './protect-capital-mission';

const validInput = (overrides: Partial<ProtectCapitalInput> = {}): ProtectCapitalInput => ({
  decision: 'BUY',
  riskPercent: 1,
  stopPrice: 45,
  quantity: 20,
  justification: 'Je limite le risque au budget prévu et choisis un stop cohérent.',
  stopGuaranteesRisk: false,
  ...overrides
});

describe('runProtectCapitalMission', () => {
  it('simulates a winning position and evaluates the plan rather than profit', () => {
    const result = runProtectCapitalMission(validInput());
    expect(result.valid).toBeTrue();
    expect(result.exitPrice).toBe(54);
    expect(result.realizedProfitLoss).toBe(80);
    expect(result.virtualCapitalAfter).toBe(MISSION_CAPITAL + 80);
    expect(result.completed).toBeTrue();
  });

  it('can pass the risk rubric on a losing trade with valid sizing', () => {
    const result = runProtectCapitalMission(validInput({ stopPrice: 49, quantity: 100 }));
    expect(result.valid).toBeTrue();
    expect(result.stopTriggered).toBeTrue();
    expect(result.exitPrice).toBe(49);
    expect(result.realizedProfitLoss).toBe(-100);
    expect(result.completed).toBeTrue();
  });

  it('treats no transaction as a valid, zero-exposure decision', () => {
    const result = runProtectCapitalMission(validInput({ decision: 'NO_TRADE' }));
    expect(result.valid).toBeTrue();
    expect(result.exitPrice).toBeNull();
    expect(result.realizedProfitLoss).toBe(0);
    expect(result.virtualCapitalAfter).toBe(MISSION_CAPITAL);
    expect(result.criteria.find(item => item.id === 'sizing')?.status).toBe('not-applicable');
    expect(result.completed).toBeTrue();
  });

  it('flags risk above the mission maximum regardless of a positive outcome', () => {
    const result = runProtectCapitalMission(validInput({ riskPercent: 2, stopPrice: 45, quantity: 40 }));
    expect(result.valid).toBeTrue();
    expect(result.realizedProfitLoss).toBe(160);
    expect(result.criteria.find(item => item.id === 'risk')?.status).toBe('fail');
    expect(result.completed).toBeFalse();
  });

  it('flags an oversized quantity and capital use while still revealing the scenario result', () => {
    const result = runProtectCapitalMission(validInput({ stopPrice: 49, quantity: 250 }));
    expect(result.valid).toBeTrue();
    expect(result.invested).toBe(12500);
    expect(result.criteria.find(item => item.id === 'sizing')?.status).toBe('fail');
    expect(result.criteria.find(item => item.id === 'capital')?.status).toBe('fail');
  });

  it('rejects invalid risk values, stop prices, quantities and missing learning inputs', () => {
    expect(runProtectCapitalMission(validInput({ riskPercent: 101 })).valid).toBeFalse();
    expect(runProtectCapitalMission(validInput({ riskPercent: 0 })).valid).toBeFalse();
    expect(runProtectCapitalMission(validInput({ stopPrice: 50 })).valid).toBeFalse();
    expect(runProtectCapitalMission(validInput({ stopPrice: 0 })).valid).toBeFalse();
    expect(runProtectCapitalMission(validInput({ quantity: 1.5 })).valid).toBeFalse();
    expect(runProtectCapitalMission(validInput({ quantity: 0 })).valid).toBeFalse();
    expect(runProtectCapitalMission(validInput({ justification: 'Trop court' })).valid).toBeFalse();
    expect(runProtectCapitalMission(validInput({ stopGuaranteesRisk: null })).valid).toBeFalse();
  });

  it('flags misunderstanding of stop execution and gaps', () => {
    const result = runProtectCapitalMission(validInput({ stopGuaranteesRisk: true }));
    expect(result.valid).toBeTrue();
    expect(result.criteria.find(item => item.id === 'risk-understanding')?.status).toBe('fail');
    expect(result.completed).toBeFalse();
  });
});
