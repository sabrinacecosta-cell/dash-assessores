// backend/server.js
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");
const path = require("path");

const app = express();
app.use(express.json());
app.use(cors());

const SECRET = "mude-essa-chave-para-uma-senha-super-secreta"; // troque em produção
const DB_PATH = path.join(__dirname, "/vendas.db");

console.log("DB_PATH real:", DB_PATH);

const db = new sqlite3.Database(
  DB_PATH,
  sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,
  (err) => {
    if (err) {
      console.error("Erro abrindo DB:", err.message);
      process.exit(1);
    }
    console.log("DB aberto:", DB_PATH);
  }
);


/*
  USERS: lista mínima de usuários do sistema.
  IMPORTANTE: defina email, senha (hash) e assessor_nome (como aparece na coluna assessor no CSV).
*/
const users = [
  { email: "sabrina.costa@wflowinvest.com", senhaHash: bcrypt.hashSync("123456", 8), assessor_nome: "Sabrina Costa" },
];

// ---------------- LOGIN ----------------
app.post("/login", (req, res) => {
  const { email, senha } = req.body;
  if (!email || !senha) return res.status(400).json({ error: "email e senha são obrigatórios" });

  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return res.status(401).json({ error: "Usuário não encontrado" });

  const ok = bcrypt.compareSync(senha, user.senhaHash);
  if (!ok) return res.status(401).json({ error: "Senha inválida" });

  const token = jwt.sign({ email: user.email, assessor: user.assessor_nome }, SECRET, { expiresIn: "12h" });
  return res.json({ token, nome: user.assessor_nome });
});

// ---------------- auth middleware ----------------
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "Token ausente" });

  const parts = header.split(" ");
  if (parts.length !== 2) return res.status(401).json({ error: "Formato do token inválido" });

  const token = parts[1];
  try {
    const payload = jwt.verify(token, SECRET);
    req.user = payload; // { email, assessor, iat, exp }
    next();
  } catch (err) {
    return res.status(401).json({ error: "Token inválido ou expirado" });
  }
}

// ---------------- rota de teste /me ----------------
app.get("/me", auth, (req, res) => {
  res.json({ email: req.user.email, assessor: req.user.assessor });
});

// ---------------- rota /vendas (filtrada por assessor) ----------------
app.get("/vendas", auth, (req, res) => {
  const assessorNome = req.user.assessor;
  const ano = req.query.ano;

  if (!ano || !["2024", "2025"].includes(ano)) {
    return res.status(400).json({ error: "Ano inválido. Use 2024 ou 2025." });
  }

  const tabela = ano === "2024" ? "vendas_2024" : "vendas_2025";

  const sql = `
    SELECT *
    FROM ${tabela}
    WHERE LOWER(assessor) = LOWER(?)
    LIMIT 5000
  `;

  db.all(sql, [assessorNome], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    return res.json(rows || []);
  });
});



// ---------------- SIMULADOR ----------------
app.get("/api/simulador/grupos", auth, (req, res) => {
  const { modalidade } = req.query;
  if (!modalidade || !['imovel', 'auto'].includes(modalidade)) {
    return res.status(400).json({ error: "Parâmetro modalidade inválido. Use 'imovel' ou 'auto'." });
  }
  const sql = `SELECT * FROM simulador_grupos WHERE modalidade = ? ORDER BY numero_grupo ASC`;
  db.all(sql, [modalidade], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    return res.json(rows || []);
  });
});

app.get("/api/simulador/cotas", auth, (req, res) => {
  const { grupo, modalidade } = req.query;
  if (!grupo || !modalidade) {
    return res.status(400).json({ error: "Parâmetros grupo e modalidade são obrigatórios." });
  }
  const sql = `
    SELECT * FROM simulador_cotas
    WHERE numero_grupo = ? AND modalidade = ?
    ORDER BY bem_referencia ASC, redutor_parcela ASC
  `;
  db.all(sql, [parseInt(grupo), modalidade], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    return res.json(rows || []);
  });
});

app.use((_req, res) => res.status(404).json({ error: "Not found" }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));