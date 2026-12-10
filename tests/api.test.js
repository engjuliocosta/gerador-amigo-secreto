const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { criarBanco, DEMO_SORTEIO_ID, DEMO_NOMES } = require('../src/db');
const { criarServidor } = require('../src/app');

describe('API e persistência do Amigo Secreto', () => {
  let banco;
  let servidor;
  let baseUrl;

  before(async () => {
    banco = criarBanco(':memory:');
    banco.garantirDemonstracao();
    servidor = criarServidor(banco);

    await new Promise((resolve) => {
      servidor.listen(0, '127.0.0.1', () => {
        const { port } = servidor.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => servidor.close(resolve));
    banco.fechar();
  });

  it('cria um sorteio sem vazar os resultados para o organizador', async () => {
    const nomes = ['Maria', 'Pedro', 'Vovó Ana', 'Tio João'];
    const resp = await fetch(`${baseUrl}/api/sorteios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        titulo: 'Natal da Família Teste',
        nomes,
      }),
    });

    assert.equal(resp.status, 201);
    const dados = await resp.json();

    assert.ok(dados.id);
    assert.equal(dados.titulo, 'Natal da Família Teste');
    assert.equal(dados.quantidadeParticipantes, 4);
    assert.equal(dados.caminho, `/s/${dados.id}`);
    assert.equal(dados.pares, undefined);
    assert.equal(dados.resultados, undefined);
    assert.equal(dados.participantes, undefined);

    // Lista pública dos participantes também não vaza amigoSecreto
    const respPublica = await fetch(`${baseUrl}/api/sorteios/${dados.id}`);
    assert.equal(respPublica.status, 200);
    const sorteioPublico = await respPublica.json();

    assert.equal(sorteioPublico.participantes.length, 4);
    for (const p of sorteioPublico.participantes) {
      assert.equal(p.amigoSecreto, undefined);
      assert.equal(p.amigo_secreto, undefined);
    }

    // Cada participante consulta seu resultado e mantém o mesmo em consultas repetidas
    const amigosSorteados = new Set();
    for (const p of sorteioPublico.participantes) {
      const r1 = await fetch(`${baseUrl}/api/sorteios/${dados.id}/resultado/${p.id}`);
      assert.equal(r1.status, 200);
      const res1 = await r1.json();

      const r2 = await fetch(`${baseUrl}/api/sorteios/${dados.id}/resultado/${p.id}`);
      assert.equal(r2.status, 200);
      const res2 = await r2.json();

      assert.equal(res1.nome, p.nome);
      assert.notEqual(res1.amigoSecreto, p.nome);
      assert.equal(res1.amigoSecreto, res2.amigoSecreto, 'Resultado deve permanecer igual');
      amigosSorteados.add(res1.amigoSecreto);
    }

    assert.equal(amigosSorteados.size, 4, 'Todos devem ser sorteados uma única vez');
  });

  it('disponibiliza a demonstração pronta com nomes fictícios', async () => {
    const resp = await fetch(`${baseUrl}/api/sorteios/${DEMO_SORTEIO_ID}`);
    assert.equal(resp.status, 200);
    const demo = await resp.json();

    assert.equal(demo.participantes.length, DEMO_NOMES.length);
  });

  it('retorna 404 amigável para link de sorteio inexistente', async () => {
    const resp = await fetch(`${baseUrl}/api/sorteios/link-que-nao-existe`);
    assert.equal(resp.status, 404);
    const dados = await resp.json();
    assert.match(dados.erro, /não encontrado/i);
  });

  it('retorna 400 ao tentar sortear com apenas 1 pessoa', async () => {
    const resp = await fetch(`${baseUrl}/api/sorteios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nomes: ['Só Eu'] }),
    });
    assert.equal(resp.status, 400);
    const dados = await resp.json();
    assert.match(dados.erro, /pelo menos 2 familiares/i);
  });

  it('expõe métricas de monitoramento sem vazar nomes ou resultados', async () => {
    const resp = await fetch(`${baseUrl}/api/metricas`);
    assert.equal(resp.status, 200);
    const metricas = await resp.json();

    assert.equal(metricas.ok, true);
    assert.ok(metricas.banco.totalSorteios >= 1);
    assert.ok(metricas.banco.totalParticipantes >= DEMO_NOMES.length);
    assert.equal(typeof metricas.memoriaMB, 'number');
    assert.equal(typeof metricas.sessao.requisicoesTotais, 'number');
    assert.equal(JSON.stringify(metricas).includes('Vovó Maria'), false);
  });
});
