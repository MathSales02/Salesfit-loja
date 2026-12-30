# SalesFit

Loja de planos de consultoria fitness. A pessoa escolhe um plano, informa seus dados, gera um PIX de teste e acompanha o estado do pagamento.

Projeto de portfólio. O objetivo é demonstrar um fluxo de compra completo, com frontend, backend, banco de dados e pagamento em ambiente de testes. **Nenhum valor é cobrado.**

> **Pagamento simulado:** o projeto usa uma simulação local, identificada na tela do pedido. A integração com o sandbox Juntos Se Faz está escrita, mas não foi testada com o serviço real. O motivo está em [Por que a simulação](#por-que-a-simulação).

## Telas

![Página de planos no computador](docs/planos-computador.jpg)

| 1. Planos | 2. Dados | 3. PIX | 4. Confirmação |
| --- | --- | --- | --- |
| ![Planos no celular](docs/planos.jpg) | ![Formulário com os dados do cliente](docs/checkout.jpg) | ![Código PIX de teste](docs/pix.jpg) | ![Pagamento confirmado](docs/confirmado.jpg) |

Os dados das imagens são fictícios.

## Tecnologias

| Parte | Tecnologias |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Tailwind CSS |
| Backend | Node.js, TypeScript, Express, Zod |
| Banco | PostgreSQL, com SQL direto pela biblioteca `pg` |
| Pagamento | Simulação local, com adaptador para o sandbox Juntos Se Faz |
| Testes e documentação | Vitest, Supertest, OpenAPI/Swagger |
| Execução | Docker Compose, com nginx servindo o site |

## Arquitetura

```text
Navegador (React)
      │  /api
      ▼
Rotas ──► Services ──► Repositories ──► PostgreSQL
              │
              └──► PaymentGateway ──► Juntos Se Faz ou simulação local
```

- **Rotas** recebem a requisição, validam os dados e definem o código HTTP.
- **Services** guardam as regras de negócio.
- **Repositories** concentram o SQL.
- **PaymentGateway** é a interface que isola o fornecedor de pagamento.

```text
backend/
  migrations/     tabelas e planos iniciais
  src/plans/      planos
  src/orders/     pedidos
  src/payments/   pagamentos e adaptadores de gateway
  src/docs/       especificação OpenAPI
  tests/
frontend/
  src/api/        cliente da API
  src/pages/      planos, checkout e pedido
  src/components/
  src/lib/        validação, formatação e hooks
  tests/
```

## Como executar

### Com Docker

Com o Docker aberto, na raiz do projeto:

```bash
docker compose up --build
```

A loja abre em http://localhost:8080. Não é preciso criar `.env` nem instalar Node.js ou PostgreSQL.

O Compose sobe três contêineres: o banco, a API, que cria as tabelas e os planos ao iniciar, e o nginx, que entrega o site e repassa `/api`. Só a porta da loja é aberta, e apenas para o próprio computador. Se a 8080 estiver ocupada, crie um `.env` na raiz com `WEB_PORT=8090`, por exemplo.

Para desligar, use `docker compose down`. Os dados continuam guardados; `docker compose down -v` apaga tudo. A senha do banco no `docker-compose.yml` serve só para uso local.

### Sem Docker

Você precisa de Node.js 22 ou mais recente e de um PostgreSQL em execução (desenvolvido com a versão 18).

#### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edite o `.env`: informe a senha do PostgreSQL. O pagamento já vem configurado com a simulação local (`PAYMENT_GATEWAY=mock`), que não exige conta nem token. As outras opções estão em [Variáveis de ambiente](#variáveis-de-ambiente).

```bash
npm run db:setup   # cria o banco, as tabelas e os planos
npm run dev        # http://localhost:3333
```

O usuário do PostgreSQL precisa poder criar bancos. Caso não possa, crie `salesfit_loja` antes. O `db:setup` pode ser repetido: só aplica o que ainda falta.

#### 2. Frontend

Em outro terminal:

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

### Testes

```bash
cd backend && npm test    # usa o banco de TEST_DATABASE_URL e o cria se preciso
cd frontend && npm test
```

Os testes não acessam o gateway real.

No Windows com Node 24.15.0, o processo de testes às vezes fecha com o código `3221226505`. É uma queda do próprio Node, que não ocorreu nas versões 24.24.0 e 22.24.0. Se acontecer, atualize o Node.

## Variáveis de ambiente

Sem Docker, ficam em `backend/.env`, que não vai para o Git. Com Docker, os valores estão no `docker-compose.yml`.

| Variável | Uso |
| --- | --- |
| `PORT` | Porta da API. Padrão: 3333 |
| `DATABASE_URL` | Banco da aplicação |
| `TEST_DATABASE_URL` | Banco dos testes. O nome precisa terminar em `_test`, pois os pedidos são apagados |
| `PAYMENT_GATEWAY` | `mock` (simulação local) ou `juntossefaz` |
| `JUNTOSSEFAZ_API_URL` | Endereço do sandbox |
| `JUNTOSSEFAZ_TOKEN` | Token do sandbox. Obrigatório com `juntossefaz` |
| `PAYMENT_SIMULATION_ENABLED` | `true` libera aprovar e recusar pela tela. Padrão: `false` |

## Fluxo de pagamento

1. O frontend cria o pedido. O backend busca o preço no banco e ignora qualquer valor enviado pelo navegador.
2. O backend pede o PIX ao gateway e salva a transação.
3. A tela do pedido consulta a API a cada 3 segundos enquanto o pagamento estiver pendente.
4. No ambiente de testes, os botões "Aprovar" e "Recusar" fazem o papel do banco. O backend repassa a ação ao gateway e só muda o estado se ele confirmar.

| Pagamento | Pedido | O que pode acontecer depois |
| --- | --- | --- |
| `pending` | `pending` | aprovar, recusar ou cancelar |
| `approved` | `paid` | nada, estado final |
| `declined` | `failed` | gerar um novo PIX |
| `cancelled` | `cancelled` | nada, estado final |

### Regras de negócio

**Um CPF não paga duas vezes o plano que está ativo.**

- Com o plano ativo, um novo pedido do mesmo plano é recusado com `409 PLAN_STILL_ACTIVE`, mesmo com outro nome ou e-mail.
- Comprar outro plano é permitido, assim como tentar de novo após recusa ou cancelamento.
- Se houver dois pedidos abertos em abas diferentes, só um pode ser pago. O backend trava os pedidos do mesmo CPF e plano durante a operação, e uma restrição no banco, que recusa períodos sobrepostos, é a última barreira.

**O plano pode ser renovado nos últimos 7 dias ou depois do vencimento.**

- O pagamento define o início e o fim do período, conforme a duração do plano.
- Quem renova antes do fim não perde dias: o novo período começa quando o atual termina. Quem renova depois do vencimento começa na data do pagamento.
- A renovação é um novo pedido, pelo mesmo checkout e pela mesma rota, com o preço atual do plano. Não há cobrança automática.

**O valor nunca vem do navegador.** O frontend envia apenas o código do plano. Alterar o preço na tela ou na requisição não muda a cobrança, e um PIX que o gateway registre com valor diferente do pedido é recusado.

### Limitações do sandbox

O sandbox Juntos Se Faz não guarda os pagamentos: consultar um pagamento devolve sempre `pending`. Por isso o estado oficial fica no banco desta aplicação. A documentação também não descreve o envio de notificações (webhooks) nem assinatura, então a confirmação automática de um banco não é demonstrada. Em produção, ela viria de um webhook com assinatura verificada.

### Por que a simulação

Avaliei dois gateways e não usei credenciais de nenhum deles:

- **Juntos Se Faz:** o token do sandbox só é liberado após um pagamento de R$ 8,90, que optei por não fazer.
- **Pagsmile:** a documentação pede chaves próprias nos testes e indica que o acesso ao painel vem depois do cadastro como parceiro comercial.

Por isso o projeto usa `PAYMENT_GATEWAY=mock`, implementado em [`mockGateway.ts`](backend/src/payments/mockGateway.ts). A simulação não acessa a internet, e a tela do pedido informa que ela está ativa. As regras de negócio, o banco e a API são os mesmos nos dois modos.

O adaptador do sandbox está em [`juntosSeFazGateway.ts`](backend/src/payments/juntosSeFazGateway.ts) e segue a documentação pública. Os testes automatizados dele usam respostas falsas, sem acessar o serviço. Para usá-lo, defina `PAYMENT_GATEWAY=juntossefaz` e informe o `JUNTOSSEFAZ_TOKEN`. **Ele ainda precisa ser testado com um token real.**

## Segurança

- O token do gateway só existe no backend.
- Os dados são validados no servidor, e todo SQL usa parâmetros.
- A rota que aprova pagamentos não é registrada quando a simulação está desligada.
- Pedido pago ou cancelado não muda de estado.
- Nome, e-mail e CPF não são devolvidos pela API nem enviados ao gateway.
- Erros internos ficam no log, sem detalhes na resposta.

**Idempotência:** o cabeçalho `Idempotency-Key` evita pedidos repetidos. Ao gerar o PIX, o pedido é travado no banco e um índice único impede dois pagamentos pendentes para o mesmo pedido.

**Antes de ir para produção:** não há login. Quem tem o código do pedido (um UUID aleatório) consegue consultá-lo e cancelá-lo, e quem informa um CPF descobre se ele tem aquele plano ativo. Também faltariam limite de requisições e criptografia do CPF.

## API

Com o projeto em execução, a documentação interativa fica em http://localhost:3333/api/docs (com Docker, http://localhost:8080/api/docs) e a especificação em `/api/openapi.json`.

| Método | Rota | Função |
| --- | --- | --- |
| GET | `/api/health` | Indica se a API está no ar |
| GET | `/api/config` | Gateway em uso e estado da simulação |
| GET | `/api/plans` | Lista os planos |
| GET | `/api/plans/:id` | Consulta um plano |
| POST | `/api/orders` | Cria um pedido, inclusive de renovação |
| GET | `/api/orders/:id` | Consulta pedido e pagamento |
| POST | `/api/orders/:id/payments` | Gera o PIX |
| POST | `/api/orders/:id/payments/cancel` | Cancela |
| POST | `/api/orders/:id/payments/simulate` | Aprova ou recusa (só em testes) |

Criar um pedido:

```http
POST /api/orders
Content-Type: application/json
Idempotency-Key: 7b0c1f0e-52a4-4a55-9d0b-1f0f6a1c2d3e

{
  "planId": "evolucao",
  "customer": { "name": "Ana Teste", "email": "ana@example.com", "cpf": "529.982.247-25" }
}
```

Resposta `201 Created`:

```json
{
  "id": "17af831a-5531-4b59-85ed-607f95328816",
  "planId": "evolucao",
  "planName": "Evolução",
  "amountCents": 24900,
  "status": "pending",
  "createdAt": "2026-12-30T09:17:00.000Z",
  "startsAt": null,
  "expiresAt": null,
  "renewableFrom": null,
  "canRenew": false,
  "payment": null
}
```

Resposta `400 Bad Request`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Verifique os dados enviados.",
    "fields": [{ "field": "customer.cpf", "message": "CPF inválido." }]
  }
}
```

## Uso de inteligência artificial

- **Ferramentas:** Claude Code (Anthropic) e o gerador de imagens do Figma.
- **Etapas:** planejamento, leitura da documentação dos gateways, implementação, testes e documentação.
- **Trechos:** o código do backend, do frontend e dos testes, assim como este README, foi escrito com a IA. Escolhi o gateway, a consulta periódica do estado e a idempotência a partir das alternativas comparadas com ela, e defini as regras de compra única por plano ativo e de proteção do preço, e pedi a renovação do plano e a execução com Docker.
- **Imagens:** os três halteres 3D foram gerados por IA no Figma, a partir de uma descrição.
- **Validação:** testes automatizados de API, regras de negócio, concorrência, falhas do gateway e formulário, além do fluxo completo no navegador, em tamanho de computador e celular.
