require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createClient } = require("@supabase/supabase-js");

const { SUPABASE_URL, SUPABASE_KEY, CORS_ORIGIN } = process.env;
if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error("Defina SUPABASE_URL e SUPABASE_KEY nas variáveis de ambiente.");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false },
});

const app = express();

// CORS: libera tudo por padrão; use CORS_ORIGIN para restringir ao seu front-end
app.use(cors(CORS_ORIGIN ? { origin: CORS_ORIGIN.split(",").map((o) => o.trim()) } : undefined));
app.use(express.json());

const TABELA = "tarefas";

const erroServidor = (res, error) => {
  console.error(error);
  return res.status(500).json({ erro: "Erro interno ao acessar o banco de dados." });
};

const parseId = (valor) => {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// Health check
app.get("/", (_req, res) => res.json({ status: "ok", rota: "/api/tarefas" }));

// Listar (mais recentes primeiro)
app.get("/api/tarefas", async (_req, res) => {
  const { data, error } = await supabase
    .from(TABELA)
    .select("*")
    .order("created_at", { ascending: false });
  if (error) return erroServidor(res, error);
  res.json(data);
});

// Criar
app.post("/api/tarefas", async (req, res) => {
  const { titulo, descricao, concluida } = req.body ?? {};
  if (typeof titulo !== "string" || !titulo.trim()) {
    return res.status(400).json({ erro: "O campo 'titulo' é obrigatório." });
  }

  const nova = {
    titulo: titulo.trim(),
    descricao: typeof descricao === "string" ? descricao.trim() : null,
    concluida: concluida === true,
  };

  const { data, error } = await supabase.from(TABELA).insert(nova).select().single();
  if (error) return erroServidor(res, error);
  res.status(201).json(data);
});

// Editar (título, descrição e/ou concluida)
app.put("/api/tarefas/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ erro: "ID inválido." });

  const { titulo, descricao, concluida } = req.body ?? {};
  const alteracoes = {};

  if (titulo !== undefined) {
    if (typeof titulo !== "string" || !titulo.trim()) {
      return res.status(400).json({ erro: "O campo 'titulo' não pode ficar vazio." });
    }
    alteracoes.titulo = titulo.trim();
  }
  if (descricao !== undefined) {
    alteracoes.descricao = typeof descricao === "string" ? descricao.trim() : null;
  }
  if (concluida !== undefined) {
    if (typeof concluida !== "boolean") {
      return res.status(400).json({ erro: "O campo 'concluida' deve ser true ou false." });
    }
    alteracoes.concluida = concluida;
  }
  if (!Object.keys(alteracoes).length) {
    return res.status(400).json({ erro: "Envie ao menos um campo para atualizar." });
  }

  const { data, error } = await supabase
    .from(TABELA)
    .update(alteracoes)
    .eq("id", id)
    .select();
  if (error) return erroServidor(res, error);
  if (!data.length) return res.status(404).json({ erro: "Tarefa não encontrada." });
  res.json(data[0]);
});

// Excluir
app.delete("/api/tarefas/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ erro: "ID inválido." });

  const { data, error } = await supabase.from(TABELA).delete().eq("id", id).select();
  if (error) return erroServidor(res, error);
  if (!data.length) return res.status(404).json({ erro: "Tarefa não encontrada." });
  res.json({ mensagem: "Tarefa excluída com sucesso.", id });
});

// Rota não encontrada
app.use((_req, res) => res.status(404).json({ erro: "Rota não encontrada." }));

// Local / Codespaces: sobe o servidor. Na Vercel, o app é exportado como função serverless.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`API rodando em http://localhost:${PORT}`));
}

module.exports = app;
