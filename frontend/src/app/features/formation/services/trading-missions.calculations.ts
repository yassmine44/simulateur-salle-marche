import {
  calculateDrawdown,
  calculateProfitLoss,
  DrawdownResult,
  ProfitLossResult,
  SimulatedTrajectory
} from './academy-lab.calculations';

export interface FeeTrapTransaction {
  id: string;
  label: string;
  buyPrice: number;
  sellPrice: number;
  quantity: number;
  buyFee: number;
  sellFee: number;
  context: string;
}

export const FEE_TRAP_TRANSACTIONS: FeeTrapTransaction[] = [
  { id: 'micro-move', label: 'Micro-mouvement', buyPrice: 10, sellPrice: 10.2, quantity: 100, buyFee: 15, sellFee: 15, context: 'Petit mouvement de cours, frais fixes élevés.' },
  { id: 'steady-move', label: 'Mouvement régulier', buyPrice: 25, sellPrice: 26, quantity: 50, buyFee: 8, sellFee: 7, context: 'Hausse modérée avec frais maîtrisés.' },
  { id: 'wide-move', label: 'Mouvement ample', buyPrice: 40, sellPrice: 42, quantity: 20, buyFee: 5, sellFee: 3, context: 'Hausse plus large, quantité plus faible.' }
];

export interface FeeTrapAnswer {
  netAnswers: Record<string, number | null>;
  selectedTransactionId: string;
  justification: string;
}

export interface FeeTrapLine {
  transaction: FeeTrapTransaction;
  calculation: ProfitLossResult;
  submittedNet: number | null;
  answerCorrect: boolean;
}

export interface MissionCriterion {
  id: string;
  label: string;
  passed: boolean;
  explanation: string;
}

export interface FeeTrapResult {
  valid: boolean;
  error: string;
  lines: FeeTrapLine[];
  bestTransactionId: string | null;
  criteria: MissionCriterion[];
  passedCriteria: number;
  completed: boolean;
}

function invalidFeeTrap(error: string): FeeTrapResult {
  return { valid: false, error, lines: [], bestTransactionId: null, criteria: [], passedCriteria: 0, completed: false };
}

export function evaluateFeeTrapMission(answer: FeeTrapAnswer): FeeTrapResult {
  if (answer.justification.trim().length < 12) return invalidFeeTrap('Ajoute une justification courte (au moins 12 caractères).');
  if (!FEE_TRAP_TRANSACTIONS.some(item => item.id === answer.selectedTransactionId)) return invalidFeeTrap('Choisis la transaction dont le résultat net est le plus élevé.');
  const lines: FeeTrapLine[] = FEE_TRAP_TRANSACTIONS.map(transaction => {
    const calculation = calculateProfitLoss(transaction.buyPrice, transaction.sellPrice, transaction.quantity, transaction.buyFee, transaction.sellFee);
    const submittedNet = answer.netAnswers[transaction.id] ?? null;
    return {
      transaction,
      calculation,
      submittedNet,
      answerCorrect: calculation.valid && typeof submittedNet === 'number' && Number.isFinite(submittedNet)
        && Math.abs(calculation.netProfitLoss - submittedNet) < 0.011
    };
  });
  if (lines.some(line => !line.calculation.valid)) return invalidFeeTrap('Une transaction de référence contient des paramètres invalides.');
  const bestTransaction = [...lines].sort((a, b) => b.calculation.netProfitLoss - a.calculation.netProfitLoss || a.transaction.id.localeCompare(b.transaction.id))[0];
  const allNetsCorrect = lines.every(line => line.answerCorrect);
  const selectedCorrectly = answer.selectedTransactionId === bestTransaction.transaction.id;
  const criteria: MissionCriterion[] = [
    {
      id: 'net-calculations', label: 'Calcul des résultats nets', passed: allNetsCorrect,
      explanation: allNetsCorrect
        ? 'Les trois résultats nets tiennent compte des frais d’achat et de vente.'
        : lines.filter(line => !line.answerCorrect).map(line => `${line.transaction.label} : résultat net attendu ${line.calculation.netProfitLoss.toFixed(2)} $.`).join(' ')
    },
    {
      id: 'best-net', label: 'Transaction la plus rentable en net', passed: selectedCorrectly,
      explanation: selectedCorrectly
        ? `${bestTransaction.transaction.label} arrive en tête avec ${bestTransaction.calculation.netProfitLoss.toFixed(2)} $ nets.`
        : `La meilleure transaction est ${bestTransaction.transaction.label} avec ${bestTransaction.calculation.netProfitLoss.toFixed(2)} $ nets, après déduction des frais.`
    },
    {
      id: 'justification', label: 'Décision justifiée', passed: true,
      explanation: 'Ta justification est conservée localement ; son contenu n’est pas noté automatiquement.'
    }
  ];
  const passedCriteria = criteria.filter(criterion => criterion.passed).length;
  return { valid: true, error: '', lines, bestTransactionId: bestTransaction.transaction.id, criteria, passedCriteria, completed: passedCriteria === criteria.length };
}

export interface CrashPortfolio extends SimulatedTrajectory {
  profile: string;
}

export const CRASH_RISK_LIMIT_PERCENT = 10;

export const CRASH_PORTFOLIOS: CrashPortfolio[] = [
  { id: 'defensive', label: 'Défensif', profile: 'Replis contenus', description: 'Progression modérée et variations limitées.', values: [10000, 10200, 9900, 10500, 10100, 10800] },
  { id: 'balanced', label: 'Équilibré', profile: 'Risque intermédiaire', description: 'Un rendement plus élevé avec un drawdown proche de la limite.', values: [10000, 10600, 9800, 11200, 10500, 11400] },
  { id: 'aggressive', label: 'Dynamique', profile: 'Replis marqués', description: 'Rendement final élevé, mais pertes en cours de route importantes.', values: [10000, 12000, 9000, 12500, 8500, 12500] }
];

export interface CrashPortfolioMetrics {
  portfolio: CrashPortfolio;
  metrics: DrawdownResult;
  withinLimit: boolean;
}

export interface CrashMissionAnswer {
  peakAnswer: number | null;
  drawdownAnswer: number | null;
  selectedPortfolioId: string;
  justification: string;
}

export interface CrashMissionResult {
  valid: boolean;
  error: string;
  portfolioMetrics: CrashPortfolioMetrics[];
  recommendedPortfolioId: string | null;
  criteria: MissionCriterion[];
  passedCriteria: number;
  completed: boolean;
}

function invalidCrash(error: string): CrashMissionResult {
  return { valid: false, error, portfolioMetrics: [], recommendedPortfolioId: null, criteria: [], passedCriteria: 0, completed: false };
}

export function evaluateCrashMission(answer: CrashMissionAnswer): CrashMissionResult {
  if (typeof answer.peakAnswer !== 'number' || !Number.isFinite(answer.peakAnswer)) return invalidCrash('Indique le plus haut historique du portefeuille Équilibré.');
  if (typeof answer.drawdownAnswer !== 'number' || !Number.isFinite(answer.drawdownAnswer)) return invalidCrash('Indique le maximum drawdown du portefeuille Équilibré en pourcentage.');
  if (answer.justification.trim().length < 12) return invalidCrash('Ajoute une justification courte (au moins 12 caractères).');
  if (!CRASH_PORTFOLIOS.some(portfolio => portfolio.id === answer.selectedPortfolioId)) return invalidCrash('Choisis un portefeuille à l’intérieur de la limite de risque.');

  const portfolioMetrics: CrashPortfolioMetrics[] = CRASH_PORTFOLIOS.map(portfolio => {
    const metrics = calculateDrawdown(portfolio.values);
    return { portfolio, metrics, withinLimit: metrics.valid && Math.abs(metrics.maximumDrawdownPercent) <= CRASH_RISK_LIMIT_PERCENT };
  });
  if (portfolioMetrics.some(item => !item.metrics.valid)) return invalidCrash('Une trajectoire de portefeuille est invalide.');
  const recommended = portfolioMetrics.filter(item => item.withinLimit)
    .sort((a, b) => b.metrics.totalPerformancePercent - a.metrics.totalPerformancePercent || a.portfolio.id.localeCompare(b.portfolio.id))[0];
  const balanced = portfolioMetrics.find(item => item.portfolio.id === 'balanced')!;
  const peakCorrect = Math.abs(answer.peakAnswer - balanced.metrics.peakValue) < 0.011;
  const drawdownCorrect = Math.abs(answer.drawdownAnswer - balanced.metrics.maximumDrawdownPercent) < 0.011;
  const selectedMetrics = portfolioMetrics.find(item => item.portfolio.id === answer.selectedPortfolioId)!;
  const riskCompatible = selectedMetrics.withinLimit;
  const bestRiskAdjustedChoice = answer.selectedPortfolioId === recommended.portfolio.id;
  const criteria: MissionCriterion[] = [
    {
      id: 'peak', label: 'Plus haut historique identifié', passed: peakCorrect,
      explanation: peakCorrect ? `Le plus haut du portefeuille Équilibré est ${balanced.metrics.peakValue.toFixed(2)} $.` : `Le plus haut du portefeuille Équilibré est ${balanced.metrics.peakValue.toFixed(2)} $.`
    },
    {
      id: 'drawdown', label: 'Maximum drawdown calculé', passed: drawdownCorrect,
      explanation: drawdownCorrect ? `Le maximum drawdown du portefeuille Équilibré est ${balanced.metrics.maximumDrawdownPercent.toFixed(2)} %.` : `Le maximum drawdown du portefeuille Équilibré est ${balanced.metrics.maximumDrawdownPercent.toFixed(2)} % (du sommet au creux).`
    },
    {
      id: 'risk-limit', label: 'Limite de risque respectée', passed: riskCompatible,
      explanation: riskCompatible ? `${selectedMetrics.portfolio.label} a un maximum drawdown de ${selectedMetrics.metrics.maximumDrawdownPercent.toFixed(2)} %, dans la limite de ${CRASH_RISK_LIMIT_PERCENT} %.` : `${selectedMetrics.portfolio.label} dépasse la limite de ${CRASH_RISK_LIMIT_PERCENT} % avec un maximum drawdown de ${selectedMetrics.metrics.maximumDrawdownPercent.toFixed(2)} %.`
    },
    {
      id: 'return-risk', label: 'Rendement comparé au risque', passed: bestRiskAdjustedChoice,
      explanation: bestRiskAdjustedChoice ? `${recommended.portfolio.label} offre le meilleur rendement final parmi les portefeuilles qui respectent la limite.` : `Parmi les portefeuilles respectant la limite, ${recommended.portfolio.label} présente le meilleur rendement final (${recommended.metrics.totalPerformancePercent.toFixed(2)} %).`
    },
    {
      id: 'justification', label: 'Choix justifié', passed: true,
      explanation: 'Ta justification est conservée localement ; son contenu n’est pas noté automatiquement.'
    }
  ];
  const passedCriteria = criteria.filter(criterion => criterion.passed).length;
  return { valid: true, error: '', portfolioMetrics, recommendedPortfolioId: recommended.portfolio.id, criteria, passedCriteria, completed: passedCriteria === criteria.length };
}
