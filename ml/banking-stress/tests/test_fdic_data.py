import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pandas as pd

from banking_stress.fdic_data import (
    API_FIELDS,
    _quarter_pairs,
    collect_quarter,
    inspect_csv,
    parse_official_field_definitions,
    prepare_panel,
    quarter_periods,
    write_dictionary,
)


class _FakeResponse:
    def __init__(self, value):
        self.payload = json.dumps(value).encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return None

    def read(self):
        return self.payload


class FdicDataTests(unittest.TestCase):
    def test_quarter_range_uses_quarter_end_dates(self):
        self.assertEqual(
            quarter_periods("2025Q3", "2026Q1"),
            [
                ("2025Q3", "20250930"),
                ("2025Q4", "20251231"),
                ("2026Q1", "20260331"),
            ],
        )

    def test_collector_paginates_verifies_and_skips_download_on_rerun(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            rows = [
                {"data": {"CERT": 101, "REPDTE": "20251231", "NAME": "Bank A", "ASSET": 10}},
                {"data": {"CERT": 202, "REPDTE": "20251231", "NAME": "Bank B", "ASSET": 20}},
            ]
            pages = [
                {"meta": {"total": 2}, "data": rows[:1]},
                {"meta": {"total": 2}, "data": rows[1:]},
            ]
            with patch(
                "banking_stress.fdic_data.urllib.request.urlopen",
                side_effect=[_FakeResponse(item) for item in pages],
            ) as request:
                first = collect_quarter(
                    "2025Q4",
                    "20251231",
                    root / "raw",
                    root / "metadata",
                    page_size=1,
                    request_delay=0,
                )
            self.assertEqual(first["row_count"], 2)
            self.assertEqual([page["offset"] for page in first["pages"]], [0, 1])
            self.assertEqual(request.call_count, 2)
            csv_path = root / "raw" / "fdic_financials_2025Q4.csv"
            self.assertTrue(csv_path.exists())
            downloaded = pd.read_csv(csv_path)
            self.assertEqual(len(downloaded), 2)
            self.assertTrue(set(API_FIELDS).issubset(downloaded.columns))

            with patch("banking_stress.fdic_data.urllib.request.urlopen") as request:
                rerun = collect_quarter(
                    "2025Q4",
                    "20251231",
                    root / "raw",
                    root / "metadata",
                    page_size=1,
                    request_delay=0,
                )
            self.assertEqual(rerun["status"], "skipped_verified")
            request.assert_not_called()

    def test_inspection_reports_real_csv_shape_missing_values_and_duplicates(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "snapshot.csv"
            pd.DataFrame(
                {
                    "CERT": [1, 1, 2],
                    "REPDTE": [20251231, 20251231, 20251231],
                    "ASSET": [100, 100, 250],
                    "ROA": [1.0, 1.0, None],
                }
            ).to_csv(path, index=False)
            result = inspect_csv(path)
            self.assertEqual((result["rows"], result["columns"]), (3, 4))
            self.assertEqual(result["banks"], 2)
            self.assertEqual(result["quarters"], 1)
            self.assertEqual(result["duplicate_cert_report_date"], 1)
            self.assertEqual(result["missing_pct"]["ROA"], 33.333333)

    def test_quarter_pair_count_requires_adjacent_quarters_per_bank(self):
        frame = pd.DataFrame(
            {
                "CERT": [1, 1, 1, 2, 2],
                "REPDTE": [
                    "2025-03-31",
                    "2025-06-30",
                    "2025-12-31",
                    "2025-03-31",
                    "2025-09-30",
                ],
                "NCLNLSR": [1.0, 2.0, 3.0, 4.0, 5.0],
            }
        )
        self.assertEqual(_quarter_pairs(frame, "NCLNLSR"), 1)

    def test_preparation_normalizes_dates_and_audits_snapshot_api_overlap(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            raw = root / "raw"
            raw.mkdir()
            pd.DataFrame(
                {
                    "CERT": [10, 20],
                    "REPDTE": [20251231, 20251231],
                    "NAME": ["A", "B"],
                    "ASSET": [100, 200],
                    "SNAPSHOT_ONLY": ["preserved", "also preserved"],
                }
            ).to_csv(raw / "Financial_11_15_2026.csv", index=False)
            pd.DataFrame(
                {
                    "CERT": [10],
                    "REPDTE": [20251231],
                    "NAME": ["A API"],
                    "ASSET": [110],
                    "LNLSRES": [5],
                }
            ).to_csv(raw / "fdic_financials_2025Q4.csv", index=False)

            result = prepare_panel(raw, root / "processed", root / "reports")
            panel = pd.read_csv(result["file"])
            audit = pd.read_csv(result["duplicate_audit"])
            self.assertEqual(result["rows"], 2)
            self.assertEqual(result["banks"], 2)
            self.assertEqual(result["duplicate_keys_found"], 1)
            self.assertEqual(panel.loc[panel["CERT"] == 10, "NAME"].iloc[0], "A API")
            self.assertEqual(
                panel.loc[panel["CERT"] == 10, "SNAPSHOT_ONLY"].iloc[0],
                "preserved",
            )
            self.assertEqual(panel["REPDTE"].unique().tolist(), ["2025-12-31"])
            self.assertTrue(bool(audit.loc[0, "conflicting_non_null_values"]))
            self.assertIn("source_sha256", panel.columns)
            self.assertIn(
                "Financial_11_15_2026.csv",
                panel.loc[panel["CERT"] == 10, "contributing_sources"].iloc[0],
            )

    def test_dictionary_includes_required_columns_and_unverified_columns_are_not_defined(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "snapshot.csv"
            pd.DataFrame(
                {"CERT": [1], "REPDTE": [20251231], "ASSET": [100], "MYSTERY": [7]}
            ).to_csv(source, index=False)
            result = write_dictionary(source, root / "dictionary.csv")
            dictionary = pd.read_csv(root / "dictionary.csv")
            self.assertEqual(result["columns"], 4)
            self.assertEqual(
                list(dictionary.columns),
                [
                    "Nom colonne",
                    "Description",
                    "Unité",
                    "Type",
                    "Source officielle",
                    "Disponibilité",
                    "Utilisation ML possible",
                ],
            )
            mystery = dictionary.loc[dictionary["Nom colonne"] == "MYSTERY"].iloc[0]
            self.assertIn("non trouvée", mystery["Description"])

    def test_official_schema_parser_preserves_field_description(self):
        definitions = parse_official_field_definitions(
            "      ASSET:\n"
            "        title: Total assets\n"
            "        description: >-\n"
            "          Sum of assets owned by the institution.\n"
            "        type: number\n"
            "      CERT:\n"
            "        title: Certificate\n"
            "        type: number\n"
        )
        self.assertEqual(
            definitions["ASSET"]["description"],
            "Sum of assets owned by the institution.",
        )
        self.assertEqual(definitions["CERT"]["type"], "number")


if __name__ == "__main__":
    unittest.main()
