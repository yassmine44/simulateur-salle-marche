package tn.esprit.simulateurbackend.service;

import org.junit.jupiter.api.Test;

import tn.esprit.simulateurbackend.dto.GamificationCandleResponse;
import tn.esprit.simulateurbackend.dto.MlPredictResponse;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class QuantitativeEngineTest {

    @Test
    void initialGamificationWindowMeetsMlFeatureMinimum() {
        assertEquals(
                QuantitativeEngine.ML_MIN_HISTORY,
                GamificationService.INITIAL_VISIBLE_CANDLES
        );
        assertEquals(11, GamificationService.INITIAL_VISIBLE_CANDLES);
    }

    @Test
    void doesNotCallMlUntilTenWeeklyReturnsCanBeCalculated() {
        RecordingMlPredictionClient client = new RecordingMlPredictionClient();
        QuantitativeEngine engine = new QuantitativeEngine(client);

        var report = engine.analyze(candles(10), List.of());

        assertTrue(report.learningPhase());
        assertEquals("Fenêtre ML insuffisante", report.mlConfidenceLabel());
        assertEquals(0, client.calls);
    }

    @Test
    void returnsMlScoreOnceElevenClosesAreAvailable() {
        RecordingMlPredictionClient client = new RecordingMlPredictionClient();
        QuantitativeEngine engine = new QuantitativeEngine(client);

        var report = engine.analyze(candles(11), List.of());

        assertFalse(report.learningPhase());
        assertEquals(62, report.mlConfidenceScore());
        assertEquals(1, client.calls);
        assertEquals(11, client.lastCandleCount);
    }

    private static List<GamificationCandleResponse> candles(int count) {
        return java.util.stream.IntStream.range(0, count)
                .mapToObj(index -> {
                    BigDecimal close = BigDecimal.valueOf(100 + index * 1.5);
                    return new GamificationCandleResponse(
                            "2020-01-" + String.format("%02d", index + 1),
                            close.subtract(BigDecimal.valueOf(0.5)),
                            close.add(BigDecimal.ONE),
                            close.subtract(BigDecimal.ONE),
                            close,
                            1000L + index * 37L
                    );
                })
                .toList();
    }

    private static final class RecordingMlPredictionClient
            extends MlPredictionClient {

        private int calls;
        private int lastCandleCount;

        RecordingMlPredictionClient() {
            super(null, null);
        }

        @Override
        public Optional<MlPredictResponse> predict(
                List<GamificationCandleResponse> candles
        ) {
            calls++;
            lastCandleCount = candles.size();
            return Optional.of(new MlPredictResponse(
                    "Up",
                    0.62,
                    Map.of(),
                    Map.of(),
                    "RandomForestClassifier"
            ));
        }
    }
}
