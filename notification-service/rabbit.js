// notification-service/rabbit.js
const amqp = require("amqplib");

const RABBIT_URL = process.env.RABBIT_URL || "amqp://rabbitmq:5672";

let channelPromise;

async function getChannel() {
  if (channelPromise) return channelPromise;

  channelPromise = (async () => {
    console.log("[rabbit] Conectando ao RabbitMQ...");
    const connection = await amqp.connect(RABBIT_URL);
    const channel = await connection.createChannel();
    console.log("[rabbit] Channel criado com sucesso!");
    return channel;
  })();

  return channelPromise;
}

async function consumeQueue(queueName, callback) {
  const channel = await getChannel();
  await channel.assertQueue(queueName, { durable: true });

  console.log(`[rabbit] Aguardando mensagens na fila "${queueName}"...`);

  await channel.consume(queueName, async (msg) => {
    if (!msg) return;

    const payload = JSON.parse(msg.content.toString());
    await callback(payload);
    channel.ack(msg);
  });
}

module.exports = { consumeQueue };
