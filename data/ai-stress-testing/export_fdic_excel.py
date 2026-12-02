#!/usr/bin/env python
"""Create a beginner-friendly Excel workbook from the prepared FDIC panel."""

import csv
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.chart import LineChart, Reference
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet._write_only import WriteOnlyCell


ROOT = Path(__file__).resolve().parent
CSV_PATH = ROOT / "processed" / "fdic_financials_historical.csv"
DICTIONARY_PATH = ROOT / "metadata" / "fdic_variable_dictionary.csv"
OUTPUT_PATH = ROOT / "processed" / "FDIC_Donnees_Lisibles.xlsx"

DATA_COLUMNS = [
    "CERT",
    "REPDTE",
    "ASSET",
    "EQ",
    "NETINC",
    "ROA",
    "ROE",
    "NCLNLSR",
    "NTLNLSR",
]
FINANCIAL_COLUMNS = DATA_COLUMNS[2:]
BLUE = "17365D"
TEAL = "007F86"
PALE_BLUE = "DCE6F1"
WHITE = "FFFFFF"
GRAY = "5B6573"
HEADER_FILL = PatternFill("solid", fgColor=BLUE)
TITLE_FILL = PatternFill("solid", fgColor=TEAL)
SUBTITLE_FILL = PatternFill("solid", fgColor=PALE_BLUE)
def title_row(ws, title, subtitle, width):
    title_cell = WriteOnlyCell(ws, value=title)
    title_cell.font = Font(name="Aptos Display", size=18, bold=True, color=WHITE)
    title_cell.fill = TITLE_FILL
    title_cell.alignment = Alignment(vertical="center")
    ws.append([title_cell])
    ws.row_dimensions[1].height = 30
    subtitle_cell = WriteOnlyCell(ws, value=subtitle)
    subtitle_cell.font = Font(name="Aptos", size=10, italic=True, color=GRAY)
    subtitle_cell.fill = SUBTITLE_FILL
    subtitle_cell.alignment = Alignment(wrap_text=True, vertical="center")
    ws.append([subtitle_cell])
    ws.row_dimensions[2].height = 32
    ws.column_dimensions["A"].width = width


def add_header(ws, headers):
    cells = []
    for value in headers:
        cell = WriteOnlyCell(ws, value=value)
        cell.font = Font(name="Aptos", bold=True, color=WHITE)
        cell.fill = HEADER_FILL
        cell.alignment = Alignment(wrap_text=True, vertical="center")
        cells.append(cell)
    ws.append(cells)


def set_table_sheet(ws, widths, header_row, last_row):
    ws.sheet_view.showGridLines = False
    ws.freeze_panes = f"A{header_row + 1}"
    ws.auto_filter.ref = f"A{header_row}:{get_column_letter(len(widths))}{last_row}"
    for col, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(col)].width = width
    ws.row_dimensions[header_row].height = 32


def parse_date(value):
    return date.fromisoformat(value)


def parse_number(value):
    return float(value) if value != "" else None


def excel_cell(ws, value, *, number_format=None, alignment=None):
    cell = WriteOnlyCell(ws, value=value)
    if number_format:
        cell.number_format = number_format
    if alignment:
        cell.alignment = alignment
    return cell


def append_title_block(ws, title, subtitle):
    title_cell = WriteOnlyCell(ws, value=title)
    title_cell.font = Font(name="Aptos Display", size=18, bold=True, color=WHITE)
    title_cell.fill = TITLE_FILL
    title_cell.alignment = Alignment(vertical="center")
    ws.append([title_cell])
    ws.row_dimensions[1].height = 30
    subtitle_cell = WriteOnlyCell(ws, value=subtitle)
    subtitle_cell.font = Font(size=10, italic=True, color=GRAY)
    subtitle_cell.fill = SUBTITLE_FILL
    subtitle_cell.alignment = Alignment(wrap_text=True, vertical="center")
    ws.append([subtitle_cell])
    ws.row_dimensions[2].height = 32


def add_chart(ws, title, y_title, min_col, max_row, anchor, number_format=None):
    chart = LineChart()
    chart.title = title
    chart.style = 13
    chart.y_axis.title = y_title
    chart.x_axis.title = "Trimestre"
    chart.height = 9
    chart.width = 19
    chart.legend = None
    chart.add_data(
        Reference(ws, min_col=min_col, max_col=min_col, min_row=4, max_row=max_row),
        titles_from_data=True,
    )
    chart.set_categories(Reference(ws, min_col=1, min_row=5, max_row=max_row))
    if number_format:
        chart.y_axis.numFmt = number_format
    ws.add_chart(chart, anchor)


def main():
    if not CSV_PATH.is_file() or not DICTIONARY_PATH.is_file():
        raise FileNotFoundError("Le CSV FDIC ou son dictionnaire est introuvable.")

    with DICTIONARY_PATH.open(encoding="utf-8-sig", newline="") as stream:
        dictionary = {
            row["Nom colonne"]: row
            for row in csv.DictReader(stream)
            if row.get("Nom colonne")
        }

    missing_dictionary = [column for column in DATA_COLUMNS if column not in dictionary]
    if missing_dictionary:
        raise ValueError(f"Variables absentes du dictionnaire FDIC : {missing_dictionary}")

    quarter_dates = [
        date(year, month, day)
        for year in range(2015, 2026)
        for month, day in ((3, 31), (6, 30), (9, 30), (12, 31))
    ]
    quarter_labels = {
        quarter: f"{quarter.year} T{(quarter.month - 1) // 3 + 1}"
        for quarter in quarter_dates
    }

    workbook = Workbook(write_only=True)
    guide = workbook.create_sheet("Guide")
    dictionary_ws = workbook.create_sheet("Dictionnaire")
    data_ws = workbook.create_sheet("Donnees FDIC")
    evolution_ws = workbook.create_sheet("Evolution 44T")
    example_ws = workbook.create_sheet("Exemple banque")
    quality_ws = workbook.create_sheet("Qualite")

    for ws in workbook.worksheets:
        ws.sheet_view.showGridLines = False

    # Guide
    title_row(
        guide,
        "Comprendre les données bancaires FDIC",
        "Un guide de lecture pour explorer un panel de banques américaines, trimestre par trimestre.",
        106,
    )
    guide.append([])
    add_header(guide, ["Notion", "Explication simple"])
    guide_rows = [
        ("Une ligne", "Une observation : les informations d'une banque à une date de déclaration donnée."),
        ("Une colonne", "Une variable mesurée ou un identifiant. Le dictionnaire précise sa signification."),
        ("Une banque", "CERT est l'identifiant FDIC de l'établissement. Il est conservé comme texte pour ne pas le modifier."),
        ("Un trimestre", "REPDTE est la date de clôture du trimestre (par exemple 2025-03-31 pour 2025 T1)."),
        ("Données de panel", "Le suivi de plusieurs banques à plusieurs dates. Le panel n'est pas équilibré : toutes les banques ne sont pas présentes à chaque trimestre."),
        ("Valeur manquante", "Une cellule vide signifie que la valeur n'est pas fournie. Elle n'est jamais remplacée par zéro."),
        ("Montants", "Le dictionnaire FDIC indique des milliers de dollars US pour ASSET, EQ et NETINC."),
        ("Ratios", "ROA, ROE, NCLNLSR et NTLNLSR sont conservés à l'échelle numérique fournie par la FDIC; ne pas les multiplier ou les convertir sans vérifier la définition."),
        ("Précision", "Dans Donnees FDIC, les nombres sont conservés comme texte identique au CSV pour éviter l'arrondi automatique d'Excel. Les indicateurs de l'exemple sont numériques pour le graphique."),
        ("Périmètre", "44 trimestres, de 2015 T1 à 2025 T4. Les données proviennent du fichier préparé FDIC indiqué dans le script d'export."),
    ]
    for row in guide_rows:
        first = WriteOnlyCell(guide, value=row[0])
        first.font = Font(bold=True, color=BLUE)
        first.alignment = Alignment(wrap_text=True, vertical="top")
        second = WriteOnlyCell(guide, value=row[1])
        second.alignment = Alignment(wrap_text=True, vertical="top")
        guide.append([first, second])
    guide.column_dimensions["A"].width = 28
    guide.column_dimensions["B"].width = 106
    for row_idx in range(5, 5 + len(guide_rows)):
        guide.row_dimensions[row_idx].height = 34
    guide.freeze_panes = "A5"
    guide.auto_filter.ref = f"A4:B{4 + len(guide_rows)}"

    # Dictionnaire
    append_title_block(
        dictionary_ws,
        "Dictionnaire des principales variables",
        "Interprétations en français simplifiées; les définitions FDIC et les unités proviennent du dictionnaire fourni.",
    )
    dictionary_ws.append([])
    dictionary_headers = [
        "Nom technique",
        "Signification en français",
        "Définition FDIC (source)",
        "Unité indiquée dans le dictionnaire",
    ]
    add_header(dictionary_ws, dictionary_headers)
    dictionary_french = {
        "CERT": "Identifiant FDIC de l'établissement",
        "REPDTE": "Date de déclaration financière",
        "ASSET": "Total des actifs de la banque",
        "EQ": "Capitaux propres totaux",
        "NETINC": "Résultat net",
        "ROA": "Rentabilité annualisée des actifs moyens",
        "ROE": "Rentabilité annualisée des capitaux propres moyens",
        "NCLNLSR": "Prêts bruts non courants rapportés aux prêts bruts",
        "NTLNLSR": "Pertes nettes sur prêts rapportées aux prêts et locations",
    }
    for variable in DATA_COLUMNS:
        item = dictionary[variable]
        row_values = [
            variable,
            dictionary_french[variable],
            item["Description"],
            item["Unité"] or "Non précisée dans le dictionnaire",
        ]
        cells = []
        for col_idx, value in enumerate(row_values):
            cell = WriteOnlyCell(dictionary_ws, value=value)
            cell.alignment = Alignment(wrap_text=True, vertical="top")
            if col_idx == 0:
                cell.font = Font(bold=True, color=BLUE)
            cells.append(cell)
        dictionary_ws.append(cells)
    for row_idx in range(5, 5 + len(DATA_COLUMNS)):
        dictionary_ws.row_dimensions[row_idx].height = 50
    set_table_sheet(dictionary_ws, [16, 48, 82, 42], 4, 4 + len(DATA_COLUMNS))

    # Evolution: first pass writes the exact source fields and builds panel metrics.
    add_header(data_ws, DATA_COLUMNS)
    data_ws.freeze_panes = "A2"
    data_ws.auto_filter.ref = f"A1:I1048576"
    for col, width in enumerate([14, 16, 19, 19, 19, 17, 17, 19, 19], start=1):
        data_ws.column_dimensions[get_column_letter(col)].width = width
    quarter_banks = defaultdict(set)
    bank_rows = Counter()
    bank_nonmissing_nclnlsr = Counter()
    missing_counts = Counter()
    bank_dates = set()
    bank_count = set()
    observation_count = 0
    duplicate_count = 0
    expected_columns = set(DATA_COLUMNS)
    with CSV_PATH.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not expected_columns.issubset(reader.fieldnames or []):
            raise ValueError("Le CSV ne contient pas toutes les variables FDIC demandées.")
        for source_row in reader:
            observation_count += 1
            cert = source_row["CERT"]
            report_date = source_row["REPDTE"]
            if not cert or not report_date:
                raise ValueError(f"Identifiant ou date manquant à la ligne {observation_count + 1}.")
            parsed_report_date = parse_date(report_date)
            bank_count.add(cert)
            pair = (cert, report_date)
            if pair in bank_dates:
                duplicate_count += 1
            else:
                bank_dates.add(pair)
            quarter_banks[parsed_report_date].add(cert)
            bank_rows[cert] += 1
            if source_row["NCLNLSR"] != "":
                bank_nonmissing_nclnlsr[cert] += 1
            for column in DATA_COLUMNS:
                if source_row[column] == "":
                    missing_counts[column] += 1
            values = []
            for column in DATA_COLUMNS:
                raw = source_row[column]
                if raw == "":
                    values.append(None)
                elif column == "REPDTE":
                    values.append(excel_cell(data_ws, parsed_report_date, number_format="yyyy-mm-dd"))
                else:
                    # Keep the original numeric lexeme as text to avoid Excel's 15-digit rounding.
                    values.append(
                        excel_cell(
                            data_ws,
                            raw,
                            number_format="@",
                            alignment=Alignment(horizontal="right"),
                        )
                    )
            data_ws.append(values)

    if observation_count == 0:
        raise ValueError("Le CSV FDIC ne contient aucune observation.")

    # Rebuild the data sheet filter to the actual data range.
    data_ws.auto_filter.ref = f"A1:I{observation_count + 1}"

    # Quarterly counts: include quarters with no observations.
    append_title_block(
        evolution_ws,
        "Banques présentes par trimestre",
        "Nombre d'identifiants CERT distincts dans chaque trimestre; une banque peut apparaître dans plusieurs trimestres.",
    )
    evolution_ws.append([])
    add_header(evolution_ws, ["Trimestre", "Banques distinctes"])
    for quarter in quarter_dates:
        label = quarter_labels[quarter]
        count_cell = WriteOnlyCell(evolution_ws, value=len(quarter_banks.get(quarter, set())))
        count_cell.number_format = "#,##0"
        evolution_ws.append([label, count_cell])
    set_table_sheet(evolution_ws, [24, 24], 4, 4 + len(quarter_dates))
    evolution_ws.freeze_panes = "A5"
    evolution_ws.column_dimensions["A"].width = 24
    evolution_ws.column_dimensions["B"].width = 24
    add_chart(
        evolution_ws,
        "Banques déclarantes par trimestre",
        "Nombre de banques",
        min_col=2,
        max_row=4 + len(quarter_dates),
        anchor="D4",
        number_format="#,##0",
    )

    # Pick a bank with the most complete NCLNLSR history (then most rows, then CERT).
    eligible_banks = [
        cert
        for cert in bank_rows
        if bank_rows[cert] == len(quarter_dates)
        and bank_nonmissing_nclnlsr[cert] == len(quarter_dates)
    ]
    if not eligible_banks:
        eligible_banks = [
            cert
            for cert in bank_rows
            if bank_nonmissing_nclnlsr[cert] == bank_rows[cert]
        ]
    if not eligible_banks:
        raise ValueError("Aucune banque ne possède d'historique NCLNLSR exploitable.")
    example_cert = min(
        eligible_banks,
        key=lambda cert: (-bank_rows[cert], int(cert) if cert.isdigit() else cert),
    )

    example_rows = []
    example_name = ""
    with CSV_PATH.open(encoding="utf-8-sig", newline="") as stream:
        for source_row in csv.DictReader(stream):
            if source_row["CERT"] != example_cert:
                continue
            example_name = source_row.get("NAME", "")
            example_rows.append(source_row)
    example_rows.sort(key=lambda row: row["REPDTE"])
    append_title_block(
        example_ws,
        "Exemple de suivi d'une banque",
        f"Banque : {example_name or 'nom non fourni'} (CERT {example_cert}); "
        "historique NCLNLSR le plus complet parmi les banques retenues.",
    )
    example_ws.append([])
    add_header(example_ws, DATA_COLUMNS)
    for source_row in example_rows:
        values = [source_row["CERT"], parse_date(source_row["REPDTE"])]
        values.extend(parse_number(source_row[column]) for column in FINANCIAL_COLUMNS)
        cells = []
        for col_idx, value in enumerate(values, start=1):
            fmt = "yyyy-mm-dd" if col_idx == 2 else (
                "#,##0.0000" if 3 <= col_idx <= 5 else "0.00000000"
            )
            cells.append(excel_cell(example_ws, value, number_format=fmt))
        example_ws.append(cells)
    set_table_sheet(example_ws, [14, 16, 19, 19, 19, 16, 16, 19, 19], 4, 4 + len(example_rows))
    example_ws.freeze_panes = "A5"
    add_chart(
        example_ws,
        f"Évolution NCLNLSR — CERT {example_cert}",
        "NCLNLSR (valeur FDIC)",
        min_col=8,
        max_row=4 + len(example_rows),
        anchor="K4",
        number_format="0.000000",
    )

    # Quality summary and missingness rates.
    append_title_block(
        quality_ws,
        "Qualité et couverture du panel",
        "Les taux de valeurs manquantes sont calculés sur l'ensemble des observations.",
    )
    quality_ws.append([])
    add_header(quality_ws, ["Indicateur", "Résultat", "Unité / interprétation"])
    quality_metrics = [
        ("Observations", observation_count, "lignes du CSV"),
        ("Banques distinctes", len(bank_count), "identifiants CERT"),
        ("Trimestres distincts", len(quarter_banks), "dates de déclaration"),
        ("Doublons CERT-REPDTE", duplicate_count, "lignes répétées au-delà de la première occurrence"),
    ]
    for label, value, explanation in quality_metrics:
        value_cell = WriteOnlyCell(quality_ws, value=value)
        value_cell.number_format = "#,##0"
        quality_ws.append([label, value_cell, explanation])
    quality_ws.append([])
    missing_header_row = 5 + len(quality_metrics) + 1
    add_header(quality_ws, ["Variable", "Valeurs manquantes", "Taux manquant"])
    for column in DATA_COLUMNS:
        missing = missing_counts[column]
        count_cell = WriteOnlyCell(quality_ws, value=missing)
        count_cell.number_format = "#,##0"
        percentage_cell = WriteOnlyCell(
            quality_ws,
            value=missing / observation_count if observation_count else 0,
        )
        percentage_cell.number_format = "0.00%"
        quality_ws.append([column, count_cell, percentage_cell])
    quality_ws.freeze_panes = "A5"
    quality_ws.auto_filter.ref = f"A4:C{4 + len(quality_metrics)}"
    quality_ws.column_dimensions["A"].width = 34
    quality_ws.column_dimensions["B"].width = 24
    quality_ws.column_dimensions["C"].width = 60
    quality_ws.auto_filter.ref = f"A{missing_header_row}:C{missing_header_row + len(DATA_COLUMNS)}"

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    workbook.save(OUTPUT_PATH)
    print(f"Fichier : {OUTPUT_PATH}")
    print("Feuilles : Guide, Dictionnaire, Donnees FDIC, Evolution 44T, Exemple banque, Qualite")
    print(f"Lignes exportées dans Donnees FDIC : {observation_count}")
    print(f"Banque exemple : {example_name} (CERT {example_cert}), {len(example_rows)} trimestres")
    print(f"Doublons CERT-REPDTE : {duplicate_count}")


if __name__ == "__main__":
    main()
