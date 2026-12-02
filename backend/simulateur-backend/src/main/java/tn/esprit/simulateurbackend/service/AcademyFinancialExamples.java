package tn.esprit.simulateurbackend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Deterministic, unit-tested financial examples supplied as verified coach references. */
final class AcademyFinancialExamples {
    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");
    private static final BigDecimal ZERO = BigDecimal.ZERO;

    private AcademyFinancialExamples() {}

    static DrawdownExample drawdown(BigDecimal peak, BigDecimal trough) {
        if (peak == null || trough == null || peak.signum() <= 0 || trough.signum() < 0 || trough.compareTo(peak) > 0) {
            throw new IllegalArgumentException("A positive peak and a trough between zero and the peak are required.");
        }
        BigDecimal absoluteLoss = peak.subtract(trough).setScale(2, RoundingMode.HALF_UP);
        BigDecimal signedPercent = trough.subtract(peak)
                .multiply(ONE_HUNDRED)
                .divide(peak, 2, RoundingMode.HALF_UP);
        return new DrawdownExample(absoluteLoss, signedPercent);
    }

    static PositionSizingExample positionSizing(BigDecimal capital, BigDecimal riskPercent,
                                                BigDecimal entryPrice, BigDecimal stopPrice) {
        if (capital == null || riskPercent == null || entryPrice == null || stopPrice == null
                || capital.signum() <= 0 || riskPercent.signum() <= 0 || riskPercent.compareTo(ONE_HUNDRED) > 0
                || entryPrice.signum() <= 0 || stopPrice.signum() <= 0 || stopPrice.compareTo(entryPrice) >= 0) {
            throw new IllegalArgumentException("Positive capital, risk, entry and a lower non-negative stop are required.");
        }
        BigDecimal riskBudget = capital.multiply(riskPercent)
                .divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP);
        BigDecimal riskPerUnit = entryPrice.subtract(stopPrice);
        BigDecimal quantityByRisk = riskBudget.divide(riskPerUnit, 0, RoundingMode.FLOOR);
        BigDecimal quantityByCapital = capital.divide(entryPrice, 0, RoundingMode.FLOOR);
        BigDecimal quantity = quantityByRisk.min(quantityByCapital);
        return new PositionSizingExample(
                riskBudget,
                riskPerUnit,
                quantity,
                quantity.multiply(entryPrice).setScale(2, RoundingMode.HALF_UP),
                quantity.multiply(riskPerUnit).setScale(2, RoundingMode.HALF_UP)
        );
    }

    static ProfitLossExample profitLoss(BigDecimal buyPrice, BigDecimal sellPrice, BigDecimal quantity,
                                        BigDecimal buyFees, BigDecimal sellFees) {
        if (buyPrice == null || sellPrice == null || quantity == null || buyFees == null || sellFees == null
                || buyPrice.signum() <= 0 || sellPrice.signum() <= 0 || quantity.signum() <= 0
                || buyFees.compareTo(ZERO) < 0 || sellFees.compareTo(ZERO) < 0) {
            throw new IllegalArgumentException("Prices and quantity must be positive; fees cannot be negative.");
        }
        BigDecimal gross = sellPrice.subtract(buyPrice).multiply(quantity).setScale(2, RoundingMode.HALF_UP);
        BigDecimal fees = buyFees.add(sellFees).setScale(2, RoundingMode.HALF_UP);
        return new ProfitLossExample(gross, fees, gross.subtract(fees).setScale(2, RoundingMode.HALF_UP));
    }

    static String promptSection() {
        DrawdownExample drawdown = drawdown(new BigDecimal("12000"), new BigDecimal("9000"));
        PositionSizingExample sizing = positionSizing(new BigDecimal("10000"), BigDecimal.ONE,
                new BigDecimal("50"), new BigDecimal("48"));
        ProfitLossExample pnl = profitLoss(new BigDecimal("10"), new BigDecimal("10.20"),
                new BigDecimal("100"), new BigDecimal("15"), new BigDecimal("15"));

        return """
                EXEMPLES FINANCIERS DE RÉFÉRENCE — valeurs et calculs déterministes vérifiés par le serveur
                1) Drawdown signé : sommet historique 12 000 €, valeur au creux 9 000 €. Perte depuis le sommet = 3 000 €. Formule (valeur / sommet - 1) × 100 = %s %%. Le capital initial de 10 000 € est une valeur distincte; il ne remplace pas le sommet dans la formule.
                2) Dimensionnement acheteur : capital disponible 10 000 €, budget de risque 1 %% = 100 €, entrée 50 €/action, stop 48 €/action. Risque par action = 2 €/action. Quantité maximale = partie entière de min(budget / risque par action, capital / prix d'entrée) = min(50, 200) = %s actions. Capital engagé = %s €; perte théorique au stop = %s €. Un stop ne garantit pas ce montant en cas de gap, slippage ou frais.
                3) P&L : achat 100 actions à 10 €/action et vente à 10,20 €/action. Profit brut = (10,20 - 10,00) €/action × 100 actions = %s €. Frais d'achat 15 € + frais de vente 15 € = %s €. Résultat net = profit brut - frais totaux = %s €. Le brut est positif alors que le net est négatif.
                Utilise ces références lorsqu'elles répondent exactement à la question. Elles ne valident pas automatiquement d'autres chiffres.
                """.formatted(
                drawdown.signedPercent(), sizing.quantity(), sizing.capitalUsed(), sizing.theoreticalLoss(),
                pnl.gross(), pnl.totalFees(), pnl.net()
        );
    }

    record DrawdownExample(BigDecimal absoluteLoss, BigDecimal signedPercent) {}
    record PositionSizingExample(BigDecimal riskBudget, BigDecimal riskPerUnit, BigDecimal quantity,
                                 BigDecimal capitalUsed, BigDecimal theoreticalLoss) {}
    record ProfitLossExample(BigDecimal gross, BigDecimal totalFees, BigDecimal net) {}
}
