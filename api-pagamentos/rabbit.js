// api-pagamentos/rabbit.js
const amqp = require('amqplib');

const RABBIT_URL = process.env.RABBIT_URL || 'amqp://rabbitmq:5672';
const QUEUE_NAME = 'payment-confirmed';

let connection;
let channel;

async function getChannel() {
  if (channel) return channel;

  if (!connection) {
    console.log('[rabbit] Conectando no RabbitMQ em', RABBIT_URL);
    connection = await amqp.connect(RABBIT_URL);
  }

  channel = await connection.createChannel();
  await channel.assertQueue(QUEUE_NAME, { durable: true });

  return channel;
}

/**
 * Envia evento de pagamento para a fila "payment-confirmed"
 * payload = { pedidoId, nomeCliente }
 */
async function sendPaymentNotification({ pedidoId, nomeCliente }) {
  const ch = await getChannel();

  const payload = {
    pedidoId,
    nomeCliente,
    sentAt: new Date().toISOString(),
  };

  const buffer = Buffer.from(JSON.stringify(payload));

  ch.sendToQueue(QUEUE_NAME, buffer, { persistent: true });

  console.log('[rabbit] Evento de pagamento enviado para fila:', QUEUE_NAME, payload);
}

module.exports = {
  sendPaymentNotification,
};
