(() => {
  const formAdicionar = document.getElementById('form-adicionar');
  const campoTitulo = document.getElementById('campo-titulo');
  const campoNome = document.getElementById('campo-nome');
  const listaNomesEl = document.getElementById('lista-nomes');
  const listaVaziaEl = document.getElementById('lista-vazia');
  const contadorEl = document.getElementById('contador-participantes');
  const btnSortear = document.getElementById('btn-sortear');
  const erroEl = document.getElementById('mensagem-erro');

  const telaCadastro = document.getElementById('tela-cadastro');
  const telaSucesso = document.getElementById('tela-sucesso');
  const resumoQuantidadeEl = document.getElementById('resumo-quantidade');
  const linkGeradoEl = document.getElementById('link-gerado');
  const btnWhatsapp = document.getElementById('btn-whatsapp');
  const btnCopiar = document.getElementById('btn-copiar');
  const btnAbrirSorteio = document.getElementById('btn-abrir-sorteio');
  const btnNovoSorteio = document.getElementById('btn-novo-sorteio');

  let nomes = [];
  let linkAtual = '';

  function mostrarErro(mensagem) {
    erroEl.textContent = `⚠️ ${mensagem}`;
    erroEl.classList.remove('oculto');
  }

  function limparErro() {
    erroEl.textContent = '';
    erroEl.classList.add('oculto');
  }

  function atualizarLista() {
    const total = nomes.length;
    contadorEl.textContent = total === 1 ? '1 pessoa' : `${total} pessoas`;
    btnSortear.disabled = total < 2;

    if (total === 0) {
      listaVaziaEl.classList.remove('oculto');
      listaNomesEl.classList.add('oculto');
      listaNomesEl.innerHTML = '';
      return;
    }

    listaVaziaEl.classList.add('oculto');
    listaNomesEl.classList.remove('oculto');
    listaNomesEl.innerHTML = '';

    nomes.forEach((nome, indice) => {
      const li = document.createElement('li');
      li.className = 'item-familiar';

      const span = document.createElement('span');
      span.textContent = `🎄 ${nome}`;

      const btnRemover = document.createElement('button');
      btnRemover.type = 'button';
      btnRemover.className = 'btn-remover';
      btnRemover.textContent = 'Remover';
      btnRemover.setAttribute('aria-label', `Remover ${nome}`);
      btnRemover.addEventListener('click', () => {
        nomes.splice(indice, 1);
        limparErro();
        atualizarLista();
      });

      li.appendChild(span);
      li.appendChild(btnRemover);
      listaNomesEl.appendChild(li);
    });
  }

  function adicionarTextoDeNomes(texto) {
    const partes = texto
      .split(/[\n,;]+/)
      .map((s) => s.trim().replace(/\s+/g, ' '))
      .filter(Boolean);

    if (partes.length === 0) {
      return;
    }

    for (const nome of partes) {
      const chave = nome.toLocaleLowerCase('pt-BR');
      const jaExiste = nomes.some((n) => n.toLocaleLowerCase('pt-BR') === chave);
      if (jaExiste) {
        mostrarErro(
          `O nome "${nome}" já está na lista. Use um sobrenome ou apelido se houver duas pessoas com o mesmo nome.`
        );
        return;
      }
      nomes.push(nome);
    }

    limparErro();
    atualizarLista();
  }

  formAdicionar.addEventListener('submit', (evento) => {
    evento.preventDefault();
    adicionarTextoDeNomes(campoNome.value);
    campoNome.value = '';
    campoNome.focus();
  });

  // Facilita colar uma lista pronta do WhatsApp
  campoNome.addEventListener('paste', (evento) => {
    const colado = evento.clipboardData?.getData('text') || '';
    if (colado.includes('\n') || colado.includes(',')) {
      evento.preventDefault();
      adicionarTextoDeNomes(colado);
      campoNome.value = '';
    }
  });

  btnSortear.addEventListener('click', async () => {
    limparErro();

    // Se o usuário digitou um último nome mas esqueceu de clicar em "Adicionar"
    if (campoNome.value.trim()) {
      adicionarTextoDeNomes(campoNome.value);
      campoNome.value = '';
      if (!erroEl.classList.contains('oculto')) {
        return;
      }
    }

    if (nomes.length < 2) {
      mostrarErro('Cadastre pelo menos 2 familiares para realizar o sorteio.');
      return;
    }

    btnSortear.disabled = true;
    btnSortear.textContent = '⏳ Sorteando...';

    try {
      const resposta = await fetch('/api/sorteios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: campoTitulo.value.trim(),
          nomes,
        }),
      });

      const dados = await resposta.json();
      if (!resposta.ok) {
        mostrarErro(dados.erro || 'Não foi possível realizar o sorteio.');
        return;
      }

      linkAtual = `${window.location.origin}${dados.caminho}`;
      linkGeradoEl.textContent = linkAtual;
      resumoQuantidadeEl.textContent = `Os ${dados.quantidadeParticipantes} familiares`;

      const mensagemWhats =
        `🎄 *${dados.titulo}* 🎁\n\n` +
        `Nosso Amigo Secreto já foi sorteado!\n` +
        `É só tocar no link abaixo e clicar no *SEU NOME* para descobrir quem você tirou:\n\n` +
        `${linkAtual}\n\n` +
        `🤫 Não conte para ninguém!`;

      btnWhatsapp.href = `https://wa.me/?text=${encodeURIComponent(mensagemWhats)}`;
      btnAbrirSorteio.href = dados.caminho;

      telaCadastro.classList.add('oculto');
      telaSucesso.classList.remove('oculto');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      mostrarErro('Sem conexão com o servidor. Tente novamente em instantes.');
    } finally {
      btnSortear.disabled = nomes.length < 2;
      btnSortear.textContent = '🎁 Realizar sorteio';
    }
  });

  btnCopiar.addEventListener('click', async () => {
    if (!linkAtual) return;
    try {
      await navigator.clipboard.writeText(linkAtual);
      btnCopiar.textContent = '✅ Link copiado!';
      setTimeout(() => {
        btnCopiar.textContent = '📋 Copiar link';
      }, 2500);
    } catch {
      // Fallback simples para navegadores antigos
      const area = document.createElement('textarea');
      area.value = linkAtual;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      btnCopiar.textContent = '✅ Link copiado!';
      setTimeout(() => {
        btnCopiar.textContent = '📋 Copiar link';
      }, 2500);
    }
  });

  btnNovoSorteio.addEventListener('click', () => {
    nomes = [];
    linkAtual = '';
    limparErro();
    atualizarLista();
    telaSucesso.classList.add('oculto');
    telaCadastro.classList.remove('oculto');
    campoNome.focus();
  });

  atualizarLista();
})();
