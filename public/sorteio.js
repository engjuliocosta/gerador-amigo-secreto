(() => {
  const tituloEl = document.getElementById('titulo-sorteio');
  const telaCarregando = document.getElementById('tela-carregando');
  const telaErro = document.getElementById('tela-erro');
  const textoErro = document.getElementById('texto-erro');
  const telaLista = document.getElementById('tela-lista');
  const listaParticipantesEl = document.getElementById('lista-participantes');
  const telaResultado = document.getElementById('tela-resultado');
  const resultadoCabecalhoEl = document.getElementById('resultado-cabecalho');
  const resultadoAmigoEl = document.getElementById('resultado-amigo');
  const btnVoltar = document.getElementById('btn-voltar');

  function extrairIdSorteio() {
    const match = window.location.pathname.match(/^\/s\/([a-zA-Z0-9_-]+)\/?$/);
    return match ? match[1] : null;
  }

  function mostrarErro(mensagem) {
    telaCarregando.classList.add('oculto');
    telaLista.classList.add('oculto');
    telaResultado.classList.add('oculto');
    textoErro.textContent = mensagem;
    telaErro.classList.remove('oculto');
  }

  async function revelarAmigoSecreto(sorteioId, participante) {
    try {
      const resposta = await fetch(
        `/api/sorteios/${encodeURIComponent(sorteioId)}/resultado/${encodeURIComponent(
          participante.id
        )}`
      );
      const dados = await resposta.json();

      if (!resposta.ok) {
        mostrarErro(dados.erro || 'Não foi possível abrir o resultado.');
        return;
      }

      const nomeMaiusculo = dados.nome.toLocaleUpperCase('pt-BR');
      const amigoMaiusculo = dados.amigoSecreto.toLocaleUpperCase('pt-BR');

      resultadoCabecalhoEl.textContent = `🎁 ${nomeMaiusculo}, SEU AMIGO SECRETO É:`;
      resultadoAmigoEl.textContent = `🎉 ${amigoMaiusculo}!`;

      telaLista.classList.add('oculto');
      telaResultado.classList.remove('oculto');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      mostrarErro('Sem conexão com a internet. Tente tocar no seu nome novamente.');
    }
  }

  async function iniciar() {
    const sorteioId = extrairIdSorteio();
    if (!sorteioId) {
      mostrarErro('Link inválido. Peça o link novamente no grupo do WhatsApp.');
      return;
    }

    try {
      const resposta = await fetch(`/api/sorteios/${encodeURIComponent(sorteioId)}`);
      const dados = await resposta.json();

      if (!resposta.ok) {
        mostrarErro(dados.erro || 'Sorteio não encontrado.');
        return;
      }

      tituloEl.textContent = dados.titulo;
      document.title = `🎁 ${dados.titulo}`;

      listaParticipantesEl.innerHTML = '';
      for (const participante of dados.participantes) {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'btn-nome';

        const esquerda = document.createElement('span');
        esquerda.className = 'btn-nome-esquerda';
        esquerda.textContent = `🎁 ${participante.nome}`;

        const seta = document.createElement('span');
        seta.className = 'btn-nome-seta';
        seta.setAttribute('aria-hidden', 'true');
        seta.textContent = '➜';

        botao.appendChild(esquerda);
        botao.appendChild(seta);

        botao.addEventListener('click', () => {
          revelarAmigoSecreto(sorteioId, participante);
        });

        listaParticipantesEl.appendChild(botao);
      }

      telaCarregando.classList.add('oculto');
      telaLista.classList.remove('oculto');
    } catch {
      mostrarErro('Não foi possível carregar o sorteio. Tente recarregar a página.');
    }
  }

  btnVoltar.addEventListener('click', () => {
    telaResultado.classList.add('oculto');
    telaLista.classList.remove('oculto');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  iniciar();
})();
