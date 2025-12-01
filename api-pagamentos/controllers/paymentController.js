const { PrismaClient } = require('@prisma/client');
const axios = require('axios');
const { sendPaymentNotification } = require('../rabbit'); // usa o rabbit.js
const { getCache, setCache } = require('../cache/redisClient');

const prisma = new PrismaClient();

// URLs dos microserviços dentro da rede do Docker
const PEDIDOS_SERVICE_URL = 'http://api-pedidos:3004';
const USUARIOS_SERVICE_URL = 'http://api-usuarios:3002';
const PRODUTOS_SERVICE_URL = 'http://api-produtos:3001';

// POST /payments/confirmar
const confirmarPagamento = async (req, res) => {
  const { pedidoId, valorPago, pagamentos } = req.body;

  if (!pedidoId) {
    return res.status(400).json({ erro: 'ID do pedido inválido' });
  }
  if (typeof valorPago !== 'number') {
    return res.status(400).json({ erro: 'Valor pago inválido' });
  }
  if (!Array.isArray(pagamentos) || pagamentos.length === 0) {
    return res.status(400).json({ erro: 'Pagamentos inválidos' });
  }

  try {
    // 1) Buscar pedido no microserviço de pedidos
    let pedido;
    try {
      const resPedido = await axios.get(
        `${PEDIDOS_SERVICE_URL}/orders/${pedidoId}`
      );
      pedido = resPedido.data;
    } catch (err) {
      return res.status(404).json({ erro: 'Pedido não encontrado' });
    }

    // 2) Registrar pagamentos no Postgres (Prisma)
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

    // 3) Se algum pagamento falhou, cancela o pedido
    const algumFalhou = pagamentos.some((p) => p.status === 'FALHA');
    if (algumFalhou) {
      try {
        await axios.patch(`${PEDIDOS_SERVICE_URL}/orders/${pedidoId}`, {
          status: 'CANCELADO',
        });
      } catch (err) {
        console.error(
          'Falha ao atualizar pedido para CANCELADO:',
          err.message
        );
      }

      return res
        .status(400)
        .json({ erro: 'Pagamento falhou. Pedido cancelado.' });
    }

    // 4) Verifica se o valor pago cobre o total
    if (valorPago < pedido.total) {
      return res.status(400).json({
        erro: `Valor insuficiente. Total do pedido: R$ ${Number(
          pedido.total
        ).toFixed(2)}, valor pago: R$ ${Number(valorPago).toFixed(2)}`,
      });
    }

    // 5) Atualizar status do pedido para PAGO no microserviço de pedidos
    try {
      await axios.patch(`${PEDIDOS_SERVICE_URL}/orders/${pedidoId}`, {
        status: 'PAGO',
      });
      pedido.status = 'PAGO';
    } catch (err) {
      console.error(
        'Falha ao atualizar status do pedido para PAGO:',
        err.message
      );
    }

    // 6) Buscar nome do cliente para notificação
    let nomeCliente = 'Cliente';
    try {
      if (pedido && pedido.usuarioId) {
        const respUsuario = await axios.get(
          `${USUARIOS_SERVICE_URL}/users/${pedido.usuarioId}`
        );
        if (respUsuario.data && respUsuario.data.nome) {
          nomeCliente = respUsuario.data.nome;
        }
      }
    } catch (err) {
      console.error(
        '⚠️ Não foi possível obter dados do usuário para notificação:',
        err.message
      );
    }

    // 7) Publicar evento de pagamento no RabbitMQ (producer)
    await sendPaymentNotification({ pedidoId, nomeCliente });

    // 8) Atualizar estoque dos produtos no microserviço de produtos
    if (Array.isArray(pedido.itens)) {
      for (const item of pedido.itens) {
        try {
          await axios.patch(
            `${PRODUTOS_SERVICE_URL}/products/${item.produtoId}/estoque`,
            {
              quantidade: item.quantidade,
            }
          );
        } catch (err) {
          console.error(
            `Erro ao atualizar estoque do produto ${item.produtoId}:`,
            err.message
          );
        }
      }
    }

    return res.json({
      mensagem: 'Pagamento confirmado e pedido atualizado para PAGO',
      pedido,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      erro: 'Erro ao confirmar pagamento',
      detalhe: error.message,
    });
  }
};

module.exports = { confirmarPagamento };

// GET /payments/types
const tiposPagamento = async (req, res) => {
  try {
    const cacheKey = 'payments:types';
    const cached = await getCache(cacheKey);
    if (cached) return res.json(cached);

    const tipos = [
      { id: 'CREDIT_CARD', nome: 'Cartão de Crédito' },
      { id: 'PIX', nome: 'PIX' },
      { id: 'BOLETO', nome: 'Boleto' }
    ];

    // cache 'infinito' -> sem TTL
    await setCache(cacheKey, tipos, null);
    return res.json(tipos);
  } catch (err) {
    return res.status(500).json({ erro: 'Erro ao obter tipos de pagamento', detalhe: err.message });
  }
};

module.exports = { confirmarPagamento, tiposPagamento };
