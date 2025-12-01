const express = require('express');
require('dotenv').config();
const mongoose = require('mongoose');

const paymentRoutes = require('./routes/paymentRoutes');
const { startPaymentConsumer } = require('./kafka/consumer');

const app = express();
app.use(express.json());

// -----------------------------
// CONEXÃO COM O MONGO
// -----------------------------
mongoose.connect(process.env.MONGO_URL, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
  .then(() => console.log("MongoDB conectado 🚀"))
  .catch(err => console.error("Erro ao conectar no MongoDB:", err));

// -----------------------------
// ROTAS
// -----------------------------
app.use('/payments', paymentRoutes);

// -----------------------------
// SERVIDOR
// -----------------------------
const PORT = process.env.PORT || 3003; // porta certa para pagamentos
app.listen(PORT, () => {
  console.log(`Serviço de Pagamentos rodando na porta ${PORT}`);
  // iniciar consumer Kafka
  startPaymentConsumer().catch(err => console.error('Erro ao iniciar consumer Kafka:', err.message));
});
