/**
 * Camada leve de monitoramento e proteção contra abuso (zero dependências).
 * - Registra logs estruturados (capturados pelo Fly.io Logs & Grafana) sem vazar resultados.
 * - Contabiliza métricas básicas em memória (requisições, erros, latência, uptime, memória).
 * - Aplica rate limit suave por IP (folgado para famílias no mesmo Wi-Fi, protege contra bots).
 */

function criarMonitoramento() {
  const iniciadoEm = Date.now();
  const metricas = {
    requisicoesTotais: 0,
    sorteiosCriadosSessao: 0,
    consultasResultadoSessao: 0,
    erros4xx: 0,
    erros5xx: 0,
    bloqueiosRateLimit: 0,
  };

  // Janelas simples em memória: Map<chave, { contagem, expiraEm }>
  const janelas = new Map();

  function limparJanelasExpiradas(agora) {
    if (janelas.size < 500) return;
    for (const [chave, dados] of janelas.entries()) {
      if (dados.expiraEm <= agora) {
        janelas.delete(chave);
      }
    }
  }

  function obterIp(req) {
    const flyIp = req.headers['fly-client-ip'];
    if (typeof flyIp === 'string' && flyIp.trim()) {
      return flyIp.trim();
    }
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }
    return req.socket?.remoteAddress || 'desconhecido';
  }

  function verificarRateLimit(chave, limite, janelaMs) {
    const agora = Date.now();
    limparJanelasExpiradas(agora);

    const atual = janelas.get(chave);
    if (!atual || atual.expiraEm <= agora) {
      janelas.set(chave, { contagem: 1, expiraEm: agora + janelaMs });
      return true;
    }

    atual.contagem += 1;
    if (atual.contagem > limite) {
      metricas.bloqueiosRateLimit += 1;
      return false;
    }

    return true;
  }

  function registrarRequisicao({ metodo, rota, status, duracaoMs }) {
    metricas.requisicoesTotais += 1;
    if (status >= 400 && status < 500) metricas.erros4xx += 1;
    if (status >= 500) metricas.erros5xx += 1;

    // Evita poluir logs com health checks frequentes do Fly.io quando está tudo OK
    if (rota === '/api/saude' && status === 200) {
      return;
    }

    const log = {
      ts: new Date().toISOString(),
      evento: 'http',
      metodo,
      rota,
      status,
      duracaoMs,
    };
    console.log(JSON.stringify(log));
  }

  function registrarSorteioCriado(quantidadeParticipantes) {
    metricas.sorteiosCriadosSessao += 1;
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        evento: 'sorteio_criado',
        quantidadeParticipantes,
      })
    );
  }

  function registrarConsultaResultado() {
    metricas.consultasResultadoSessao += 1;
  }

  function obterResumo(estatisticasBanco = {}) {
    const mem = process.memoryUsage();
    return {
      ok: true,
      uptimeSegundos: Math.floor((Date.now() - iniciadoEm) / 1000),
      memoriaMB: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      banco: estatisticasBanco,
      sessao: { ...metricas },
    };
  }

  return {
    obterIp,
    verificarRateLimit,
    registrarRequisicao,
    registrarSorteioCriado,
    registrarConsultaResultado,
    obterResumo,
  };
}

module.exports = { criarMonitoramento };
