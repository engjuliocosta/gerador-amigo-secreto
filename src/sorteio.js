const crypto = require('node:crypto');

/**
 * Limpa, valida e remove entradas vazias da lista de nomes.
 * Lança erro amigável em português se houver menos de 2 nomes ou nomes repetidos.
 *
 * @param {string[]} nomesBrutos
 * @returns {string[]}
 */
function normalizarNomes(nomesBrutos) {
  if (!Array.isArray(nomesBrutos)) {
    throw new Error('Envie uma lista válida com os nomes dos familiares.');
  }

  const nomesLimpos = nomesBrutos
    .map((nome) => (typeof nome === 'string' ? nome.trim().replace(/\s+/g, ' ') : ''))
    .filter((nome) => nome.length > 0);

  if (nomesLimpos.length < 2) {
    throw new Error('Cadastre pelo menos 2 familiares para realizar o sorteio.');
  }

  if (nomesLimpos.length > 200) {
    throw new Error('O limite máximo é de 200 participantes por sorteio.');
  }

  const vistos = new Map();
  for (const nome of nomesLimpos) {
    const chave = nome.toLocaleLowerCase('pt-BR');
    if (vistos.has(chave)) {
      throw new Error(
        `O nome "${nome}" está repetido. Acrescente um sobrenome ou apelido para diferenciar.`
      );
    }
    vistos.set(chave, nome);
  }

  return nomesLimpos;
}

/**
 * Realiza o sorteio de Amigo Secreto usando embaralhamento criptográfico (Fisher-Yates)
 * seguido de ciclo único, garantindo:
 * 1. Ninguém tira a si mesmo.
 * 2. Todos tiram exatamente uma pessoa.
 * 3. Todos são sorteados exatamente uma única vez.
 *
 * @param {string[]} nomesBrutos
 * @returns {Array<{ nome: string, amigoSecreto: string }>}
 */
function realizarSorteio(nomesBrutos) {
  const nomes = normalizarNomes(nomesBrutos);
  const embaralhados = [...nomes];

  // Embaralhamento Fisher-Yates com aleatoriedade criptográfica
  for (let i = embaralhados.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [embaralhados[i], embaralhados[j]] = [embaralhados[j], embaralhados[i]];
  }

  // Forma um ciclo único: cada pessoa tira a próxima da roda
  const pares = embaralhados.map((nome, indice) => {
    const amigoSecreto = embaralhados[(indice + 1) % embaralhados.length];
    if (nome === amigoSecreto) {
      throw new Error('Erro interno no sorteio: participante tirou a si mesmo.');
    }
    return { nome, amigoSecreto };
  });

  // Ordena alfabeticamente por nome do participante para facilitar a busca na tela
  pares.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));

  return pares;
}

/**
 * Gera um identificador curto e amigável para o link do WhatsApp.
 * Ex: "natal-7k3m9p2x"
 */
function gerarIdSorteio() {
  const alfabeto = 'abcdefghjkmnpqrstuvwxyz23456789';
  let sufixo = '';
  for (let i = 0; i < 8; i++) {
    sufixo += alfabeto[crypto.randomInt(0, alfabeto.length)];
  }
  return `natal-${sufixo}`;
}

module.exports = {
  normalizarNomes,
  realizarSorteio,
  gerarIdSorteio,
};
