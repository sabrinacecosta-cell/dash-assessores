import pandas as pd
from sqlalchemy import create_engine, text

CSV_PATH = "vendas.csv"   # caminho do CSV na mesma pasta
DB_PATH = "vendas.db"
TABLE_NAME = "vendas"

print("Lendo CSV...")
df = pd.read_csv(CSV_PATH, dtype=str, encoding='utf-8', sep=';')

# Normaliza nomes das colunas
df.columns = [c.strip().lower().replace(' ', '_') for c in df.columns]

# Tenta converter valores monetários para número
for col in df.columns:
    if 'valor' in col:
        df[col] = (
            df[col]
            .astype(str)
            .str.replace(r'[R$\s.]', '', regex=True)
            .str.replace(',', '.', regex=False)
        )
        try:
            df[col] = pd.to_numeric(df[col], errors='coerce')
        except:
            pass

print("Criando banco SQLite...")
engine = create_engine(f"sqlite:///{DB_PATH}", echo=False, future=True)

with engine.begin() as conn:
    df.to_sql(TABLE_NAME, conn, if_exists="replace", index=False)

    if 'assessor' in df.columns:
        conn.execute(text("CREATE INDEX IF NOT EXISTS idx_assessor ON vendas(assessor);"))

print("✔ Importação concluída!")
print(f"Banco criado em: {DB_PATH}")
