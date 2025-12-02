# list_assessores.py — cole isso e salve, depois execute: python list_assessores.py
import sqlite3
conn = sqlite3.connect("vendas.db")
cur = conn.cursor()

print("=== 10 primeiras linhas da tabela vendas (colunas e 10 linhas) ===")
cur.execute("PRAGMA table_info(vendas);")
cols = [r[1] for r in cur.fetchall()]
print("Colunas:", cols)
print()

cur.execute("SELECT * FROM vendas LIMIT 10;")
rows = cur.fetchall()
for i, r in enumerate(rows, 1):
    print(f"ROW{i}:", r)

print()
print("=== Distintos (até 200) valores da coluna assessor (repr para ver espaços/maiusc) ===")
try:
    cur.execute("SELECT assessor, COUNT(*) FROM vendas GROUP BY assessor ORDER BY COUNT(*) DESC LIMIT 200;")
    for assessor, cnt in cur.fetchall():
        print(f"{cnt:5d} | {repr(assessor)}")
except Exception as e:
    print("Erro ao consultar assessor:", e)

conn.close()
