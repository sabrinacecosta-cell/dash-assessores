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

// Serve o frontend estático (necessário para produção no Railway)
app.use(express.static(path.join(__dirname, "frontend")));

const SECRET = process.env.JWT_SECRET || "mude-essa-chave-para-uma-senha-super-secreta";
const DB_PATH = path.join(__dirname, "vendas.db");

const db = new sqlite3.Database(
  DB_PATH,
  sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,
  (err) => {
    if (err) { console.error("Erro abrindo DB:", err.message); process.exit(1); }
    console.log("DB aberto:", DB_PATH);
    runSeed();
  }
);

// ---------------- seed automático do Simulador ----------------
function runSeed() {
  const seed = require("./scripts/seed_simulador");
  seed(db).then(() => console.log("Seed do simulador OK")).catch(e => console.error("Seed erro:", e.message));
}

/*
  USERS — adicione novos assessores aqui.
  Para gerar um hash: node -e "console.log(require('bcryptjs').hashSync('SENHA',8))"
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

  if (!bcrypt.compareSync(senha, user.senhaHash))
    return res.status(401).json({ error: "Senha inválida" });

  const token = jwt.sign({ email: user.email, assessor: user.assessor_nome }, SECRET, { expiresIn: "12h" });
  return res.json({ token, nome: user.assessor_nome });
});

// ---------------- auth middleware ----------------
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "Token ausente" });
  const parts = header.split(" ");
  if (parts.length !== 2) return res.status(401).json({ error: "Formato inválido" });
  try {
    req.user = jwt.verify(parts[1], SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Token inválido ou expirado" });
  }
}

// ---------------- /me ----------------
app.get("/me", auth, (req, res) => {
  res.json({ email: req.user.email, assessor: req.user.assessor });
});

// ---------------- /vendas ----------------
app.get("/vendas", auth, (req, res) => {
  const assessorNome = req.user.assessor;
  const ano = req.query.ano;
  if (!ano || !["2024", "2025"].includes(ano))
    return res.status(400).json({ error: "Ano inválido. Use 2024 ou 2025." });

  const tabela = ano === "2024" ? "vendas_2024" : "vendas_2025";
  db.all(
    `SELECT * FROM ${tabela} WHERE LOWER(assessor) = LOWER(?) LIMIT 5000`,
    [assessorNome],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      return res.json(rows || []);
    }
  );
});

// ---------------- SIMULADOR ----------------
app.get("/api/simulador/grupos", auth, (req, res) => {
  const { modalidade } = req.query;
  if (!modalidade || !["imovel", "auto"].includes(modalidade))
    return res.status(400).json({ error: "modalidade inválida" });
  db.all(
    `SELECT * FROM simulador_grupos WHERE modalidade = ? ORDER BY numero_grupo ASC`,
    [modalidade],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      return res.json(rows || []);
    }
  );
});

app.get("/api/simulador/cotas", auth, (req, res) => {
  const { grupo, modalidade } = req.query;
  if (!grupo || !modalidade)
    return res.status(400).json({ error: "grupo e modalidade são obrigatórios" });
  db.all(
    `SELECT * FROM simulador_cotas
     WHERE numero_grupo = ? AND modalidade = ?
     ORDER BY bem_referencia ASC, redutor_parcela ASC`,
    [parseInt(grupo), modalidade],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      return res.json(rows || []);
    }
  );
});

// Fallback — devolve o index.html para qualquer rota não-API (Express 5)
app.get("/{*path}", (_req, res) => {
  res.sendFile(path.join(__dirname, "frontend", "index.html"));
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
