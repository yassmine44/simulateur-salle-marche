from pathlib import Path
import pandas as pd
from openpyxl import load_workbook
from openpyxl.styles import Font, PatternFill, Alignment

racine = Path(r"C:\Users\utente\simulateur-salle-marche")

source = racine / "data/ai-stress-testing/raw/fdic"
destination = racine / "data/ai-stress-testing/excel"

destination.mkdir(parents=True, exist_ok=True)

fichiers = sorted(source.glob("*.csv"))

print(f"Fichiers CSV détectés : {len(fichiers)}")

for fichier in fichiers:
    print(f"Conversion : {fichier.name}")

    df = pd.read_csv(
        fichier,
        dtype={"CERT": "string", "REPDTE": "string"},
        low_memory=False
    )

    sortie = destination / f"{fichier.stem}.xlsx"

    with pd.ExcelWriter(sortie, engine="openpyxl") as writer:
        df.to_excel(
            writer,
            sheet_name="Donnees FDIC",
            index=False
        )

        ws = writer.sheets["Donnees FDIC"]

        ws.freeze_panes = "C2"
        ws.auto_filter.ref = ws.dimensions

        for cellule in ws[1]:
            cellule.fill = PatternFill(
                "solid", fgColor="17365D"
            )
            cellule.font = Font(
                color="FFFFFF", bold=True
            )
            cellule.alignment = Alignment(
                horizontal="center"
            )

        for colonne in ws.columns:
            lettre = colonne[0].column_letter
            ws.column_dimensions[lettre].width = 18

    print(f"  OK : {len(df)} lignes")

print("\nConversion terminée.")
print("Dossier :", destination)