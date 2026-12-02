import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

from banking_stress.cli import main
from banking_stress.data import load_panel, make_supervised_frame
from banking_stress.model import chronological_split, evaluate_chronologically


class BankingStressPipelineTests(unittest.TestCase):
    def test_csv_import_harmonizes_dates_amount_units_and_missing_values(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "panel.csv"
            pd.DataFrame({
                "bank_name": ["Banque A", "Banque A"],
                "financial_year": ["31/12/2020", "2021"],
                "unit": ["TND", "TND"],
                "total_assets": ["1 000 000", "2 000 000"],
                "total_equity": ["100 000", "bad"],
                "npl_ratio": ["0.04", "0.05"],
            }).to_csv(path, index=False)

            panel = load_panel(
                path,
                target_column="npl_ratio_pct",
                target_unit="fraction",
            )

        self.assertEqual(panel["period"].tolist(), [2020, 2021])
        self.assertEqual(panel["total_assets"].tolist(), [1000.0, 2000.0])
        self.assertEqual(panel["npl_ratio_pct"].tolist(), [4.0, 5.0])
        self.assertTrue(np.isnan(panel.loc[1, "total_equity"]))

    def test_excel_import_uses_selected_sheet_and_header_row(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "panel.xlsx"
            with pd.ExcelWriter(path) as writer:
                pd.DataFrame([["Annual bank panel"], ["Bank", "NPL (%)"],
                              ["A", 3.0], ["A", 4.0], ["Synthetic footer", None]]).to_excel(
                                  writer, sheet_name="Panel", header=False, index=False
                              )
            panel = load_panel(
                path,
                sheet_name="Panel",
                header_row=1,
                fixed_period=2021,
                target_column="npl_ratio_pct",
            )

        self.assertEqual(panel["bank_id"].tolist(), ["A", "A"])
        self.assertEqual(panel["period"].tolist(), [2021, 2021])
        self.assertEqual(panel["npl_ratio_pct"].tolist(), [3.0, 4.0])

    def test_supervised_target_is_next_year_and_features_use_current_year(self):
        panel = _synthetic_panel()
        supervised, features = make_supervised_frame(panel, "npl_ratio_pct")
        row = supervised.loc[
            (supervised["bank_id"] == "Bank A") & (supervised["period"] == 2018)
        ].iloc[0]

        self.assertEqual(row["target_period"], 2019)
        self.assertEqual(row["target"], 2019 - 2010 + 2.0)
        self.assertIn("equity_to_assets_pct", features)
        self.assertIn("lagged_target", features)
        self.assertNotIn("npl_ratio_pct", features)

    def test_chronological_split_has_disjoint_target_years(self):
        supervised, _ = make_supervised_frame(_synthetic_panel(), "npl_ratio_pct")

        train, test = chronological_split(supervised, test_periods=2)

        self.assertLess(max(train["target_period"]), min(test["target_period"]))
        self.assertEqual(sorted(test["target_period"].unique()), [2020, 2021])

    def test_model_and_median_baseline_metrics_are_finite(self):
        evaluation = evaluate_chronologically(
            _synthetic_panel(),
            target_column="npl_ratio_pct",
            estimator="random_forest",
            test_periods=2,
        )

        self.assertEqual(evaluation.test_target_periods, [2020, 2021])
        self.assertGreater(evaluation.train_rows, evaluation.test_rows)
        self.assertTrue(np.isfinite(evaluation.model_mae))
        self.assertTrue(np.isfinite(evaluation.model_rmse))
        self.assertTrue(np.isfinite(evaluation.baseline_mae))
        self.assertTrue(evaluation.permutation_importance_mae)

    def test_rejects_duplicate_bank_year_observations(self):
        panel = _synthetic_panel()
        duplicate = pd.concat([panel, panel.iloc[[0]]], ignore_index=True)

        with self.assertRaisesRegex(ValueError, "Une seule ligne"):
            make_supervised_frame(duplicate, "npl_ratio_pct")

    def test_cli_evaluates_synthetic_panel_and_saves_final_model(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "synthetic_panel.csv"
            artifact = Path(directory) / "model.joblib"
            _synthetic_panel().to_csv(source, index=False)
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                result = main([
                    "evaluate", str(source), "--target", "npl_ratio_pct",
                    "--test-periods", "2",
                ])
            evaluation = json.loads(output.getvalue())

            self.assertEqual(result, 0)
            self.assertEqual(evaluation["test_target_periods"], [2020, 2021])
            self.assertIn("model_mae", evaluation)

            with contextlib.redirect_stdout(io.StringIO()):
                result = main([
                    "train", str(source), "--target", "npl_ratio_pct",
                    "--output", str(artifact),
                ])
            self.assertEqual(result, 0)
            self.assertTrue(artifact.exists())


def _synthetic_panel() -> pd.DataFrame:
    rows = []
    for bank_index, bank in enumerate(("Bank A", "Bank B", "Bank C", "Bank D")):
        for year in range(2010, 2022):
            target = 2.0 + year - 2010 + bank_index * 0.25
            rows.append({
                "bank_id": bank,
                "period": year,
                "npl_ratio_pct": target,
                "total_assets": 1000.0 + bank_index * 100 + (year - 2010) * 25,
                "total_equity": 100.0 + bank_index * 5 + (year - 2010) * 2,
                "customer_receivables_gross": 500.0 + (year - 2010) * 15,
                "customer_credit_provisions": 10.0 + target * 2,
                "customer_deposits": 600.0 + (year - 2010) * 17,
                "net_profit": 8.0 + bank_index + year - 2010,
                "net_banking_income": 30.0 + year - 2010,
                "gdp_growth_pct": 3.0 - (year % 3),
                "amount_unit": "KDT",
            })
    return pd.DataFrame(rows)


if __name__ == "__main__":
    unittest.main()
