// seeds/seed-pedidos-e-pagamentos.js
// Executar: node seeds/seed-pedidos-e-pagamentos.js
// Cria pedidos no MongoDB e publica eventos no Kafka; também registra pagamentos no Postgres (pagamentos)

const mongoose = require('mongoose');
const { Kafka } = require('kafkajs');

process.env.MONGO_URL = process.env.MONGO_URL || 'mongodb://pedidos-db:27017/pedidos';
process.env.KAFKA_BROKER = process.env.KAFKA_BROKER || 'kafka:9092';
process.env.DATABASE_URL = process.env.PAGAMENTOS_DATABASE_URL || 'postgresql://user:pass@pagamentos-db:5432/pagamentos';

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await mongoose.connect(process.env.MONGO_URL, { useNewUrlParser: true, useUnifiedTopology: true });
  const Pedido = require('../api-pedidos/models/Order');

  const kafka = new Kafka({ clientId: 'seed-script', brokers: [process.env.KAFKA_BROKER] });
  const producer = kafka.producer();
  await producer.connect();

  // Exemplos de pedidos usando IDs conhecidos dos seeds anteriores
  const pedidos = [
    {
      usuarioId: 1,
      usuarioSnapshot: { nome: 'Alice Silva', email: 'alice@example.com' },
      itens: [
        { produtoId: 1, quantidade: 2, produtoSnapshot: { nome: 'Camiseta Azul', preco: 49.9 } },
        { produtoId: 3, quantidade: 1, produtoSnapshot: { nome: 'Caneca Personalizada', preco: 29.9 } }
      ]
    },
    {
      usuarioId: 2,
      usuarioSnapshot: { nome: 'Bruno Costa', email: 'bruno@example.com' },
      itens: [
        { produtoId: 2, quantidade: 1, produtoSnapshot: { nome: 'Tênis Esportivo', preco: 199.9 } }
      ]
    }
  ];

  for (const p of pedidos) {
    p.total = p.itens.reduce((acc, i) => acc + i.quantidade * i.produtoSnapshot.preco, 0);
    const novoPedido = new Pedido({ ...p });
    await novoPedido.save();
    console.log('Pedido criado no Mongo:', novoPedido._id);

    // Publicar evento pedido-criado no Kafka
    const event = {
      pedidoId: String(novoPedido._id),
      usuarioId: novoPedido.usuarioId,
      status: novoPedido.status,
      total: novoPedido.total,
      itens: novoPedido.itens,
      pagamento: {
        metodo: 'CREDITO',
        valor: novoPedido.total,
        status: 'PENDENTE'
      }
    };

    await producer.send({ topic: 'pedido-criado', messages: [{ value: JSON.stringify(event) }] });
    console.log('Evento publicado no Kafka para pedido:', novoPedido._id);

    // Registrar pagamento inicial no Postgres (pagamentos)
    try {
      await prisma.pagamento.create({ data: { pedidoId: String(novoPedido._id), metodo: 'CREDITO', valor: novoPedido.total, status: 'PENDENTE' } });
      console.log('Pagamento criado no Postgres para pedido:', novoPedido._id);
    } catch (err) {
      console.error('Erro ao criar pagamento no Postgres:', err.message);
    }
  }

  await producer.disconnect();
  await mongoose.disconnect();
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
