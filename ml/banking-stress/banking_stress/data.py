"""Import and prepare annual bank-panel data without temporal target leakage."""

from __future__ import annotations

import re
import unicodedata
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


ALIASES = {
    "bank": "bank_id",
    "bank_name": "bank_id",
    "banque": "bank_id",
    "financial_year": "period",
    "fiscal_year": "period",
    "year": "period",
    "annee": "period",
    "exercice": "period",
    "as_of_date": "period",
    "date": "period",
    "date_arrete": "period",
    "unit": "amount_unit",
    "unite": "amount_unit",
    "amount_unit": "amount_unit",
    "npl_ratio": "npl_ratio_pct",
    "ratio_npl": "npl_ratio_pct",
    "taux_npl": "npl_ratio_pct",
    "npl_pct": "npl_ratio_pct",
    "npl_ratio_pct": "npl_ratio_pct",
    "total_actifs": "total_assets",
    "actif_total": "total_assets",
    "actifs_mdt": "total_assets",
    "actifs": "total_assets",
    "capitaux_propres": "total_equity",
    "capitaux_propres_mdt": "total_equity",
    "credits_nets_mdt": "customer_receivables_net",
    "creances_clientele_brutes": "customer_receivables_gross",
    "credits_bruts": "customer_receivables_gross",
    "resultat_net_mdt": "net_profit",
    "provisions_credit": "customer_credit_provisions",
    "provisions_creances": "customer_credit_provisions",
    "depots_clientele": "customer_deposits",
    "depots_clients_mdt": "customer_deposits",
    "revenu_bancaire_net": "net_banking_income",
    "produit_net_bancaire": "net_banking_income",
    "resultat_net": "net_profit",
    "croissance_pib_pct": "gdp_growth_pct",
    "gdp_growth": "gdp_growth_pct",
    "taux_chomage_pct": "unemployment_rate_pct",
    "unemployment_rate": "unemployment_rate_pct",
    "inflation_pct": "inflation_rate_pct",
    "policy_rate": "policy_rate_pct",
    "exchange_rate_change": "exchange_rate_change_pct",
}

AMOUNT_COLUMNS = (
    "total_assets",
    "total_equity",
    "customer_receivables_gross",
    "customer_credit_provisions",
    "customer_deposits",
    "net_banking_income",
    "net_profit",
)

DERIVED_FEATURES = (
    "equity_to_assets_pct",
    "gross_credit_to_assets_pct",
    "provisions_to_gross_credit_pct",
    "deposits_to_assets_pct",
    "profit_to_assets_pct",
    "net_banking_income_to_assets_pct",
)

MACRO_FEATURES = (
    "gdp_growth_pct",
    "unemployment_rate_pct",
    "inflation_rate_pct",
    "policy_rate_pct",
    "exchange_rate_change_pct",
)

UNIT_TO_KDT = {
    "KDT": 1.0,
    "MDT": 1000.0,
    "TND": 0.001,
    "DT": 0.001,
}


def load_panel(
    source: str | Path,
    *,
    sheet_name: str | int = 0,
    header_row: int = 0,
    amount_unit: str | None = None,
    fixed_period: int | None = None,
    target_column: str | None = None,
    target_unit: str = "percent",
) -> pd.DataFrame:
    """Load CSV/XLSX data, standardize annual dates and monetary amounts to KDT."""
    path = Path(source)
    if path.suffix.casefold() == ".csv":
        frame = pd.read_csv(path, dtype=object)
    elif path.suffix.casefold() in {".xlsx", ".xlsm"}:
        frame = pd.read_excel(path, sheet_name=sheet_name, header=header_row)
    else:
        raise ValueError("Format non pris en charge : utilisez un fichier CSV ou XLSX.")

    frame.columns = [_canonical_name(column) for column in frame.columns]
    if len(set(frame.columns)) != len(frame.columns):
        raise ValueError("Plusieurs colonnes ont le même nom après harmonisation.")
    frame = frame.rename(columns={column: ALIASES.get(column, column) for column in frame})
    frame = _coalesce_alias_columns(frame)

    if "period" not in frame and fixed_period is not None:
        frame["period"] = fixed_period
    if "bank_id" not in frame or "period" not in frame:
        raise ValueError(
            "Les colonnes banque et année sont requises; pour un fichier mono-année "
            "sans colonne de date, précisez --period."
        )

    frame["bank_id"] = frame["bank_id"].astype("string").str.strip()
    frame["period"] = frame["period"].map(_parse_year).astype("Int64")
    frame = frame.dropna(subset=["bank_id", "period"])
    frame["period"] = frame["period"].astype(int)

    for column in (*AMOUNT_COLUMNS, *MACRO_FEATURES):
        if column in frame:
            frame[column] = frame[column].map(_parse_number).astype(float)

    present_amounts = [column for column in AMOUNT_COLUMNS if column in frame]
    if present_amounts:
        unit_column = frame["amount_unit"] if "amount_unit" in frame else None
        if unit_column is None and amount_unit is None:
            raise ValueError(
                "Unité monétaire absente : fournissez une colonne unit ou --amount-unit "
                "(TND, KDT ou MDT)."
            )
        units = (
            unit_column.map(_canonical_unit)
            if unit_column is not None
            else pd.Series(_canonical_unit(amount_unit), index=frame.index)
        )
        unknown_units = sorted(set(units.dropna()) - set(UNIT_TO_KDT))
        if unknown_units:
            raise ValueError(f"Unité monétaire non reconnue : {', '.join(unknown_units)}.")
        if units.isna().any():
            raise ValueError("Chaque ligne avec des montants doit préciser son unité monétaire.")
        multipliers = units.map(UNIT_TO_KDT).astype(float)
        for column in present_amounts:
            frame[column] = frame[column] * multipliers

    normalized_target = None
    if target_column is not None:
        normalized_target = ALIASES.get(
            _canonical_name(target_column), _canonical_name(target_column)
        )
        if normalized_target not in frame:
            raise ValueError(f"Colonne cible absente : {normalized_target}.")
        if target_unit not in {"percent", "fraction"}:
            raise ValueError("L’unité de cible doit être explicitement percent ou fraction.")
        frame[normalized_target] = frame[normalized_target].map(_parse_number).astype(float)
        if target_unit == "fraction":
            frame[normalized_target] = frame[normalized_target] * 100.0

    observed_columns = [
        column for column in (*AMOUNT_COLUMNS, *MACRO_FEATURES, normalized_target or "")
        if column in frame
    ]
    if observed_columns:
        frame = frame.loc[frame[observed_columns].notna().any(axis=1)]
    return frame.reset_index(drop=True)


def make_supervised_frame(
    panel: pd.DataFrame,
    target_column: str,
) -> tuple[pd.DataFrame, list[str]]:
    """Predict next year's target from only current-year observed features."""
    target = ALIASES.get(_canonical_name(target_column), _canonical_name(target_column))
    if target not in panel:
        raise ValueError(f"Colonne cible absente : {target}.")

    data = panel.copy()
    data[target] = data[target].map(_parse_number).astype(float)
    if data.duplicated(["bank_id", "period"]).any():
        raise ValueError("Une seule ligne par banque et par année est autorisée.")

    _add_ratio_features(data)
    data = data.sort_values(["bank_id", "period"]).reset_index(drop=True)
    grouped = data.groupby("bank_id", sort=False, observed=True)
    data["_target_next"] = grouped[target].shift(-1)
    data["_target_period"] = grouped["period"].shift(-1)
    data["lagged_target"] = data[target]

    consecutive = data["_target_period"].eq(data["period"] + 1)
    supervised = data.loc[
        consecutive & data["_target_next"].notna()
    ].copy()
    supervised = supervised.rename(columns={"_target_next": "target"})
    supervised["target_period"] = supervised.pop("_target_period").astype(int)

    feature_columns = [
        column for column in (*DERIVED_FEATURES, *MACRO_FEATURES, "lagged_target")
        if column in supervised and supervised[column].notna().any()
    ]
    if not feature_columns:
        raise ValueError("Aucune variable explicative exploitable n’a pu être calculée.")
    if supervised.empty:
        raise ValueError(
            "Aucune paire banque-année consécutive avec une cible disponible; "
            "une série pluriannuelle est nécessaire."
        )
    return supervised, feature_columns


def _add_ratio_features(frame: pd.DataFrame) -> None:
    for feature, numerator, denominator in (
        ("equity_to_assets_pct", "total_equity", "total_assets"),
        ("gross_credit_to_assets_pct", "customer_receivables_gross", "total_assets"),
        ("provisions_to_gross_credit_pct", "customer_credit_provisions",
         "customer_receivables_gross"),
        ("deposits_to_assets_pct", "customer_deposits", "total_assets"),
        ("profit_to_assets_pct", "net_profit", "total_assets"),
        ("net_banking_income_to_assets_pct", "net_banking_income", "total_assets"),
    ):
        if numerator in frame and denominator in frame:
            divisor = frame[denominator].where(frame[denominator] > 0)
            frame[feature] = frame[numerator].div(divisor).mul(100)


def _canonical_name(value: Any) -> str:
    text = unicodedata.normalize("NFKD", str(value))
    text = "".join(character for character in text if not unicodedata.combining(character))
    text = text.casefold().replace("%", " pct ")
    text = re.sub(r"[^a-z0-9]+", "_", text).strip("_")
    return re.sub(r"_+", "_", text)


def _canonical_unit(value: Any) -> str | float:
    if value is None or pd.isna(value):
        return np.nan
    unit = str(value).strip().upper().replace(" ", "")
    return {"KDT": "KDT", "MDT": "MDT", "TND": "TND", "DT": "DT"}.get(unit, unit)


def _parse_year(value: Any) -> int | None:
    if value is None or pd.isna(value):
        return None
    if isinstance(value, (int, np.integer)):
        return int(value) if 1900 <= int(value) <= 2200 else None
    if isinstance(value, (float, np.floating)) and float(value).is_integer():
        year = int(value)
        return year if 1900 <= year <= 2200 else None
    text = str(value).strip()
    match = re.fullmatch(r"(19|20|21|22)\d{2}", text)
    if match:
        return int(text)
    iso_date = re.match(r"^(19|20|21|22)\d{2}-\d{2}-\d{2}", text)
    if iso_date:
        return int(text[:4])
    dmy_date = re.fullmatch(r"\d{1,2}[./-]\d{1,2}[./-]((19|20|21|22)\d{2})", text)
    if dmy_date:
        return int(dmy_date.group(1))
    parsed = pd.to_datetime(text, errors="coerce", dayfirst=True)
    return int(parsed.year) if not pd.isna(parsed) else None


def _parse_number(value: Any) -> float:
    if value is None or pd.isna(value):
        return np.nan
    if isinstance(value, (int, float, np.number)):
        return float(value)
    text = str(value).strip().replace("\u00a0", "").replace(" ", "").replace("’", "")
    if not text:
        return np.nan
    if "," in text and "." in text:
        decimal = "," if text.rfind(",") > text.rfind(".") else "."
        thousands = "." if decimal == "," else ","
        text = text.replace(thousands, "").replace(decimal, ".")
    elif "," in text:
        text = text.replace(",", ".")
    try:
        return float(text)
    except ValueError:
        return np.nan


def _coalesce_alias_columns(frame: pd.DataFrame) -> pd.DataFrame:
    merged_columns: dict[str, pd.Series] = {}
    for column in dict.fromkeys(frame.columns):
        candidates = frame.loc[:, frame.columns == column]
        merged = candidates.iloc[:, 0].copy()
        for index in range(1, candidates.shape[1]):
            candidate = candidates.iloc[:, index]
            if column == "period":
                left = merged.map(_parse_year)
                right = candidate.map(_parse_year)
            elif column in AMOUNT_COLUMNS or column in MACRO_FEATURES:
                left = merged.map(_parse_number)
                right = candidate.map(_parse_number)
            else:
                left = merged.astype("string").str.strip()
                right = candidate.astype("string").str.strip()
            conflicts = left.notna() & right.notna() & left.ne(right)
            if conflicts.any():
                raise ValueError(
                    f"Colonnes sources contradictoires après harmonisation : {column}."
                )
            merged = merged.combine_first(candidate)
        merged_columns[column] = merged
    return pd.DataFrame(merged_columns, index=frame.index)
