import pandas as pd
from sqlalchemy import create_engine, text
from pathlib import Path

EXCEL_PATH = "/Users/sabrinacosta/Downloads/Importantes/Acompanhamento - Dashboard.xlsx"
DB_PATH = "/Users/sabrinacosta/dash-assessores/backend/vendas.db"

ABAS = {
    "Base de dados 2024": "vendas_2024",
    "Base de dados 2025": "vendas_2025"
}

engine = create_engine(f"sqlite:///{DB_PATH}", echo=False, future=True)
for aba, tabela in ABAS.items():
    print(f"Lendo aba: {aba}")

    df = pd.read_excel(EXCEL_PATH, sheet_name=aba, dtype=str)

    df.columns = (
        df.columns
        .str.strip()
        .str.lower()
        .str.replace(" ", "_")
    )

    for col in df.columns:
        if "valor" in col:
            df[col] = (
                df[col]
                .astype(str)
                .str.replace(r"[R$\s.]", "", regex=True)
                .str.replace(",", ".", regex=False)
            )
            df[col] = pd.to_numeric(df[col], errors="coerce")

    with engine.begin() as conn:
        df.to_sql(tabela, conn, if_exists="replace", index=False)

        if "assessor" in df.columns:
            conn.execute(
                text(f"CREATE INDEX IF NOT EXISTS idx_{tabela}_assessor ON {tabela}(assessor)")
            )

    print(f"✔ {tabela} importada com sucesso")

print("🎉 Todas as abas importadas!")
print(f"Banco criado em: {DB_PATH}")
