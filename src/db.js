const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { realizarSorteio } = require('./sorteio');

const DEMO_SORTEIO_ID = 'familia-natal-demo';
const DEMO_TITULO = 'Amigo Secreto da Família Silva';
const DEMO_NOMES = [
  'Vovó Maria',
  'Vovô José',
  'Tia Ana',
  'Tio Carlos',
  'Pedro',
  'Júlia',
  'Tia Lúcia',
  'Lucas',
];

function criarBanco(dbPath) {
  const caminhoFinal =
    dbPath || process.env.DB_PATH || path.join(__dirname, '..', 'data', 'amigo-secreto.db');

  if (caminhoFinal !== ':memory:') {
    fs.mkdirSync(path.dirname(caminhoFinal), { recursive: true });
  }

  const db = new DatabaseSync(caminhoFinal);
  db.exec('PRAGMA foreign_keys = ON;');
  if (caminhoFinal !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS sorteios (
      id TEXT PRIMARY KEY,
      titulo TEXT NOT NULL,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS participantes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sorteio_id TEXT NOT NULL,
      nome TEXT NOT NULL,
      amigo_secreto TEXT NOT NULL,
      FOREIGN KEY (sorteio_id) REFERENCES sorteios(id) ON DELETE CASCADE,
      UNIQUE (sorteio_id, nome)
    );

    CREATE INDEX IF NOT EXISTS idx_participantes_sorteio
      ON participantes (sorteio_id);
  `);

  const stmtInserirSorteio = db.prepare(
    'INSERT INTO sorteios (id, titulo, criado_em) VALUES (?, ?, ?)'
  );
  const stmtInserirParticipante = db.prepare(
    'INSERT INTO participantes (sorteio_id, nome, amigo_secreto) VALUES (?, ?, ?)'
  );
  const stmtBuscarSorteio = db.prepare(
    'SELECT id, titulo, criado_em FROM sorteios WHERE id = ?'
  );
  const stmtListarParticipantes = db.prepare(
    'SELECT id, nome FROM participantes WHERE sorteio_id = ?'
  );
  const stmtBuscarResultado = db.prepare(
    'SELECT id, nome, amigo_secreto FROM participantes WHERE sorteio_id = ? AND id = ?'
  );
  const stmtContarSorteios = db.prepare('SELECT COUNT(*) AS total FROM sorteios');
  const stmtContarParticipantes = db.prepare('SELECT COUNT(*) AS total FROM participantes');

  function salvarSorteio({ id, titulo, pares }) {
    const criadoEm = new Date().toISOString();
    const tituloLimpo = (titulo || '').trim() || 'Amigo Secreto da Família';

    db.exec('BEGIN');
    try {
      stmtInserirSorteio.run(id, tituloLimpo, criadoEm);
      for (const par of pares) {
        stmtInserirParticipante.run(id, par.nome, par.amigoSecreto);
      }
      db.exec('COMMIT');
    } catch (erro) {
      db.exec('ROLLBACK');
      throw erro;
    }

    // Nunca retorna os resultados para o organizador
    return {
      id,
      titulo: tituloLimpo,
      quantidadeParticipantes: pares.length,
      criadoEm,
    };
  }

  function obterSorteioPublico(sorteioId) {
    const sorteio = stmtBuscarSorteio.get(sorteioId);
    if (!sorteio) {
      return null;
    }

    const participantes = stmtListarParticipantes.all(sorteioId);
    participantes.sort((a, b) =>
      a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' })
    );

    return {
      id: sorteio.id,
      titulo: sorteio.titulo,
      criadoEm: sorteio.criado_em,
      participantes: participantes.map((p) => ({
        id: p.id,
        nome: p.nome,
      })),
    };
  }

  function obterResultadoParticipante(sorteioId, participanteId) {
    const idNumerico = Number(participanteId);
    if (!Number.isInteger(idNumerico) || idNumerico <= 0) {
      return null;
    }

    const registro = stmtBuscarResultado.get(sorteioId, idNumerico);
    if (!registro) {
      return null;
    }

    return {
      participanteId: registro.id,
      nome: registro.nome,
      amigoSecreto: registro.amigo_secreto,
    };
  }

  function garantirDemonstracao() {
    const existente = stmtBuscarSorteio.get(DEMO_SORTEIO_ID);
    if (existente) {
      return DEMO_SORTEIO_ID;
    }

    const pares = realizarSorteio(DEMO_NOMES);
    salvarSorteio({
      id: DEMO_SORTEIO_ID,
      titulo: DEMO_TITULO,
      pares,
    });
    return DEMO_SORTEIO_ID;
  }

  function obterEstatisticas() {
    const totalSorteios = stmtContarSorteios.get().total;
    const totalParticipantes = stmtContarParticipantes.get().total;
    return { totalSorteios, totalParticipantes };
  }

  function fechar() {
    db.close();
  }

  return {
    salvarSorteio,
    obterSorteioPublico,
    obterResultadoParticipante,
    garantirDemonstracao,
    obterEstatisticas,
    fechar,
  };
}

module.exports = {
  criarBanco,
  DEMO_SORTEIO_ID,
  DEMO_TITULO,
  DEMO_NOMES,
};
