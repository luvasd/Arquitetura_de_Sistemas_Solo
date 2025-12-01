const express = require('express');
const router = express.Router();
const { confirmarPagamento, tiposPagamento } = require('../controllers/paymentController');

// POST confirmar pagamento
router.post('/confirmar', confirmarPagamento);
router.get('/types', tiposPagamento);

module.exports = router;
