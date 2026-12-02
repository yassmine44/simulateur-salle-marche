"""Command-line entry points for panel inspection, training, and evaluation."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Sequence

from .data import load_panel, make_supervised_frame
from .model import evaluate_chronologically, save_model, train_final_model


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Pipeline ML exploratoire Banking Stress.")
    commands = parser.add_subparsers(dest="command", required=True)

    inspect = commands.add_parser("inspect", help="Inspecter le panel et les années.")
    _add_input_options(inspect)

    evaluate = commands.add_parser(
        "evaluate", help="Comparer le modèle à la baseline sur un split temporel."
    )
    _add_input_options(evaluate)
    _add_model_options(evaluate)
    evaluate.add_argument("--test-periods", type=int, default=1)

    train = commands.add_parser("train", help="Entraîner le modèle sur tout l’historique.")
    _add_input_options(train)
    _add_model_options(train)
    train.add_argument("--output", required=True, help="Fichier joblib de destination.")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="backslashreplace")
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        panel = load_panel(
            args.input,
            sheet_name=args.sheet,
            header_row=args.header_row,
            amount_unit=args.amount_unit,
            fixed_period=args.period,
            target_column=None if args.command == "inspect" else args.target,
            target_unit=args.target_unit,
        )
        if args.command == "inspect":
            _print_json(_inspect(panel, args.target))
            return 0
        if args.command == "evaluate":
            evaluation = evaluate_chronologically(
                panel,
                target_column=args.target,
                estimator=args.estimator,
                test_periods=args.test_periods,
                random_state=args.random_state,
            )
            _print_json(evaluation.to_dict())
            return 0

        bundle = train_final_model(
            panel,
            target_column=args.target,
            estimator=args.estimator,
            random_state=args.random_state,
        )
        save_model(bundle, args.output)
        _print_json({
            "model_path": str(Path(args.output)),
            "target": bundle["target"],
            "estimator": bundle["estimator"],
            "training_rows": bundle["training_rows"],
            "trained_target_periods": bundle["trained_target_periods"],
            "features": bundle["features"],
            "warning": bundle["warning"],
        })
        return 0
    except (OSError, ValueError, ImportError) as error:
        parser.error(str(error))
    return 2


def _inspect(panel, target_column: str) -> dict:
    years = sorted(int(value) for value in panel["period"].unique())
    normalized_target = target_column.strip().casefold()
    present = normalized_target in panel.columns
    result = {
        "rows": int(len(panel)),
        "banks": int(panel["bank_id"].nunique()),
        "years": years,
        "periods_per_bank": {
            str(bank): int(count)
            for bank, count in panel.groupby("bank_id")["period"].nunique().items()
        },
        "target_column": normalized_target,
        "target_available": present,
        "columns": list(panel.columns),
        "can_form_one_year_ahead_pairs": False,
    }
    if present:
        try:
            supervised, _ = make_supervised_frame(panel, normalized_target)
            result["can_form_one_year_ahead_pairs"] = True
            result["supervised_pairs"] = int(len(supervised))
            result["target_years"] = sorted(
                int(value) for value in supervised["target_period"].unique()
            )
        except ValueError as error:
            result["supervised_data_issue"] = str(error)
    return result


def _add_input_options(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("input", help="Chemin CSV ou XLSX.")
    parser.add_argument("--sheet", default=0, help="Nom ou index de feuille Excel.")
    parser.add_argument("--header-row", type=int, default=0, help="Ligne d’en-tête, indexée à partir de 0.")
    parser.add_argument("--amount-unit", choices=("TND", "KDT", "MDT"))
    parser.add_argument("--period", type=int, help="Année à ajouter à un fichier mono-année sans date.")
    parser.add_argument("--target", default="npl_ratio_pct")
    parser.add_argument("--target-unit", choices=("percent", "fraction"), default="percent")


def _add_model_options(parser: argparse.ArgumentParser) -> None:
    parser.add_argument(
        "--estimator",
        choices=("random_forest", "ridge"),
        default="random_forest",
    )
    parser.add_argument("--random-state", type=int, default=42)


def _print_json(value: dict) -> None:
    print(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False))


if __name__ == "__main__":
    sys.exit(main())
