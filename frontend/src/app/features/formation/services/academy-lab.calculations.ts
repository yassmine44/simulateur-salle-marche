export interface PositionSizingResult {
  valid: boolean;
  error: string;
  riskBudget: number;
  riskPerShare: number;
  quantity: number;
  requiredCapital: number;
  theoreticalLoss: number;
}

export function calculatePositionSizing(
  capital: number,
  riskPercent: number,
  entryPrice: number,
  stopPrice: number
): PositionSizingResult {
  const empty = (error: string): PositionSizingResult => ({
    valid: false, error, riskBudget: 0, riskPerShare: 0,
    quantity: 0, requiredCapital: 0, theoreticalLoss: 0
  });
  if (![capital, riskPercent, entryPrice, stopPrice].every(Number.isFinite)) return empty('Saisis des valeurs numériques valides.');
  if (capital <= 0 || entryPrice <= 0 || stopPrice <= 0) return empty('Le capital et les prix doivent être supérieurs à zéro.');
  if (riskPercent <= 0 || riskPercent > 100) return empty('Le risque doit être supérieur à 0 % et inférieur ou égal à 100 %.');
  if (stopPrice >= entryPrice) return empty('Pour une position acheteuse, le stop doit être inférieur au prix d’entrée.');
  const riskBudget = capital * riskPercent / 100;
  const riskPerShare = entryPrice - stopPrice;
  const quantity = Math.floor(Math.min(riskBudget / riskPerShare, capital / entryPrice));
  const requiredCapital = quantity * entryPrice;
  const theoreticalLoss = quantity * riskPerShare;
  return { valid: true, error: '', riskBudget, riskPerShare, quantity, requiredCapital, theoreticalLoss };
}

export interface ProfitLossResult {
  valid: boolean;
  error: string;
  invested: number;
  grossProfitLoss: number;
  totalFees: number;
  netProfitLoss: number;
  netReturnPercent: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateProfitLoss(
  buyPrice: number,
  sellPrice: number,
  quantity: number,
  buyFee: number,
  sellFee: number
): ProfitLossResult {
  const empty = (error: string): ProfitLossResult => ({
    valid: false, error, invested: 0, grossProfitLoss: 0,
    totalFees: 0, netProfitLoss: 0, netReturnPercent: 0
  });
  if (![buyPrice, sellPrice, quantity, buyFee, sellFee].every(Number.isFinite)) return empty('Saisis des valeurs numériques valides.');
  if (buyPrice <= 0 || sellPrice <= 0 || quantity <= 0) return empty('Les prix et la quantité doivent être supérieurs à zéro.');
  if (buyFee < 0 || sellFee < 0) return empty('Les frais ne peuvent pas être négatifs.');
  const invested = roundMoney(buyPrice * quantity);
  const grossProfitLoss = roundMoney((sellPrice - buyPrice) * quantity);
  const totalFees = roundMoney(buyFee + sellFee);
  const netProfitLoss = roundMoney(grossProfitLoss - totalFees);
  const committedCapital = invested + roundMoney(buyFee);
  const netReturnPercent = committedCapital > 0 ? netProfitLoss / committedCapital * 100 : 0;
  return { valid: true, error: '', invested, grossProfitLoss, totalFees, netProfitLoss, netReturnPercent };
}

export interface DrawdownResult {
  valid: boolean;
  error: string;
  totalPerformancePercent: number;
  peakValue: number;
  drawdownsPercent: number[];
  maximumDrawdownPercent: number;
}

export function calculateDrawdown(values: number[]): DrawdownResult {
  const empty = (error: string): DrawdownResult => ({
    valid: false, error, totalPerformancePercent: 0, peakValue: 0,
    drawdownsPercent: [], maximumDrawdownPercent: 0
  });
  if (values.length < 2) return empty('Il faut au moins deux observations pour comparer une trajectoire.');
  if (!values.every(value => Number.isFinite(value) && value > 0)) return empty('Toutes les valeurs du portefeuille doivent être positives et valides.');
  let peak = values[0];
  let peakValue = peak;
  const drawdownsPercent = values.map(value => {
    peak = Math.max(peak, value);
    peakValue = Math.max(peakValue, value);
    return (value / peak - 1) * 100;
  });
  return {
    valid: true,
    error: '',
    totalPerformancePercent: (values[values.length - 1] / values[0] - 1) * 100,
    peakValue,
    drawdownsPercent,
    maximumDrawdownPercent: Math.min(...drawdownsPercent)
  };
}

export interface SimulatedTrajectory {
  id: string;
  label: string;
  description: string;
  values: number[];
}

export const SIMULATED_TRAJECTORIES: SimulatedTrajectory[] = [
  { id: 'steady', label: 'Progression régulière', description: 'Hausse modérée avec peu de replis.', values: [10000, 10200, 10150, 10400, 10600, 10550, 10850, 11100] },
  { id: 'volatile', label: 'Parcours volatil', description: 'Des variations plus fortes malgré une hausse finale.', values: [10000, 10800, 9900, 11200, 9700, 10500, 9300, 10900] },
  { id: 'recovery', label: 'Baisse puis reprise', description: 'Une baisse marquée suivie d’un retour vers le sommet.', values: [10000, 9800, 9200, 8500, 8800, 9600, 10300, 10600] }
];
