# 🎄 Amigo Secreto Familiar (via WhatsApp)

Sistema web **extremamente simples** de Amigo Secreto para famílias.  
Sem login, sem senha, sem código, sem cadastro e sem aplicativo:

> **ABRIR O LINK → CLICAR NO SEU NOME → DESCOBRIR O AMIGO SECRETO**

---

## ✨ Como funciona

1. **Organizador**:
   - Abre a página inicial (`/`).
   - Digita os nomes dos familiares (incluindo o próprio nome) — ou cola uma lista pronta.
   - Clica em **🎁 Realizar sorteio**.
   - O sistema sorteia garantindo que **ninguém tira a si mesmo** e **todos são sorteados exatamente uma vez**.
   - **O organizador não vê os resultados.**
   - O sistema gera um **link único** com botão direto **📲 Enviar no WhatsApp** e **📋 Copiar link**.

2. **Participantes**:
   - Tocam no link recebido no grupo do WhatsApp.
   - Veem uma lista com botões grandes dos nomes da família.
   - Tocam no **próprio nome** e descobrem imediatamente quem tiraram:
     ```text
     🎁 MARIA, SEU AMIGO SECRETO É:

     🎉 PEDRO!

     🤫 Não conte para ninguém!
     ```
   - Podem abrir o link de novo quando quiserem: o resultado permanece sempre o mesmo.

---

## 🚀 Como rodar no seu computador

Requisitos: **Node.js 22.5 ou superior** (zero dependências externas — não precisa nem rodar `npm install`!).

```bash
npm start
```

Abra no navegador:
- **Organizador:** `http://localhost:3000`
- **Demonstração pronta (nomes fictícios):** `http://localhost:3000/s/familia-natal-demo`

### Rodar os testes automatizados

```bash
npm test
```

---

## 🌐 Como publicar gratuitamente na internet

### Opção 1: Render.com (Gratuito e simples)

1. Crie uma conta gratuita em [render.com](https://render.com) e suba este projeto para um repositório no **GitHub**.
2. No painel do Render, clique em **New → Web Service** (ou **Blueprint**, pois o projeto já inclui `render.yaml`).
3. Conecte o seu repositório do GitHub.
4. Configure:
   - **Runtime:** `Node`
   - **Build Command:** *(deixe vazio)*
   - **Start Command:** `npm start`
   - **Environment Variable:** `NODE_VERSION` = `22.14.0`
   - **Instance Type:** `Free`
5. Clique em **Create Web Service**.
6. Em ~1 minuto o Render gera um link público, como `https://amigo-secreto-familiar.onrender.com`.

> **Atenção sobre o plano gratuito do Render:** no plano Free o servidor entra em modo de espera após 15 minutos sem uso (levando ~30s para acordar no primeiro acesso) e o arquivo SQLite local pode ser reiniciado quando o serviço hiberna ou faz novo deploy. Para manter o banco 100% permanente durante todo o mês de dezembro, você pode usar um plano com disco persistente (como **Fly.io** com volume gratuito/baixo custo ou **Railway**) definindo a variável `DB_PATH=/data/amigo-secreto.db`.

### Opção 2: Fly.io (com disco persistente para o SQLite)

1. Instale o `flyctl` e faça login (`fly auth login`).
2. Na pasta do projeto, execute `fly launch` e adicione um volume montado em `/data` com `DB_PATH=/data/amigo-secreto.db`.
3. Execute `fly deploy`.

---

## 📲 Como compartilhar no WhatsApp

1. Acesse o endereço onde você publicou o site (ex: `https://seu-site.onrender.com`).
2. Cadastre os nomes dos familiares (lembrando de incluir o seu!).
3. Clique em **🎁 Realizar sorteio**.
4. Clique no botão verde **📲 Enviar no WhatsApp** — o WhatsApp já abre com uma mensagem natalina pronta e o link único.
5. Escolha o **grupo da família** e envie!

---

## 📁 Estrutura do projeto

```text
├── public/
│   ├── index.html         # Tela do organizador
│   ├── organizador.js     # Lógica de cadastro e geração do link
│   ├── sorteio.html       # Tela dos participantes (link do WhatsApp)
│   ├── sorteio.js         # Lista de nomes e revelação imediata
│   └── styles.css         # Visual natalino, acessível e responsivo
├── src/
│   ├── sorteio.js         # Algoritmo de sorteio (Fisher-Yates + ciclo único)
│   ├── db.js              # Banco de dados SQLite (node:sqlite) + demonstração
│   ├── app.js             # Servidor HTTP e rotas da API
│   └── server.js          # Inicialização do servidor
├── tests/
│   ├── sorteio.test.js    # Testes do algoritmo de sorteio (500 rodadas)
│   └── api.test.js        # Testes completos da API e persistência
├── render.yaml            # Configuração pronta para deploy no Render
└── package.json
```
