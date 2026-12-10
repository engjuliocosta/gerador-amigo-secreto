const { criarBanco, DEMO_SORTEIO_ID } = require('./db');
const { criarServidor } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const banco = criarBanco();
banco.garantirDemonstracao();

const servidor = criarServidor(banco);

servidor.listen(PORT, HOST, () => {
  const urlBase = `http://localhost:${PORT}`;
  console.log('');
  console.log('🎄 ===================================================');
  console.log('🎁 Amigo Secreto Familiar está no ar!');
  console.log(`👉 Organizador:  ${urlBase}`);
  console.log(`👀 Demonstração: ${urlBase}/s/${DEMO_SORTEIO_ID}`);
  console.log('🎄 ===================================================');
  console.log('');
});

process.on('SIGINT', () => {
  servidor.close(() => {
    banco.fechar();
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  servidor.close(() => {
    banco.fechar();
    process.exit(0);
  });
});
