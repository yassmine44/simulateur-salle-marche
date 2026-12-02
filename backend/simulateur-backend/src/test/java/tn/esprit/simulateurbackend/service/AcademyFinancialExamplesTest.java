package tn.esprit.simulateurbackend.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AcademyFinancialExamplesTest {
    @Test
    void computesSignedDrawdownFromHistoricalPeakRatherThanInitialCapital() {
        var result = AcademyFinancialExamples.drawdown(new BigDecimal("12000"), new BigDecimal("9000"));
        assertEquals(new BigDecimal("3000.00"), result.absoluteLoss());
        assertEquals(new BigDecimal("-25.00"), result.signedPercent());
    }

    @Test
    void sizesMaximumWholeUnitQuantityAgainstRiskBudgetAndAvailableCapital() {
        var result = AcademyFinancialExamples.positionSizing(
                new BigDecimal("10000"), BigDecimal.ONE, new BigDecimal("50"), new BigDecimal("48"));
        assertEquals(new BigDecimal("100.00"), result.riskBudget());
        assertEquals(new BigDecimal("2"), result.riskPerUnit());
        assertEquals(new BigDecimal("50"), result.quantity());
        assertEquals(new BigDecimal("2500.00"), result.capitalUsed());
        assertEquals(new BigDecimal("100.00"), result.theoreticalLoss());
    }

    @Test
    void distinguishesPositiveGrossProfitFromNegativeNetAfterFees() {
        var result = AcademyFinancialExamples.profitLoss(new BigDecimal("10"), new BigDecimal("10.20"),
                new BigDecimal("100"), new BigDecimal("15"), new BigDecimal("15"));
        assertEquals(new BigDecimal("20.00"), result.gross());
        assertEquals(new BigDecimal("30.00"), result.totalFees());
        assertEquals(new BigDecimal("-10.00"), result.net());
    }

    @Test
    void rejectsInvalidFinancialInputsAndPublishesOnlyVerifiedReferences() {
        assertThrows(IllegalArgumentException.class,
                () -> AcademyFinancialExamples.drawdown(new BigDecimal("0"), new BigDecimal("1")));
        assertThrows(IllegalArgumentException.class,
                () -> AcademyFinancialExamples.positionSizing(new BigDecimal("1000"), BigDecimal.ONE,
                        new BigDecimal("50"), new BigDecimal("50")));
        assertThrows(IllegalArgumentException.class,
                () -> AcademyFinancialExamples.profitLoss(new BigDecimal("10"), new BigDecimal("11"),
                        BigDecimal.ONE, BigDecimal.ONE.negate(), BigDecimal.ZERO));

        String references = AcademyFinancialExamples.promptSection();
        assertTrue(references.contains("-25.00 %"));
        assertTrue(references.contains("50 actions"));
        assertTrue(references.contains("20.00 €"));
        assertTrue(references.contains("-10.00 €"));
    }
}
