const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { realizarSorteio, gerarIdSorteio } = require('./sorteio');
const { criarMonitoramento } = require('./monitoramento');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function enviarJson(res, status, dados) {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(corpo);
}

function enviarArquivo(res, caminhoRelativo) {
  const caminhoAbsoluto = path.resolve(PUBLIC_DIR, caminhoRelativo);
  if (!caminhoAbsoluto.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Acesso negado.');
    return;
  }

  fs.readFile(caminhoAbsoluto, (erro, conteudo) => {
    if (erro) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Arquivo não encontrado.');
      return;
    }

    const ext = path.extname(caminhoAbsoluto).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    });
    res.end(conteudo);
  });
}

function lerCorpoJson(req, limiteBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const pedacos = [];
    let tamanho = 0;

    req.on('data', (pedaco) => {
      tamanho += pedaco.length;
      if (tamanho > limiteBytes) {
        reject(new Error('Dados enviados são grandes demais.'));
        req.destroy();
        return;
      }
      pedacos.push(pedaco);
    });

    req.on('end', () => {
      try {
        const texto = Buffer.concat(pedacos).toString('utf-8');
        resolve(texto ? JSON.parse(texto) : {});
      } catch {
        reject(new Error('Formato de dados inválido.'));
      }
    });

    req.on('error', () => {
      reject(new Error('Erro ao ler a requisição.'));
    });
  });
}

function criarServidor(banco) {
  const monitor = criarMonitoramento();

  return http.createServer(async (req, res) => {
    const inicioMs = Date.now();
    const metodo = req.method || 'GET';
    let rotaLog = '/';

    res.on('finish', () => {
      monitor.registrarRequisicao({
        metodo,
        rota: rotaLog,
        status: res.statusCode,
        duracaoMs: Date.now() - inicioMs,
      });
    });

    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(url.pathname);
      rotaLog = pathname;

      // Health check para Fly.io / Render
      if (metodo === 'GET' && pathname === '/api/saude') {
        return enviarJson(res, 200, { ok: true });
      }

      // Resumo de monitoramento (sem nenhum dado pessoal ou resultado)
      if (metodo === 'GET' && pathname === '/api/metricas') {
        const statsBanco =
          typeof banco.obterEstatisticas === 'function' ? banco.obterEstatisticas() : {};
        return enviarJson(res, 200, monitor.obterResumo(statsBanco));
      }

      // Rate limit suave por IP para rotas de API (180 req/min — folgado para famílias no mesmo Wi-Fi)
      if (pathname.startsWith('/api/')) {
        const ip = monitor.obterIp(req);
        const permitidoGeral = monitor.verificarRateLimit(`geral:${ip}`, 180, 60_000);
        if (!permitidoGeral) {
          return enviarJson(res, 429, {
            erro: 'Muitos acessos ao mesmo tempo. Aguarde alguns segundos e tente novamente.',
          });
        }
      }

      // Criar novo sorteio (organizador)
      if (metodo === 'POST' && pathname === '/api/sorteios') {
        const ip = monitor.obterIp(req);
        const permitidoCriar = monitor.verificarRateLimit(`criar:${ip}`, 20, 60_000);
        if (!permitidoCriar) {
          return enviarJson(res, 429, {
            erro: 'Muitos sorteios criados em sequência. Aguarde 1 minuto e tente novamente.',
          });
        }

        let corpo;
        try {
          corpo = await lerCorpoJson(req);
        } catch (erro) {
          return enviarJson(res, 400, { erro: erro.message });
        }

        try {
          const pares = realizarSorteio(corpo.nomes);

          // Garante ID único mesmo em caso raríssimo de colisão
          let id = gerarIdSorteio();
          while (banco.obterSorteioPublico(id)) {
            id = gerarIdSorteio();
          }

          const salvo = banco.salvarSorteio({
            id,
            titulo: typeof corpo.titulo === 'string' ? corpo.titulo.slice(0, 80) : '',
            pares,
          });

          monitor.registrarSorteioCriado(salvo.quantidadeParticipantes);

          return enviarJson(res, 201, {
            id: salvo.id,
            titulo: salvo.titulo,
            quantidadeParticipantes: salvo.quantidadeParticipantes,
            criadoEm: salvo.criadoEm,
            caminho: `/s/${salvo.id}`,
          });
        } catch (erro) {
          return enviarJson(res, 400, { erro: erro.message });
        }
      }

      // Obter lista de participantes de um sorteio (sem resultados)
      const matchSorteio = pathname.match(/^\/api\/sorteios\/([a-zA-Z0-9_-]+)$/);
      if (metodo === 'GET' && matchSorteio) {
        rotaLog = '/api/sorteios/:id';
        const sorteio = banco.obterSorteioPublico(matchSorteio[1]);
        if (!sorteio) {
          return enviarJson(res, 404, {
            erro: 'Sorteio não encontrado. Confira se o link está completo.',
          });
        }
        return enviarJson(res, 200, sorteio);
      }

      // Obter o amigo secreto de um participante específico
      const matchResultado = pathname.match(
        /^\/api\/sorteios\/([a-zA-Z0-9_-]+)\/resultado\/(\d+)$/
      );
      if (metodo === 'GET' && matchResultado) {
        rotaLog = '/api/sorteios/:id/resultado/:participanteId';
        const resultado = banco.obterResultadoParticipante(
          matchResultado[1],
          matchResultado[2]
        );
        if (!resultado) {
          return enviarJson(res, 404, {
            erro: 'Participante não encontrado neste sorteio.',
          });
        }
        monitor.registrarConsultaResultado();
        return enviarJson(res, 200, resultado);
      }

      // Página inicial do organizador
      if (metodo === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        return enviarArquivo(res, 'index.html');
      }

      // Página do participante (link único do WhatsApp)
      if (metodo === 'GET' && /^\/s\/[a-zA-Z0-9_-]+\/?$/.test(pathname)) {
        rotaLog = '/s/:id';
        return enviarArquivo(res, 'sorteio.html');
      }

      // Arquivos estáticos (CSS, JS, ícones)
      if (metodo === 'GET' && /^\/[a-zA-Z0-9._-]+$/.test(pathname)) {
        return enviarArquivo(res, pathname.slice(1));
      }

      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        '<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Página não encontrada</title><body style="font-family:sans-serif;text-align:center;padding:3rem;background:#fffaf3;color:#2b1d1d;"><h1>🎄 Página não encontrada</h1><p><a href="/" style="font-size:1.25rem;color:#b91c1c;">Voltar para o início</a></p></body></html>'
      );
    } catch (erro) {
      console.error('Erro inesperado:', erro);
      enviarJson(res, 500, {
        erro: 'Ops! Aconteceu um problema inesperado. Tente novamente.',
      });
    }
  });
}

module.exports = { criarServidor };
