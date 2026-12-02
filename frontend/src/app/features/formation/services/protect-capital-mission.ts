import {
  calculatePositionSizing,
  calculateProfitLoss
} from './academy-lab.calculations';

export const MISSION_CAPITAL = 10000;
export const MISSION_MAX_RISK_PERCENT = 1;
export const MISSION_MAX_RISK_AMOUNT = MISSION_CAPITAL * MISSION_MAX_RISK_PERCENT / 100;

export const PROTECT_CAPITAL_SCENARIO = {
  company: 'Northstar Semiconductors',
  symbol: 'NSTX',
  entryPrice: 50,
  observations: [50, 52, 49, 46, 48, 54],
  labels: ['Ouverture', 'Rebond', 'Repli', 'Creux', 'Reprise', 'Clôture']
} as const;

export type MissionDecision = 'BUY' | 'NO_TRADE';

export interface ProtectCapitalInput {
  decision: MissionDecision;
  riskPercent: number;
  stopPrice: number;
  quantity: number;
  justification: string;
  stopGuaranteesRisk: boolean | null;
}

export interface MissionCriterion {
  id: string;
  label: string;
  status: 'pass' | 'fail' | 'not-applicable';
  explanation: string;
}

export interface ProtectCapitalResult {
  valid: boolean;
  error: string;
  decision: MissionDecision;
  criteria: MissionCriterion[];
  passedCriteria: number;
  applicableCriteria: number;
  completed: boolean;
  exitPrice: number | null;
  exitLabel: string | null;
  quantity: number;
  invested: number;
  theoreticalRisk: number;
  riskBudget: number;
  realizedProfitLoss: number;
  virtualCapitalAfter: number;
  stopTriggered: boolean;
}

function invalidResult(error: string, decision: MissionDecision): ProtectCapitalResult {
  return {
    valid: false, error, decision, criteria: [], passedCriteria: 0,
    applicableCriteria: 0, completed: false, exitPrice: null,
    exitLabel: null, quantity: 0, invested: 0, theoreticalRisk: 0,
    riskBudget: 0, realizedProfitLoss: 0, virtualCapitalAfter: MISSION_CAPITAL,
    stopTriggered: false
  };
}

export function runProtectCapitalMission(input: ProtectCapitalInput): ProtectCapitalResult {
  const justification = input.justification.trim();
  if (!justification || justification.length < 12) {
    return invalidResult('Ajoute une justification courte (au moins 12 caractères) avant de lancer la mission.', input.decision);
  }
  if (input.stopGuaranteesRisk === null) {
    return invalidResult('Réponds à la question sur les gaps et le prix d’exécution du stop.', input.decision);
  }

  const riskUnderstanding = input.stopGuaranteesRisk === false;
  const criteria: MissionCriterion[] = [];
  let quantity = 0;
  let invested = 0;
  let theoreticalRisk = 0;
  let riskBudget = 0;
  let realizedProfitLoss = 0;
  let exitPrice: number | null = null;
  let exitLabel: string | null = null;
  let stopTriggered = false;

  if (input.decision === 'NO_TRADE') {
    criteria.push({ id: 'risk', label: 'Risque maximal respecté', status: 'pass', explanation: 'Sans position, le risque de marché engagé est nul et reste sous la limite de 100 $.' });
    criteria.push({ id: 'sizing', label: 'Calcul de la quantité', status: 'not-applicable', explanation: 'Aucune position n’a été ouverte ; aucun calcul de quantité n’est nécessaire.' });
    criteria.push({ id: 'capital', label: 'Capital disponible respecté', status: 'pass', explanation: 'Aucun capital n’a été engagé.' });
  } else {
    const sizing = calculatePositionSizing(MISSION_CAPITAL, input.riskPercent, PROTECT_CAPITAL_SCENARIO.entryPrice, input.stopPrice);
    if (!sizing.valid) return invalidResult(sizing.error, input.decision);
    if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
      return invalidResult('La quantité doit être un nombre entier strictement positif.', input.decision);
    }
    quantity = input.quantity;
    riskBudget = sizing.riskBudget;
    theoreticalRisk = quantity * sizing.riskPerShare;
    invested = quantity * PROTECT_CAPITAL_SCENARIO.entryPrice;
    const riskOkay = input.riskPercent <= MISSION_MAX_RISK_PERCENT && theoreticalRisk <= MISSION_MAX_RISK_AMOUNT;
    criteria.push({
      id: 'risk', label: 'Risque maximal respecté', status: riskOkay ? 'pass' : 'fail',
      explanation: riskOkay
        ? `Le risque théorique de ${theoreticalRisk.toFixed(2)} $ respecte la limite de ${MISSION_MAX_RISK_AMOUNT.toFixed(2)} $.`
        : `Risque théorique : ${theoreticalRisk.toFixed(2)} $. La mission limite le risque à ${MISSION_MAX_RISK_AMOUNT.toFixed(2)} $ (1 % du capital).`
    });
    const sizingOkay = quantity <= sizing.quantity && theoreticalRisk <= riskBudget;
    criteria.push({
      id: 'sizing', label: 'Calcul de la quantité cohérent', status: sizingOkay ? 'pass' : 'fail',
      explanation: sizingOkay
        ? `La quantité de ${quantity} action(s) ne dépasse pas le maximum calculé de ${sizing.quantity}.`
        : `Avec un budget choisi de ${riskBudget.toFixed(2)} $, la quantité maximale est ${sizing.quantity}. La quantité saisie expose à ${theoreticalRisk.toFixed(2)} $ de risque théorique.`
    });
    const capitalOkay = invested <= MISSION_CAPITAL;
    criteria.push({
      id: 'capital', label: 'Capital disponible respecté', status: capitalOkay ? 'pass' : 'fail',
      explanation: capitalOkay
        ? `${invested.toFixed(2)} $ engagés sur ${MISSION_CAPITAL.toFixed(2)} $ disponibles.`
        : `${invested.toFixed(2)} $ nécessaires, pour ${MISSION_CAPITAL.toFixed(2)} $ disponibles.`
    });

    const pathAfterEntry = PROTECT_CAPITAL_SCENARIO.observations.slice(1);
    const triggerIndex = pathAfterEntry.findIndex(price => price <= input.stopPrice);
    stopTriggered = triggerIndex >= 0;
    exitPrice = stopTriggered ? input.stopPrice : pathAfterEntry[pathAfterEntry.length - 1];
    exitLabel = stopTriggered
      ? PROTECT_CAPITAL_SCENARIO.labels[triggerIndex + 1]
      : PROTECT_CAPITAL_SCENARIO.labels[PROTECT_CAPITAL_SCENARIO.labels.length - 1];
    const pnl = calculateProfitLoss(PROTECT_CAPITAL_SCENARIO.entryPrice, exitPrice, quantity, 0, 0);
    realizedProfitLoss = pnl.valid ? pnl.netProfitLoss : 0;
  }

  criteria.push({
    id: 'risk-understanding', label: 'Pertes possibles comprises', status: riskUnderstanding ? 'pass' : 'fail',
    explanation: riskUnderstanding
      ? 'Correct : un gap ou du slippage peut faire exécuter un stop à un prix moins favorable.'
      : 'Un stop ne garantit pas la perte maximale prévue : en cas de gap, l’exécution peut se faire au-delà du stop.'
  });
  criteria.push({
    id: 'justification', label: 'Choix justifié', status: 'pass',
    explanation: 'Ta justification est conservée dans cette session locale ; son contenu n’est pas noté automatiquement.'
  });

  const applicable = criteria.filter(criterion => criterion.status !== 'not-applicable');
  const passed = applicable.filter(criterion => criterion.status === 'pass').length;
  const completed = passed === applicable.length;
  return {
    valid: true, error: '', decision: input.decision, criteria,
    passedCriteria: passed, applicableCriteria: applicable.length, completed,
    exitPrice, exitLabel, quantity, invested, theoreticalRisk, riskBudget,
    realizedProfitLoss, virtualCapitalAfter: MISSION_CAPITAL + realizedProfitLoss,
    stopTriggered
  };
}
