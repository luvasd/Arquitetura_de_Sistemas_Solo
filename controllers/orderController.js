const axios = require('axios');

const API_PEDIDOS = 'http://api-pedidos:3004';
const API_USUARIOS = 'http://api-usuarios:3002';
const API_PRODUTOS = 'http://api-produtos:3001';
const API_PAGAMENTOS = 'http://api-pagamentos:3003';

// LISTAR PEDIDOS (proxy para api-pedidos)
const listarPedidos = async (req, res) => {
  try {
    const resp = await axios.get(`${API_PEDIDOS}/orders`);
    return res.json(resp.data);
  } catch (err) {
    return res.status(500).json({ erro: 'Erro ao listar pedidos', detalhe: err.message });
  }
};

// BUSCAR PEDIDO (proxy)
const buscarPedido = async (req, res) => {
  const { id } = req.params;
  try {
    const resp = await axios.get(`${API_PEDIDOS}/orders/${id}`);
    return res.json(resp.data);
  } catch (err) {
    if (err.response && err.response.status === 404) {
      return res.status(404).json({ erro: 'Pedido não encontrado' });
    }
    return res.status(500).json({ erro: 'Erro ao buscar pedido', detalhe: err.message });
  }
};

// CRIAR PEDIDO (encaminha para api-pedidos que já implementa validações e publicação Kafka)
const criarPedido = async (req, res) => {
  try {
    const resp = await axios.post(`${API_PEDIDOS}/orders`, req.body);
    return res.status(resp.status).json(resp.data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    return res.status(500).json({ erro: 'Erro ao criar pedido', detalhe: err.message });
  }
};

// CONFIRMAR PAGAMENTO (encaminha para api-pagamentos)
const confirmarPagamento = async (req, res) => {
  try {
    const resp = await axios.post(`${API_PAGAMENTOS}/payments/confirmar`, req.body);
    return res.status(resp.status).json(resp.data);
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    return res.status(500).json({ erro: 'Erro ao confirmar pagamento', detalhe: err.message });
  }
};

module.exports = {
  listarPedidos,
  buscarPedido,
  criarPedido,
  confirmarPagamento
};
