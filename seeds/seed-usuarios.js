// seeds/seed-usuarios.js
// Executar: node seeds/seed-usuarios.js
process.env.DATABASE_URL = process.env.USUARIOS_DATABASE_URL || 'postgresql://user:pass@usuarios-db:5432/usuarios';

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function seed() {
  const usuarios = [
    { id: 1, nome: 'Alice Silva', email: 'alice@example.com' },
    { id: 2, nome: 'Bruno Costa', email: 'bruno@example.com' },
    { id: 3, nome: 'Carla Souza', email: 'carla@example.com' }
  ];

  for (const u of usuarios) {
    try {
      await prisma.usuario.upsert({
        where: { id: u.id },
        update: { nome: u.nome, email: u.email },
        create: { id: u.id, nome: u.nome, email: u.email }
      });
      console.log(`Usuário criado/atualizado: ${u.nome} (id=${u.id})`);
    } catch (err) {
      console.error('Erro ao criar usuário', err.message);
    }
  }

  await prisma.$disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
