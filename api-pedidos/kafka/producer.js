const { Kafka } = require('kafkajs');

const KAFKA_BROKER = process.env.KAFKA_BROKER || 'kafka:9092';
const KAFKA_CLIENT_ID = process.env.KAFKA_CLIENT_ID || 'order-service';

const kafka = new Kafka({
  clientId: KAFKA_CLIENT_ID,
  brokers: [KAFKA_BROKER]
});

let producer;

async function getProducer() {
  if (!producer) {
    producer = kafka.producer();
    await producer.connect();
  }
  return producer;
}

async function publishOrderCreatedEvent(pedido, pagamento) {
  const producer = await getProducer();

  const payload = {
    pedidoId: String(pedido._id || pedido.id),
    usuarioId: pedido.usuarioId,
    status: pedido.status,
    total: pedido.total,
    itens: pedido.itens.map((i) => ({
      produtoId: i.produtoId,
      quantidade: i.quantidade,
      produtoSnapshot: i.produtoSnapshot
    })),
    pagamento: pagamento || null
  };

  await producer.send({
    topic: 'pedido-criado',
    messages: [{ value: JSON.stringify(payload) }]
  });
}

module.exports = { publishOrderCreatedEvent };
