"""FDIC Financials collection, inspection, and traceable panel preparation."""

from __future__ import annotations

import argparse
import calendar
import csv
import hashlib
import json
import logging
import re
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path
from typing import Any

import pandas as pd


API_URL = "https://api.fdic.gov/banks/financials"
API_DOCS = "https://api.fdic.gov/banks/docs/"
FIELD_DOCS = "https://api.fdic.gov/banks/docs/risview_properties.yaml"
API_FIELDS = (
    "CERT",
    "REPDTE",
    "ID",
    "NAME",
    "ASSET",
    "EQ",
    "EQTOT",
    "LNLS",
    "LNLSNET",
    "LNLSRES",
    "NETINC",
    "ROA",
    "ROE",
    "NCLNLSR",
    "NTLNLSR",
    "NTLNLS",
    "LNATRESR",
    "RBC1AAJ",
    "IDT1RWAJR",
    "NPERFV",
    "DEP",
)
EXPECTED_QUARTERS = tuple(
    f"{year}Q{quarter}"
    for year in range(2015, 2026)
    for quarter in range(1, 5)
)
RATIO_FIELDS = (
    "ROA",
    "ROE",
    "NCLNLSR",
    "NTLNLSR",
    "LNATRESR",
    "RBC1AAJ",
    "IDT1RWAJR",
    "NPERFV",
)
MONETARY_FIELDS = (
    "ASSET",
    "EQ",
    "EQTOT",
    "LNLS",
    "LNLSNET",
    "LNLSRES",
    "NETINC",
    "NTLNLS",
    "DEP",
)
FIELD_DETAILS: dict[str, tuple[str, str, str, str]] = {
    "CERT": (
        "A unique number assigned by FDIC to identify institutions and issue insurance certificates.",
        "Identifiant (sans unité)",
        "identifiant",
        "Clé banque",
    ),
    "REPDTE": (
        "The last day of the financial reporting period selected.",
        "Date",
        "date",
        "Clé période",
    ),
    "ID": (
        "FDIC API record identifier, combining institution and report date.",
        "Identifiant (sans unité)",
        "identifiant",
        "Traçabilité",
    ),
    "NAME": (
        "Name of the financial institution.",
        "Texte",
        "texte",
        "Descriptif; ne remplace pas CERT",
    ),
    "ASSET": (
        "The sum of all assets owned by the institution including cash, loans, securities, bank premises and other assets. This total does not include off-balance-sheet accounts.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Taille / variables explicatives",
    ),
    "EQ": (
        "Equity capital.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Capitalisation",
    ),
    "EQTOT": (
        "Total equity capital.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Capitalisation; vérifier cohérence avec EQ",
    ),
    "LNLS": (
        "Loans and leases, plus unearned income.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Encours de crédit brut (champ FDIC)",
    ),
    "LNLSNET": (
        "Loans and leases, net.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Encours net; ne pas assimiler au brut",
    ),
    "LNLSRES": (
        "Allowance for loan and lease losses.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Réserve / provisions de crédit",
    ),
    "NETINC": (
        "Net income.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Rentabilité",
    ),
    "ROA": (
        "Return on assets (ROA).",
        "% (ratio FDIC)",
        "ratio",
        "Rentabilité",
    ),
    "ROE": (
        "Return on Equity (ROE).",
        "% (ratio FDIC)",
        "ratio",
        "Rentabilité; sensible aux fonds propres faibles/négatifs",
    ),
    "NCLNLSR": (
        "Noncurrent loans and leases / gross loans and leases.",
        "% (ratio FDIC)",
        "ratio",
        "Cible candidate: prêts non courants / prêts bruts",
    ),
    "NTLNLSR": (
        "Net charge-offs / loans and leases.",
        "% (ratio FDIC)",
        "ratio",
        "Cible candidate de pertes; proxy, pas coût du risque comptable",
    ),
    "NTLNLS": (
        "Total loans and leases net charge-offs.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Cible candidate de pertes en montant",
    ),
    "LNATRESR": (
        "Loan loss reserve / gross loans and leases.",
        "% (ratio FDIC)",
        "ratio",
        "Cible candidate: couverture des crédits",
    ),
    "RBC1AAJ": (
        "Leverage ratio - Prompt Corrective Action (PCA).",
        "% (ratio FDIC)",
        "ratio",
        "Cible candidate de capital",
    ),
    "IDT1RWAJR": (
        "Tier 1 risk-based capital ratio.",
        "% (ratio FDIC)",
        "ratio",
        "Cible candidate de solvabilité",
    ),
    "NPERFV": (
        "Nonperforming assets / total assets.",
        "% (ratio FDIC)",
        "ratio",
        "Risque de crédit; périmètre différent de NCLNLSR",
    ),
    "DEP": (
        "The sum of all deposits including demand, money market, other savings, time deposits, and deposits in foreign offices.",
        "Milliers de dollars US (export financier FDIC)",
        "numérique",
        "Structure de financement",
    ),
}


def parse_quarter(value: str) -> tuple[int, int]:
    match = re.fullmatch(r"(\d{4})[Qq]([1-4])", value.strip())
    if not match:
        raise ValueError(f"Période invalide {value!r}; format attendu: AAAA-Tn, ex. 2025Q4.")
    return int(match.group(1)), int(match.group(2))


def quarter_periods(start: str, end: str) -> list[tuple[str, str]]:
    start_year, start_q = parse_quarter(start)
    end_year, end_q = parse_quarter(end)
    if (start_year, start_q) > (end_year, end_q):
        raise ValueError("La période de début doit précéder ou égaler la période de fin.")
    periods = []
    year, quarter = start_year, start_q
    while (year, quarter) <= (end_year, end_q):
        month = quarter * 3
        last_day = date(year, month, calendar.monthrange(year, month)[1])
        periods.append((f"{year}Q{quarter}", last_day.strftime("%Y%m%d")))
        if quarter == 4:
            year, quarter = year + 1, 1
        else:
            quarter += 1
    return periods


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _atomic_json(path: Path, value: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            "w", encoding="utf-8", newline="\n", dir=path.parent, delete=False
        ) as stream:
            temp_path = Path(stream.name)
            json.dump(value, stream, ensure_ascii=False, indent=2, allow_nan=False)
            stream.write("\n")
        temp_path.replace(path)
    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink()


def parse_official_field_definitions(yaml_text: str) -> dict[str, dict[str, str]]:
    """Extract the FDIC Financials field labels and descriptions without a YAML dependency."""
    schema_start = re.search(r"(?m)^  data:\s*$", yaml_text)
    if schema_start:
        properties_start = re.search(
            r"(?m)^    properties:\s*$", yaml_text[schema_start.end():]
        )
        if not properties_start:
            raise ValueError("Le schéma FDIC ne contient pas data.properties.")
        start = schema_start.end() + properties_start.end()
        sibling = re.search(r"(?m)^  [A-Za-z_][A-Za-z0-9_]*:\s*$", yaml_text[start:])
        yaml_text = yaml_text[start:start + sibling.start()] if sibling else yaml_text[start:]
    starts = list(re.finditer(r"(?m)^      ([A-Z][A-Z0-9_]*):\s*$", yaml_text))
    definitions: dict[str, dict[str, str]] = {}
    for index, match in enumerate(starts):
        end = starts[index + 1].start() if index + 1 < len(starts) else len(yaml_text)
        lines = yaml_text[match.end():end].splitlines()
        item: dict[str, str] = {}
        cursor = 0
        while cursor < len(lines):
            line = lines[cursor]
            property_match = re.match(r"^        (title|description|type|x-elastic-type):(?:\s*(.*))?$", line)
            if not property_match:
                cursor += 1
                continue
            name, value = property_match.group(1), (property_match.group(2) or "").strip()
            if name == "description" and value in {">", ">-", "|", "|-"}:
                parts = []
                cursor += 1
                while cursor < len(lines) and (
                    not lines[cursor].strip() or lines[cursor].startswith("          ")
                ):
                    if lines[cursor].strip():
                        parts.append(lines[cursor].strip())
                    cursor += 1
                item[name] = " ".join(parts)
                continue
            item[name] = value.strip("'\"")
            cursor += 1
        title = item.get("title", "")
        description = item.get("description", "")
        if title or description:
            definitions[match.group(1)] = {
                "title": title,
                "description": description,
                "type": item.get("type", ""),
                "elastic_type": item.get("x-elastic-type", ""),
            }
    return definitions


def fetch_official_field_definitions(metadata_dir: Path) -> Path:
    request = urllib.request.Request(
        FIELD_DOCS,
        headers={"Accept": "text/yaml", "User-Agent": "SIX7-banking-stress-data-preparation/1.0"},
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        yaml_text = response.read().decode("utf-8")
    definitions = parse_official_field_definitions(yaml_text)
    if not definitions:
        raise RuntimeError(f"Aucune définition FDIC lisible depuis {FIELD_DOCS}.")
    output = metadata_dir / "fdic_field_definitions.json"
    _atomic_json(
        output,
        {
            "source": FIELD_DOCS,
            "retrieved_at_utc": pd.Timestamp.now(tz="UTC").isoformat(),
            "fields": definitions,
        },
    )
    return output


def _request_json(params: dict[str, str], retries: int = 4) -> dict[str, Any]:
    url = f"{API_URL}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "SIX7-banking-stress-data-preparation/1.0",
        },
    )
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                body = response.read()
            payload = json.loads(body.decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("Réponse FDIC JSON invalide: objet racine attendu.")
            return payload
        except urllib.error.HTTPError as error:
            retryable = error.code == 429 or 500 <= error.code < 600
            if not retryable or attempt == retries - 1:
                raise RuntimeError(f"Erreur HTTP FDIC {error.code} pour {url}") from error
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
            if attempt == retries - 1:
                raise RuntimeError(f"Échec réseau/JSON FDIC pour {url}: {error}") from error
        time.sleep(min(2**attempt, 8))
    raise RuntimeError(f"Échec FDIC après {retries} tentatives: {url}")


def collect_quarter(
    quarter: str,
    report_date: str,
    raw_dir: Path,
    metadata_dir: Path,
    *,
    page_size: int = 10_000,
    retries: int = 4,
    request_delay: float = 0.1,
) -> dict[str, Any]:
    if not 1 <= page_size <= 10_000:
        raise ValueError("La taille de page FDIC doit être comprise entre 1 et 10 000.")
    raw_dir.mkdir(parents=True, exist_ok=True)
    metadata_dir.mkdir(parents=True, exist_ok=True)
    filename = f"fdic_financials_{quarter}.csv"
    csv_path = raw_dir / filename
    manifest_path = metadata_dir / "fdic_downloads.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {
        "source": API_URL,
        "documentation": API_DOCS,
        "fields_documentation": FIELD_DOCS,
        "fields": list(API_FIELDS),
        "periods": {},
    }

    existing = manifest.get("periods", {}).get(quarter)
    if csv_path.exists():
        if existing and existing.get("sha256") == sha256_file(csv_path):
            return {**existing, "status": "skipped_verified"}
        raise FileExistsError(
            f"{csv_path} existe mais n'est pas vérifié par le manifeste; aucun écrasement effectué."
        )

    rows: list[dict[str, Any]] = []
    pages: list[dict[str, int]] = []
    expected_total: int | None = None
    offset = 0
    params_base = {
        "filters": f"REPDTE:{report_date}",
        "fields": ",".join(API_FIELDS),
    }
    while expected_total is None or offset < expected_total:
        params = {
            **params_base,
            "limit": str(page_size),
            "offset": str(offset),
        }
        payload = _request_json(params, retries=retries)
        meta = payload.get("meta") or {}
        total = meta.get("total")
        if total is None:
            total = (payload.get("totals") or {}).get("count")
        if total is None:
            raise RuntimeError(f"Réponse FDIC sans nombre total pour {quarter}, offset {offset}.")
        total = int(total)
        if expected_total is None:
            expected_total = total
        elif total != expected_total:
            raise RuntimeError(f"Total FDIC instable pendant la pagination de {quarter}.")
        page = payload.get("data")
        if not isinstance(page, list):
            raise RuntimeError(f"Réponse FDIC sans page de données pour {quarter}, offset {offset}.")
        if expected_total == 0:
            break
        if not page:
            raise RuntimeError(
                f"Page FDIC vide avant la fin annoncée pour {quarter}, offset {offset}."
            )
        flattened = []
        for record in page:
            item = record.get("data") if isinstance(record, dict) else None
            if not isinstance(item, dict):
                raise RuntimeError(f"Enregistrement FDIC mal formé pour {quarter}, offset {offset}.")
            flattened.append(item)
        rows.extend(flattened)
        pages.append({"offset": offset, "rows": len(flattened)})
        offset += len(flattened)
        if len(flattened) < page_size and offset < expected_total:
            raise RuntimeError(
                f"Page FDIC incomplète pour {quarter}: {offset}/{expected_total} lignes."
            )
        if request_delay:
            time.sleep(request_delay)

    if expected_total is None:
        raise RuntimeError(f"Aucune réponse FDIC reçue pour {quarter}.")
    if len(rows) != expected_total:
        raise RuntimeError(
            f"Pagination incomplète pour {quarter}: {len(rows)}/{expected_total} lignes."
        )
    if expected_total and not {"CERT", "REPDTE"}.issubset(rows[0]):
        raise RuntimeError("La réponse FDIC ne contient pas les clés CERT et REPDTE.")
    keys = [(str(row.get("CERT")), str(row.get("REPDTE"))) for row in rows]
    if len(set(keys)) != len(keys):
        raise RuntimeError(f"Clés CERT+REPDTE dupliquées dans la réponse FDIC {quarter}.")
    unexpected_dates = sorted({key[1] for key in keys if key[1] != report_date})
    if unexpected_dates:
        raise RuntimeError(f"Dates inattendues pour {quarter}: {unexpected_dates[:5]}.")

    timestamp = pd.Timestamp.now(tz="UTC").isoformat()
    if expected_total:
        fieldnames = list(API_FIELDS)
        if "ID" not in fieldnames:
            fieldnames.append("ID")
        temp_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(
                "w",
                encoding="utf-8-sig",
                newline="",
                dir=raw_dir,
                delete=False,
                suffix=".tmp",
            ) as stream:
                temp_path = Path(stream.name)
                writer = csv.DictWriter(stream, fieldnames=fieldnames, extrasaction="ignore")
                writer.writeheader()
                writer.writerows(rows)
            temp_path.replace(csv_path)
        finally:
            if temp_path and temp_path.exists():
                temp_path.unlink()
        digest = sha256_file(csv_path)
        status = "downloaded"
    else:
        digest = None
        status = "empty"

    entry = {
        "status": status,
        "quarter": quarter,
        "report_date": report_date,
        "url": API_URL,
        "parameters": {
            **params_base,
            "limit": page_size,
            "pagination": "offset",
        },
        "downloaded_at_utc": timestamp,
        "fields": list(API_FIELDS),
        "row_count": expected_total,
        "pages": pages,
        "sha256": digest,
        "file": filename if expected_total else None,
    }
    manifest.setdefault("periods", {})[quarter] = entry
    manifest["updated_at_utc"] = timestamp
    _atomic_json(manifest_path, manifest)
    return entry


def collect_range(
    start: str,
    end: str,
    raw_dir: Path,
    metadata_dir: Path,
    *,
    page_size: int = 10_000,
    request_delay: float = 0.1,
) -> dict[str, Any]:
    results = []
    failures: dict[str, str] = {}
    for quarter, report_date in quarter_periods(start, end):
        try:
            results.append(
                collect_quarter(
                    quarter,
                    report_date,
                    raw_dir,
                    metadata_dir,
                    page_size=page_size,
                    request_delay=request_delay,
                )
            )
        except (OSError, RuntimeError, ValueError) as error:
            failures[quarter] = str(error)
            logging.error("%s: %s", quarter, error)
    successful = [item for item in results if item["status"] in {"downloaded", "skipped_verified"}]
    empty = [item["quarter"] for item in results if item["status"] == "empty"]
    return {
        "requested_periods": len(quarter_periods(start, end)),
        "downloaded_or_verified": len(successful),
        "empty_periods": empty,
        "failures": failures,
        "periods": results,
    }


def _read_csv(
    path: Path,
    *,
    usecols: Any = None,
) -> tuple[pd.DataFrame, str, str]:
    raw = path.read_bytes()
    encodings = ("utf-8-sig", "utf-8", "cp1252")
    text = None
    encoding = ""
    for candidate in encodings:
        try:
            text = raw[:65536].decode(candidate)
            encoding = candidate
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        raise UnicodeError(f"Encodage CSV non reconnu: {path}")
    try:
        delimiter = csv.Sniffer().sniff(text, delimiters=",;\t|").delimiter
    except csv.Error:
        delimiter = ","
    frame = pd.read_csv(
        path,
        encoding=encoding,
        sep=delimiter,
        low_memory=False,
        usecols=usecols,
    )
    return frame, encoding, delimiter


def inspect_csv(path: Path) -> dict[str, Any]:
    frame, encoding, delimiter = _read_csv(path)
    if not {"CERT", "REPDTE"}.issubset(frame.columns):
        raise ValueError(f"{path} doit contenir les colonnes CERT et REPDTE.")
    cert = frame["CERT"].astype("string").str.strip()
    report_dates = frame["REPDTE"].astype("string").str.strip()
    key_frame = pd.DataFrame({"CERT": cert, "REPDTE": report_dates})
    missing: dict[str, float] = {}
    non_missing: dict[str, int] = {}
    column_types: dict[str, str] = {}
    non_numeric: dict[str, int] = {}
    for column in frame.columns:
        series = frame[column]
        missing[column] = round(float(series.isna().mean() * 100), 6)
        non_missing[column] = int(series.notna().sum())
        values = series.dropna()
        if values.empty:
            column_types[column] = "all_missing"
            continue
        numeric = pd.to_numeric(values, errors="coerce")
        parsed = int(numeric.notna().sum())
        non_numeric[column] = int(len(values) - parsed)
        if parsed == len(values):
            column_types[column] = "integer" if (numeric % 1 == 0).all() else "numeric"
        elif parsed:
            column_types[column] = "mixed"
        else:
            column_types[column] = "text"
    unique_dates = sorted(str(value) for value in report_dates.dropna().unique())
    ratio_summary = {}
    anomaly_counts = {}
    for column in RATIO_FIELDS:
        if column not in frame:
            continue
        values = pd.to_numeric(frame[column], errors="coerce").dropna()
        if values.empty:
            continue
        q1, q3 = values.quantile([0.25, 0.75])
        iqr = q3 - q1
        ratio_summary[column] = {
            "non_missing": int(values.size),
            "missing_pct": missing[column],
            "min": float(values.min()),
            "p01": float(values.quantile(0.01)),
            "median": float(values.median()),
            "p99": float(values.quantile(0.99)),
            "max": float(values.max()),
        }
        anomaly_counts[column] = {
            "negative": int((values < 0).sum()),
            "above_100": int((values > 100).sum()),
            "outside_iqr_1_5": int(((values < q1 - 1.5 * iqr) | (values > q3 + 1.5 * iqr)).sum()),
        }
    return {
        "file": str(path),
        "rows": int(len(frame)),
        "columns": int(len(frame.columns)),
        "encoding": encoding,
        "delimiter": delimiter,
        "column_names": list(frame.columns),
        "banks": int(cert.nunique(dropna=True)),
        "missing_cert": int(cert.isna().sum()),
        "missing_report_date": int(report_dates.isna().sum()),
        "report_dates": unique_dates,
        "quarters": len(unique_dates),
        "duplicate_cert_report_date": int(key_frame.duplicated().sum()),
        "missing_pct": missing,
        "non_missing": non_missing,
        "column_types": column_types,
        "non_numeric_values": non_numeric,
        "ratio_summary": ratio_summary,
        "ratio_anomalies": anomaly_counts,
        "all_missing_columns": [name for name, value in missing.items() if value == 100],
    }


def _quarter_for_date(value: pd.Timestamp) -> str:
    return f"{value.year}Q{((value.month - 1) // 3) + 1}"


def _normalize_panel(
    frame: pd.DataFrame,
    source_file: str,
    source_hash: str,
    source_priority: int,
) -> pd.DataFrame:
    if not {"CERT", "REPDTE"}.issubset(frame.columns):
        raise ValueError(f"{source_file}: colonnes CERT et REPDTE absentes.")
    normalized = frame.copy()
    normalized["CERT"] = pd.to_numeric(normalized["CERT"], errors="coerce").astype("Int64")
    raw_dates = normalized["REPDTE"].astype("string").str.strip()
    dates = pd.to_datetime(raw_dates, format="%Y%m%d", errors="coerce")
    missing = dates.isna()
    if missing.any():
        dates.loc[missing] = pd.to_datetime(raw_dates.loc[missing], errors="coerce")
    if normalized["CERT"].isna().any() or dates.isna().any():
        raise ValueError(f"{source_file}: clé CERT/REPDTE vide ou invalide; aucune ligne supprimée.")
    normalized["REPDTE"] = dates.dt.strftime("%Y-%m-%d")
    for column in normalized.columns:
        if column in {"CERT", "REPDTE", "ID", "NAME"}:
            continue
        numeric = pd.to_numeric(normalized[column], errors="coerce")
        if numeric.notna().sum() == normalized[column].notna().sum():
            normalized[column] = numeric
    metadata = pd.DataFrame(
        {
            "source_file": source_file,
            "source_sha256": source_hash,
            "_source_priority": source_priority,
        },
        index=normalized.index,
    )
    return pd.concat([normalized.copy(), metadata], axis=1)


def prepare_panel(raw_dir: Path, processed_dir: Path, reports_dir: Path) -> dict[str, Any]:
    files = sorted(raw_dir.glob("*.csv"))
    if not files:
        raise FileNotFoundError(f"Aucun CSV FDIC dans {raw_dir}.")
    frames = []
    source_hashes = {}
    for path in files:
        frame, _, _ = _read_csv(path)
        source_hash = sha256_file(path)
        source_priority = 20 if path.name.startswith("fdic_financials_") else 10
        normalized = _normalize_panel(
            frame, path.name, source_hash, source_priority
        )
        frames.append(normalized)
        source_hashes[path.name] = source_hash
    panel = pd.concat(frames, ignore_index=True, sort=False).copy()
    key_columns = ["CERT", "REPDTE"]
    contributors = pd.DataFrame(
        {
            "contributing_sources": [
                json.dumps([value], ensure_ascii=False)
                for value in panel["source_file"]
            ]
        },
        index=panel.index,
    )
    panel = pd.concat([panel, contributors], axis=1)
    duplicates = panel[panel.duplicated(key_columns, keep=False)].copy()
    duplicate_rows: list[dict[str, Any]] = []
    duplicate_groups = 0
    conflicting_groups = 0
    if not duplicates.empty:
        grouped = duplicates.groupby(key_columns, dropna=False, sort=True)
        duplicate_groups = int(grouped.ngroups)
        ordered_duplicates = duplicates.sort_values(
            [*key_columns, "_source_priority", "source_file"], kind="stable"
        )
        winners = ordered_duplicates.drop_duplicates(key_columns, keep="last")
        winner_indices = set(winners.index)
        compare_columns = [
            column for column in panel.columns
            if column not in {"source_file", "source_sha256", "_source_priority", "contributing_sources"}
        ]
        conflict_flags = (
            grouped[compare_columns]
            .nunique(dropna=True)
            .gt(1)
            .any(axis=1)
        )
        conflicting_groups = int(conflict_flags.sum())
        contributor_table = (
            grouped["source_file"]
            .agg(lambda values: json.dumps(sorted(set(values.astype(str))), ensure_ascii=False))
            .rename("contributing_sources")
            .reset_index()
        )
        discarded = ordered_duplicates.loc[
            ~ordered_duplicates.index.isin(winner_indices),
            [*key_columns, "source_file"],
        ].rename(columns={"source_file": "discarded_source"})
        winner_sources = winners[[*key_columns, "source_file"]].rename(
            columns={"source_file": "selected_source"}
        )
        audit = discarded.merge(winner_sources, on=key_columns, how="left")
        conflict_table = conflict_flags.rename(
            "conflicting_non_null_values"
        ).reset_index()
        audit = audit.merge(conflict_table, on=key_columns, how="left")
        audit["selection_rule"] = (
            "API values take precedence; snapshot backfills only fields not requested from the API; "
            "then lexicographic source filename"
        )
        duplicate_rows = audit[
            [
                "CERT",
                "REPDTE",
                "selected_source",
                "discarded_source",
                "selection_rule",
                "conflicting_non_null_values",
            ]
        ].to_dict("records")

        panel = panel.sort_values(
            ["_source_priority", "source_file"], kind="stable"
        ).drop_duplicates(key_columns, keep="last")
        backfill_columns = [
            column for column in panel.columns
            if column not in API_FIELDS and column not in {
                *key_columns,
                "source_file",
                "source_sha256",
                "_source_priority",
                "contributing_sources",
            }
        ]
        if backfill_columns:
            supplemental = (
                ordered_duplicates.groupby(key_columns, as_index=False, sort=True)[backfill_columns]
                .last()
            )
            panel = panel.merge(
                supplemental,
                on=key_columns,
                how="left",
                suffixes=("", "__supplemental"),
                sort=False,
            )
            fallback_columns = [f"{column}__supplemental" for column in backfill_columns]
            fallback = panel[fallback_columns].set_axis(backfill_columns, axis=1)
            combined = panel[backfill_columns].combine_first(fallback)
            panel = pd.concat(
                [
                    panel.drop(columns=[*backfill_columns, *fallback_columns]),
                    combined,
                ],
                axis=1,
            )
        panel = panel.drop(columns="contributing_sources").merge(
            contributor_table,
            on=key_columns,
            how="left",
            sort=False,
        )
        panel["contributing_sources"] = panel["contributing_sources"].fillna(
            panel["source_file"].map(
                lambda value: json.dumps([value], ensure_ascii=False)
            )
        )

    panel["_date_sort"] = pd.to_datetime(panel["REPDTE"], errors="raise")
    panel = panel.sort_values(["CERT", "_date_sort"], kind="stable").drop(columns="_date_sort")
    panel = panel.drop(columns="_source_priority").reset_index(drop=True)
    processed_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)
    output = processed_dir / "fdic_financials_historical.csv"
    temp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            "w", encoding="utf-8-sig", newline="", dir=processed_dir, delete=False, suffix=".tmp"
        ) as stream:
            temp_path = Path(stream.name)
            panel.to_csv(stream, index=False)
        temp_path.replace(output)
    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink()

    audit_path = reports_dir / "fdic_duplicate_resolution.csv"
    audit_frame = pd.DataFrame(
        duplicate_rows,
        columns=[
            "CERT",
            "REPDTE",
            "selected_source",
            "discarded_source",
            "selection_rule",
            "conflicting_non_null_values",
        ],
    )
    audit_frame.to_csv(audit_path, index=False, encoding="utf-8-sig")
    return {
        "file": str(output),
        "rows": int(len(panel)),
        "banks": int(panel["CERT"].nunique()),
        "dates": sorted(panel["REPDTE"].astype(str).unique().tolist()),
        "duplicate_keys_found": duplicate_groups,
        "duplicate_rows_resolved": len(duplicate_rows),
        "conflicting_duplicate_groups": conflicting_groups,
        "duplicate_audit": str(audit_path),
        "source_files": source_hashes,
    }


def _quarter_pairs(panel: pd.DataFrame, column: str) -> int:
    if column not in panel:
        return 0
    rows = panel.loc[panel[column].notna(), ["CERT", "REPDTE"]].copy()
    dates = pd.to_datetime(rows["REPDTE"], errors="coerce")
    rows["_quarter"] = dates.dt.year * 4 + ((dates.dt.month - 1) // 3)
    next_quarter = rows.groupby("CERT", sort=False)["_quarter"].shift(-1)
    return int(next_quarter.eq(rows["_quarter"] + 1).sum())


def _target_summary(panel: pd.DataFrame) -> list[dict[str, Any]]:
    candidates = [
        ("NCLNLSR", "Ratio FDIC de prêts et contrats de location non courants sur prêts bruts."),
        ("NTLNLSR", "Ratio FDIC de pertes nettes sur prêts/contrats de location; proxy de pertes, pas coût du risque comptable."),
        ("LNATRESR", "Ratio FDIC de réserves pour pertes sur prêts sur prêts bruts."),
        ("IDT1RWAJR", "Ratio FDIC de capital Tier 1 fondé sur les actifs pondérés par le risque."),
        ("RBC1AAJ", "Ratio de levier FDIC sous Prompt Corrective Action."),
    ]
    results = []
    for column, definition in candidates:
        values = pd.to_numeric(panel[column], errors="coerce") if column in panel else pd.Series(dtype=float)
        results.append({
            "column": column,
            "definition": definition,
            "unit": "% (ratio FDIC)",
            "history_rows": int(values.notna().sum()),
            "first_date": min(panel.loc[values.notna(), "REPDTE"]) if values.notna().any() else None,
            "last_date": max(panel.loc[values.notna(), "REPDTE"]) if values.notna().any() else None,
            "consecutive_quarter_pairs": _quarter_pairs(panel, column),
            "limits": (
                "Dénominateur et définition réglementaire spécifiques FDIC; validation de stabilité historique nécessaire. "
                "Aucune cible décalée n'est créée et aucun modèle n'est entraîné."
            ),
        })
    return results


def inspect_local_banking_data(banking_dir: Path) -> list[dict[str, Any]]:
    summaries = []
    for path in sorted(banking_dir.glob("*.csv")):
        frame, _, _ = _read_csv(path)
        bank_count = int(frame["bank_name"].nunique()) if "bank_name" in frame else None
        dates = (
            sorted(frame["as_of_date"].dropna().astype(str).unique().tolist())
            if "as_of_date" in frame
            else []
        )
        indicators = {}
        for column in (
            "total_assets",
            "total_equity",
            "customer_receivables_gross",
            "customer_credit_provisions",
            "net_profit",
        ):
            if column in frame:
                indicators[column] = {
                    "available": int(frame[column].notna().sum()),
                    "total": int(len(frame)),
                    "missing_pct": round(float(frame[column].isna().mean() * 100), 4),
                }
        summaries.append({
            "file": path.name,
            "rows": int(len(frame)),
            "columns": int(len(frame.columns)),
            "banks": bank_count,
            "dates": dates,
            "indicators": indicators,
        })
    return summaries


def write_dictionary(snapshot_path: Path, output_path: Path) -> dict[str, Any]:
    summary = inspect_csv(snapshot_path)
    definitions_path = output_path.parent / "fdic_field_definitions.json"
    definitions = {}
    if definitions_path.exists():
        definitions = json.loads(definitions_path.read_text(encoding="utf-8")).get("fields", {})
    rows = []
    dictionary_columns = list(summary["column_names"])
    dictionary_columns.extend(
        column for column in API_FIELDS if column not in dictionary_columns
    )
    for column in dictionary_columns:
        details = FIELD_DETAILS.get(column)
        official = definitions.get(column, {})
        if details:
            _, unit, value_type, use = details
        else:
            unit = "% (ratio FDIC)" if "percentage" in official.get("elastic_type", "").casefold() else "Non précisée dans le schéma FDIC"
            value_type = summary["column_types"][column]
            use = "À qualifier avant toute utilisation ML"
        description = official.get("description") or official.get("title")
        if not description:
            description = "Définition non trouvée dans le dictionnaire officiel consulté; ne pas interpréter sans validation."
            unit = "Non déterminée"
        rows.append({
            "Nom colonne": column,
            "Description": description,
            "Unité": unit,
            "Type": value_type,
            "Source officielle": FIELD_DOCS,
            "Disponibilité": (
                f"{summary['non_missing'].get(column, 0)}"
                f"/{summary['rows']} ({100 - summary['missing_pct'].get(column, 100):.2f}%)"
                if column in summary["column_names"]
                else f"Colonne absente du CSV fourni ({summary['rows']} lignes)"
            ),
            "Utilisation ML possible": use,
        })
    output_path.parent.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(rows).to_csv(output_path, index=False, encoding="utf-8-sig")
    return summary


def write_reports(
    snapshot_info: dict[str, Any],
    panel_path: Path,
    preparation: dict[str, Any] | None,
    reports_dir: Path,
    metadata_dir: Path,
) -> dict[str, Any]:
    report_columns = {
        "CERT",
        "REPDTE",
        "NCLNLSR",
        "NTLNLSR",
        "LNATRESR",
        "IDT1RWAJR",
        "RBC1AAJ",
    }
    panel_frame, _, _ = _read_csv(
        panel_path,
        usecols=lambda column: column in report_columns,
    )
    dates = sorted(panel_frame["REPDTE"].astype(str).unique().tolist()) if "REPDTE" in panel_frame else []
    quarters = sorted({_quarter_for_date(pd.Timestamp(value)) for value in dates})
    expected_missing = [period for period in EXPECTED_QUARTERS if period not in quarters]
    target_candidates = _target_summary(panel_frame)
    target_availability = []
    for target in target_candidates:
        source = target["column"]
        count = target["history_rows"]
        missing_pct = round(100 * (1 - count / len(panel_frame)), 4) if len(panel_frame) else 100.0
        target_availability.append(
            f"| `{source}` | {count}/{len(panel_frame)} | {missing_pct:.2f}% | "
            f"{target['consecutive_quarter_pairs']} | {target['definition']} |"
        )
    indicator_columns = [
        column for column in FIELD_DETAILS
        if column not in {"CERT", "REPDTE", "ID", "NAME"}
    ]
    missing_indicator_rows = []
    availability_indicator_rows = []
    for column in indicator_columns:
        if column not in snapshot_info["missing_pct"]:
            missing_indicator_rows.append(f"| `{column}` | colonne absente de l'instantané |")
            availability_indicator_rows.append(
                f"| `{column}` | colonne absente | colonne absente |"
            )
        else:
            missing_indicator_rows.append(
                f"| `{column}` | {snapshot_info['missing_pct'][column]:.2f}% |"
            )
            availability_indicator_rows.append(
                f"| `{column}` | {snapshot_info['non_missing'][column]}/{snapshot_info['rows']} | "
                f"{snapshot_info['missing_pct'][column]:.2f}% |"
            )
    banking_dir = Path(__file__).resolve().parents[3] / "data" / "banking"
    local_banking = inspect_local_banking_data(banking_dir) if banking_dir.exists() else []
    local_banking_rows = []
    for source in local_banking:
        credits = source["indicators"].get("customer_receivables_gross")
        provisions = source["indicators"].get("customer_credit_provisions")
        credit_availability = (
            f"{credits['available']}/{credits['total']}" if credits else "n/a"
        )
        provision_availability = (
            f"{provisions['available']}/{provisions['total']}" if provisions else "n/a"
        )
        local_banking_rows.append(
            f"| `{source['file']}` | {source['rows']} | {source['banks'] or 'n/a'} | "
            f"{', '.join(source['dates']) or 'n/a'} | "
            f"{credit_availability} | {provision_availability} |"
        )
    anomaly_lines = []
    for column, counts in snapshot_info["ratio_anomalies"].items():
        anomaly_lines.append(
            f"| `{column}` | {counts['negative']} | {counts['above_100']} | "
            f"{counts['outside_iqr_1_5']} |"
        )
    date_range = f"{dates[0]} – {dates[-1]}" if dates else "non disponible"
    download_manifest_path = metadata_dir / "fdic_downloads.json"
    download_manifest = (
        json.loads(download_manifest_path.read_text(encoding="utf-8"))
        if download_manifest_path.exists()
        else {}
    )
    api_q4_rows = (
        download_manifest.get("periods", {}).get("2025Q4", {}).get("row_count")
    )
    overlap_keys = preparation.get("duplicate_keys_found") if preparation else None
    conflict_groups = (
        preparation.get("conflicting_duplicate_groups") if preparation else None
    )
    q4_difference = (
        api_q4_rows - overlap_keys
        if api_q4_rows is not None and overlap_keys is not None
        else None
    )
    profile = {
        "snapshot": snapshot_info,
        "prepared": preparation,
        "historical": {
            "observations": int(len(panel_frame)),
            "banks": int(panel_frame["CERT"].nunique()) if "CERT" in panel_frame else 0,
            "quarters": len(quarters),
            "first_date": dates[0] if dates else None,
            "last_date": dates[-1] if dates else None,
            "available_quarters": quarters,
            "missing_quarters_2015_2025": expected_missing,
            "target_candidates": target_candidates,
        },
        "local_banking_csv": local_banking,
        "generated_at_utc": pd.Timestamp.now(tz="UTC").isoformat(),
    }
    metadata_dir.mkdir(parents=True, exist_ok=True)
    _atomic_json(metadata_dir / "fdic_quality_summary.json", profile)

    understanding = [
        "# FDIC — Data Understanding (CRISP-DM)",
        "",
        "## Provenance et périmètre",
        "",
        f"- Instantané source : `{Path(snapshot_info['file']).name}`, {snapshot_info['rows']:,} lignes × {snapshot_info['columns']} colonnes.",
        f"- Encodage détecté : `{snapshot_info['encoding']}`; séparateur : `{snapshot_info['delimiter']!r}`.",
        f"- Banques (`CERT`) : {snapshot_info['banks']:,}; dates `REPDTE` : {', '.join(snapshot_info['report_dates']) or 'aucune'}.",
        f"- Panel préparé : {len(panel_frame):,} observations, {panel_frame['CERT'].nunique():,} banques, {len(quarters)} trimestres; dates {date_range}.",
        f"- Doublons `CERT + REPDTE` dans l'instantané : {snapshot_info['duplicate_cert_report_date']}.",
        (
            f"- Comparaison 2025 T4 : {snapshot_info['rows']:,} lignes dans le CSV fourni contre "
            f"{api_q4_rows:,} dans l'API; {overlap_keys:,} clés se chevauchent, "
            f"{q4_difference:,} enregistrements API supplémentaires et "
            f"{conflict_groups:,} groupes avec valeurs non nulles divergentes."
            if api_q4_rows is not None and overlap_keys is not None
            else "- Comparaison détaillée avec l'API non disponible dans le manifeste."
        ),
        "- En cas de chevauchement, les champs demandés à l'API font autorité; seuls les champs non demandés à l'API sont complétés depuis le CSV fourni. Chaque ligne contributrice est traçable et l'audit est conservé.",
        "- Les montants financiers sont conservés dans l'unité de l'extraction FDIC (milliers USD); les ratios FDIC sont laissés dans l'unité publiée (%), sans conversion heuristique.",
        "",
        "## Disponibilité des champs pertinents dans l'instantané",
        "",
        "| Colonne | Disponibles | Manquants (%) |",
        "|---|---:|---:|",
        *availability_indicator_rows,
        "",
        "## Cibles possibles (candidats, pas encore définis comme cibles d'entraînement)",
        "",
        "| Colonne | Disponible | Manquants | Paires banque-trimestres consécutifs | Définition officielle / interprétation |",
        "|---|---:|---:|---:|---|",
        *target_availability,
        "",
        "Les paires sont un simple décompte de disponibilité à deux trimestres consécutifs; aucune variable décalée ni modèle n'est produit.",
        "",
        "## Sources et données bancaires tunisiennes locales",
        "",
        "`data/banking/` contient des observations tunisiennes 2025, avec fréquence, identifiants et définitions différents. Les CSV mesurés sont :",
        "",
        "| CSV | Lignes | Banques | Dates | Crédits bruts disponibles | Provisions de crédit disponibles |",
        "|---|---:|---:|---|---:|---:|",
        *local_banking_rows,
        "",
        "Les PDF source et classeurs restent inchangés. Ces fichiers n'ont ni séries trimestrielles comparables, ni clés FDIC, ni les mêmes définitions réglementaires; ils sont conservés séparément et ne sont pas fusionnés avec le panel FDIC.",
        "",
        "## Références officielles FDIC",
        "",
        f"- API Financials : [{API_DOCS}]({API_DOCS})",
        f"- Définitions des champs RISVIEW : [{FIELD_DOCS}]({FIELD_DOCS})",
        "- Téléchargements FDIC : https://www.fdic.gov/bank-data-guide/data-downloads",
        "",
    ]
    (reports_dir / "fdic_data_understanding.md").write_text("\n".join(understanding), encoding="utf-8")

    quality = [
        "# FDIC — Data Quality",
        "",
        "## Couverture historique vérifiée",
        "",
        f"- Observations panel : {len(panel_frame):,}; banques : {panel_frame['CERT'].nunique():,}; trimestres présents : {len(quarters)}.",
        f"- Première / dernière date : {date_range}.",
        f"- Trimestres absents parmi les 44 théoriques (2015 T1–2025 T4): {len(expected_missing)} — {', '.join(expected_missing) if expected_missing else 'aucun'}.",
        f"- Clés dupliquées traitées par préparation : {preparation['duplicate_keys_found'] if preparation else 'préparation non exécutée'}; voir `fdic_duplicate_resolution.csv`.",
        (
            f"- Groupes en conflit de valeurs non nulles : {conflict_groups}; les valeurs API priment sur les champs demandés, les compléments d'autres champs et la résolution détaillée sont consignés dans `fdic_duplicate_resolution.csv`."
            if conflict_groups is not None
            else "- Les conflits de valeurs de sources chevauchantes ne sont pas encore audités."
        ),
        "",
        "## Manquants des indicateurs de l'instantané",
        "",
        "| Colonne | Manquants (%) |",
        "|---|---:|",
        *missing_indicator_rows,
        "",
        "## Anomalies de ratios (instantané; signalement uniquement, aucune suppression)",
        "",
        "| Ratio | Valeurs < 0 | Valeurs > 100 | Valeurs hors bornes IQR 1,5 |",
        "|---|---:|---:|---:|",
        *anomaly_lines,
        "",
        f"- Colonnes entièrement vides ({len(snapshot_info['all_missing_columns'])}) : {', '.join(f'`{name}`' for name in snapshot_info['all_missing_columns']) or 'aucune'}.",
        "- Les valeurs négatives de `NTLNLSR` représentent potentiellement des recouvrements nets; elles ne sont pas supprimées. Les ratios extrêmes et les valeurs au-delà de 100 sont à examiner selon la définition et le dénominateur, pas automatiquement invalides.",
        "- Les statistiques IQR signalent des observations à investiguer; aucune ligne n'a été élaguée ou winsorisée.",
        "- L'instantané transmis n'indique pas son URL ni les paramètres de téléchargement d'origine; le manifeste consigne son chemin source local et son empreinte, sans inventer une URL.",
        "- Les sources tunisiennes locales sont uniquement des observations 2025; les valeurs absentes des états ne sont pas converties en zéros.",
        "",
        "## Recommandations avant le futur Machine Learning",
        "",
        "1. Valider les 44 trimestres et les éventuelles périodes absentes à partir du manifeste d'API, sans assimiler absence de réponse à zéro.",
        "2. Examiner les fusions, fermetures et changements de certificat avant d'interpréter `CERT` comme une entité économique longitudinale.",
        "3. Fixer la cible et l'horizon après validation des définitions et du panel; comparer la stabilité des ratios et les données manquantes par période.",
        "4. Documenter les valeurs extrêmes et les changements de définition; conserver les observations brutes et les fichiers d'audit.",
        "5. Ne pas mélanger FDIC, EBA et Tunisie sans dictionnaires, périmètres, fréquences et unités harmonisés.",
        "",
    ]
    (reports_dir / "fdic_data_quality.md").write_text("\n".join(quality), encoding="utf-8")
    progress = [
        "# CRISP-DM — Progression",
        "",
        "- **Business Understanding :** module de stress testing bancaire défini; indicateur et horizon de prédiction non sélectionnés.",
        "- **Data Understanding :** réalisé pour l'instantané FDIC transmis et le panel API effectivement collecté; voir `fdic_data_understanding.md`.",
        "- **Data Preparation :** pipeline exécuté avec dates normalisées, contrôles de types, clés `CERT + REPDTE`, tri et audit de résolution des doublons.",
        "- **Modeling :** non commencé. Aucun modèle ML/DL n'a été entraîné; aucune variable cible décalée n'a été créée.",
        "- **Evaluation / Deployment :** non commencé.",
        "",
        f"État mesuré : {len(panel_frame):,} observations, {panel_frame['CERT'].nunique():,} banques, {len(quarters)}/44 trimestres théoriques, dates {date_range}.",
        f"Trimestres manquants : {', '.join(expected_missing) if expected_missing else 'aucun selon les fichiers actuellement préparés'}.",
        "",
        "## Candidats à discuter après validation du panel",
        "",
        *[
            f"- `{target['column']}` ({target['unit']}), {target['history_rows']:,} observations non manquantes et {target['consecutive_quarter_pairs']:,} disponibilités banque-trimestre consécutives : {target['definition']}"
            for target in target_candidates
        ],
        "",
        "Ces nombres décrivent la disponibilité, pas la validité prédictive. Les ratios ne sont pas fusionnés entre juridictions et ne sont pas déclarés cibles avant validation métier.",
        "",
    ]
    (reports_dir / "crispdm_progress.md").write_text("\n".join(progress), encoding="utf-8")
    return profile


def record_supplied_source(
    source_path: Path,
    copied_path: Path,
    metadata_dir: Path,
    inspection: dict[str, Any],
) -> dict[str, Any]:
    manifest_path = metadata_dir / "fdic_sources.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {
        "sources": {}
    }
    record = {
        "origin_path": str(source_path),
        "target_path": str(copied_path),
        "origin_url": None,
        "provenance_note": "Fichier fourni localement; rapport compagnon indique BankFind Suite mais URL et paramètres originaux non disponibles.",
        "copied_without_modification": True,
        "sha256": sha256_file(copied_path),
        "bytes": copied_path.stat().st_size,
        "encoding": inspection["encoding"],
        "delimiter": inspection["delimiter"],
        "rows": inspection["rows"],
        "columns": inspection["columns"],
        "column_names": inspection["column_names"],
        "recorded_at_utc": pd.Timestamp.now(tz="UTC").isoformat(),
    }
    manifest["sources"][copied_path.name] = record
    _atomic_json(manifest_path, manifest)
    return record


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Collecte et préparation des données FDIC Financials.")
    commands = parser.add_subparsers(dest="command", required=True)
    collect = commands.add_parser("collect", help="Télécharger un intervalle de trimestres FDIC.")
    collect.add_argument("--start", default="2015Q1")
    collect.add_argument("--end", default="2025Q4")
    collect.add_argument("--raw-dir", type=Path, required=True)
    collect.add_argument("--metadata-dir", type=Path, required=True)
    collect.add_argument("--page-size", type=int, default=10_000)
    collect.add_argument("--request-delay", type=float, default=0.1)
    inspect = commands.add_parser("inspect", help="Analyser un CSV FDIC et écrire le dictionnaire.")
    inspect.add_argument("csv_file", type=Path)
    inspect.add_argument("--metadata-dir", type=Path, required=True)
    inspect.add_argument("--reports-dir", type=Path, required=True)
    inspect.add_argument("--origin", type=Path)
    definitions = commands.add_parser(
        "definitions", help="Télécharger le dictionnaire officiel des champs FDIC."
    )
    definitions.add_argument("--metadata-dir", type=Path, required=True)
    prepare = commands.add_parser("prepare", help="Préparer le panel FDIC et générer les rapports.")
    prepare.add_argument("--raw-dir", type=Path, required=True)
    prepare.add_argument("--processed-dir", type=Path, required=True)
    prepare.add_argument("--metadata-dir", type=Path, required=True)
    prepare.add_argument("--reports-dir", type=Path, required=True)
    report = commands.add_parser(
        "report", help="Régénérer les rapports depuis le panel déjà préparé."
    )
    report.add_argument("--raw-dir", type=Path, required=True)
    report.add_argument("--processed-file", type=Path, required=True)
    report.add_argument("--metadata-dir", type=Path, required=True)
    report.add_argument("--reports-dir", type=Path, required=True)

    args = parser.parse_args(argv)
    try:
        if args.command == "collect":
            result = collect_range(
                args.start,
                args.end,
                args.raw_dir,
                args.metadata_dir,
                page_size=args.page_size,
                request_delay=args.request_delay,
            )
            print(json.dumps(result, ensure_ascii=False, indent=2))
            return 1 if result["failures"] else 0
        if args.command == "definitions":
            output = fetch_official_field_definitions(args.metadata_dir)
            print(str(output))
            return 0
        if args.command == "report":
            snapshot_files = sorted(args.raw_dir.glob("Financial_*.csv"))
            if not snapshot_files:
                raise FileNotFoundError("CSV instantané Financial_*.csv absent.")
            summary_path = args.metadata_dir / "fdic_quality_summary.json"
            previous = (
                json.loads(summary_path.read_text(encoding="utf-8"))
                if summary_path.exists()
                else {}
            )
            preparation = previous.get("prepared")
            snapshot_info = inspect_csv(snapshot_files[0])
            write_dictionary(
                snapshot_files[0],
                args.metadata_dir / "fdic_variable_dictionary.csv",
            )
            profile = write_reports(
                snapshot_info,
                args.processed_file,
                preparation,
                args.reports_dir,
                args.metadata_dir,
            )
            print(json.dumps(profile["historical"], ensure_ascii=False, indent=2))
            return 0
        if args.command == "inspect":
            info = inspect_csv(args.csv_file)
            dictionary = args.metadata_dir / "fdic_variable_dictionary.csv"
            write_dictionary(args.csv_file, dictionary)
            if args.origin:
                record_supplied_source(args.origin, args.csv_file, args.metadata_dir, info)
            args.reports_dir.mkdir(parents=True, exist_ok=True)
            (args.reports_dir / "fdic_snapshot_inspection.json").write_text(
                json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            print(json.dumps({**info, "dictionary": str(dictionary)}, ensure_ascii=False, indent=2))
            return 0
        result = prepare_panel(args.raw_dir, args.processed_dir, args.reports_dir)
        snapshot_files = sorted(args.raw_dir.glob("Financial_*.csv"))
        if not snapshot_files:
            raise FileNotFoundError("CSV instantané Financial_*.csv absent; rapports sans instantané impossibles.")
        snapshot_info = inspect_csv(snapshot_files[0])
        write_dictionary(
            snapshot_files[0], args.metadata_dir / "fdic_variable_dictionary.csv"
        )
        profile = write_reports(
            snapshot_info,
            Path(result["file"]),
            result,
            args.reports_dir,
            args.metadata_dir,
        )
        print(json.dumps({"preparation": result, "quality": profile["historical"]}, ensure_ascii=False, indent=2))
        return 0
    except (OSError, ValueError, RuntimeError, UnicodeError) as error:
        parser.error(str(error))
    return 2


if __name__ == "__main__":
    sys.exit(main())
