const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { normalizarNomes, realizarSorteio, gerarIdSorteio } = require('../src/sorteio');

describe('Algoritmo de sorteio do Amigo Secreto', () => {
  it('garante que ninguém tira a si mesmo e todos são sorteados uma única vez (500 rodadas)', () => {
    const tamanhos = [2, 3, 5, 10, 50];

    for (const tamanho of tamanhos) {
      const nomes = Array.from({ length: tamanho }, (_, i) => `Familiar ${i + 1}`);

      for (let rodada = 0; rodada < 100; rodada++) {
        const pares = realizarSorteio(nomes);
        assert.equal(pares.length, tamanho);

        const tiradores = new Set();
        const sorteados = new Set();

        for (const par of pares) {
          assert.notEqual(
            par.nome,
            par.amigoSecreto,
            `Participante ${par.nome} não pode tirar a si mesmo`
          );
          tiradores.add(par.nome);
          sorteados.add(par.amigoSecreto);
        }

        assert.equal(tiradores.size, tamanho, 'Todos devem tirar alguém');
        assert.equal(sorteados.size, tamanho, 'Todos devem ser sorteados uma única vez');

        for (const nome of nomes) {
          assert.ok(tiradores.has(nome));
          assert.ok(sorteados.has(nome));
        }
      }
    }
  });

  it('limpa espaços extras e ignora linhas vazias', () => {
    const resultado = normalizarNomes(['  Vovó   Maria  ', '', '   ', 'Pedro']);
    assert.deepEqual(resultado, ['Vovó Maria', 'Pedro']);
  });

  it('recusa sorteio com menos de 2 participantes', () => {
    assert.throws(() => realizarSorteio([]), /pelo menos 2 familiares/i);
    assert.throws(() => realizarSorteio(['Maria']), /pelo menos 2 familiares/i);
    assert.throws(() => realizarSorteio(['Maria', '   ']), /pelo menos 2 familiares/i);
  });

  it('recusa nomes repetidos ignorando maiúsculas e minúsculas', () => {
    assert.throws(
      () => realizarSorteio(['Maria', 'Pedro', 'maria']),
      /está repetido/i
    );
  });

  it('produz sorteios realmente aleatórios entre execuções', () => {
    const nomes = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elena', 'Fábio', 'Gabi', 'Hugo'];
    const assinaturas = new Set();

    for (let i = 0; i < 20; i++) {
      const pares = realizarSorteio(nomes);
      assinaturas.add(JSON.stringify(pares));
    }

    assert.ok(assinaturas.size > 1, 'Sorteios consecutivos devem variar');
  });

  it('ordena os participantes em ordem alfabética', () => {
    const pares = realizarSorteio(['Zé', 'Ana', 'Pedro', 'Maria']);
    const nomesOrdenados = pares.map((p) => p.nome);
    assert.deepEqual(nomesOrdenados, ['Ana', 'Maria', 'Pedro', 'Zé']);
  });

  it('gera identificadores de link curtos e seguros para URL', () => {
    const id = gerarIdSorteio();
    assert.match(id, /^natal-[a-z0-9]{8}$/);
  });
});
