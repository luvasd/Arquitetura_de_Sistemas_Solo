const express = require('express');
const amqp = require('amqplib');

const app = express();
app.use(express.json());

const RABBIT_URL = process.env.RABBIT_URL || 'amqp://rabbitmq:5672';
const QUEUE_NAME = 'payment-confirmed';

async function start() {
  try {
    console.log('[notification] Conectando ao RabbitMQ...');
    const conn = await amqp.connect(RABBIT_URL);
    const channel = await conn.createChannel();

    await channel.assertQueue(QUEUE_NAME, { durable: true });

    console.log('[notification] Aguardando mensagens...');

    channel.consume(
      QUEUE_NAME,
      (msg) => {
        if (msg !== null) {
          const data = JSON.parse(msg.content.toString());
          console.log(
            `📢 NOTIFICAÇÃO: ${data.nomeCliente}, seu pedido ${data.pedidoId} foi PAGO com sucesso!`
          );
          channel.ack(msg);
        }
      },
      { noAck: false }
    );
  } catch (err) {
    console.error('❌ Erro ao conectar no RabbitMQ:', err.message);
  }
}

start();

app.get('/', (req, res) => res.json({ status: 'notification-service ok' }));

const PORT = 3009;
app.listen(PORT, () => {
  console.log(`Notification-service rodando na porta ${PORT}`);
});
