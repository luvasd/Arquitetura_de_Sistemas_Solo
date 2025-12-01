// api-pagamentos/kafka/consumer.js
const { Kafka } = require('kafkajs');
const axios = require('axios');
const { PrismaClient } = require('@prisma/client');
// ❌ REMOVIDO: const { publishToQueue } = require('./rabbit');

const prisma = new PrismaClient();

const kafka = new Kafka({
  clientId: process.env.KAFKA_CLIENT_ID || 'payment-service',
  brokers: [process.env.KAFKA_BROKER || 'kafka:9092'],
});

const consumer = kafka.consumer({
  groupId: process.env.KAFKA_GROUP_ID || 'payments-group',
});

async function processMessage({ pedidoId, usuarioId, valorPago, pagamentos, itens }) {
  // 1) Registrar pagamentos
  for (const p of pagamentos) {
    await prisma.pagamento.create({
      data: {
        pedidoId: String(pedidoId),
        metodo: p.metodo,
        valor: p.valor,
        status: p.status,
      },
    });
  }

  // 2) Se algum pagamento falhou → CANCELA
  const falhou = pagamentos.some((p) => p.status === 'FALHA');
  if (falhou) {
    try {
      await axios.patch(`http://api-pedidos:3004/orders/${pedidoId}`, {
        status: 'CANCELADO',
      });
    } catch (err) {
      console.error('Erro ao cancelar pedido:', err.message);
    }
    return;
  }

  // 3) Buscar pedido para validar total
  let pedido;
  try {
    const resp = await axios.get(`http://api-pedidos:3004/orders/${pedidoId}`);
    pedido = resp.data;
  } catch (err) {
    console.error('Erro ao buscar pedido:', err.message);
    return;
  }

  if (valorPago < pedido.total) {
    console.error(
      `Valor insuficiente. Total ${pedido.total}, pago ${valorPago}.`
    );
    return;
  }

  // 4) Atualizar status para PAGO
  try {
    await axios.patch(`http://api-pedidos:3004/orders/${pedidoId}`, {
      status: 'PAGO',
    });
  } catch (err) {
    console.error('Erro ao atualizar pedido para PAGO:', err.message);
  }

  // 5) Buscar nome do cliente
  let nomeCliente = 'Cliente';
  try {
    if (usuarioId) {
      const respUser = await axios.get(
        `http://api-usuarios:3002/users/${usuarioId}`
      );
      if (respUser.data && respUser.data.nome) {
        nomeCliente = respUser.data.nome;
      }
    }
  } catch (err) {
    console.error('Erro ao buscar usuário:', err.message);
  }

  // 6) (antes enviava RabbitMQ) – agora só loga
  console.log(
    `[notificação] Pagamento OK para pedido ${pedidoId} | cliente: ${nomeCliente} | valor: ${valorPago || 0}`
  );

  // 7) Atualizar estoque
  if (Array.isArray(itens)) {
    for (const item of itens) {
      try {
        await axios.patch(
          `http://api-produtos:3001/products/${item.produtoId}/estoque`,
          { quantidade: item.quantidade }
        );
      } catch (err) {
        console.error('Erro ao atualizar estoque:', err.message);
      }
    }
  }

  console.log(
    `[kafka-consumer] Pagamento processado para pedido ${pedidoId}`
  );
}

async function startPaymentConsumer() {
  const maxRetries = 15;
  let attempt = 1;

  while (attempt <= maxRetries) {
    try {
      console.log(
        `[kafka-consumer] Conectando no Kafka (tentativa ${attempt}/${maxRetries})...`
      );

      await consumer.connect();
      await consumer.subscribe({
        topic: 'pedido-criado',
        fromBeginning: false,
      });

      await consumer.run({
        eachMessage: async ({ message }) => {
          try {
            const data = JSON.parse(message.value.toString());
            console.log('[kafka-consumer] RECEBIDO:', data);
            await processMessage(data);
          } catch (err) {
            console.error('[kafka-consumer] Erro ao processar:', err.message);
          }
        },
      });

      console.log('🎯 Kafka Consumer conectado e ouvindo "pedido-criado".');
      return; // pronto, consumer iniciado

    } catch (err) {
      console.error(
        `[kafka-consumer] ERRO na tentativa ${attempt}:`,
        err.message
      );
      attempt++;
      await new Promise((r) => setTimeout(r, 5000)); // espera 5s
    }
  }

  console.error(
    '❌ Kafka Consumer falhou após todas as tentativas. Verifique Kafka.'
  );
}

module.exports = { startPaymentConsumer };
