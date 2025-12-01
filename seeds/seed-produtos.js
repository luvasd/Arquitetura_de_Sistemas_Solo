// seeds/seed-produtos.js
// Executar: node seeds/seed-produtos.js
process.env.DATABASE_URL = process.env.PRODUTOS_DATABASE_URL || 'postgresql://user:pass@produtos-db:5432/produtos';

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seed() {
  const produtos = [
    { id: 1, nome: 'Camiseta Azul', preco: 49.9, estoque: 100 },
    { id: 2, nome: 'Tênis Esportivo', preco: 199.9, estoque: 50 },
    { id: 3, nome: 'Caneca Personalizada', preco: 29.9, estoque: 200 }
  ];

  for (const p of produtos) {
    try {
      await prisma.produto.upsert({
        where: { id: p.id },
        update: { nome: p.nome, preco: p.preco, estoque: p.estoque },
        create: { id: p.id, nome: p.nome, preco: p.preco, estoque: p.estoque }
      });
      console.log(`Produto criado/atualizado: ${p.nome} (id=${p.id})`);
    } catch (err) {
      console.error('Erro ao criar produto', err.message);
    }
  }

  await prisma.$disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
