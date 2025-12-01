#!/usr/bin/env bash
# Script com exemplos curl via Kong (proxy em http://localhost:8000)

KONG=http://localhost:8000

echo "GET /products"
curl -s "$KONG/products" | jq '.' || curl -s "$KONG/products"

echo "\nGET /products/:id (substitua <ID>)"
echo "curl -s \"$KONG/products/<ID>\""

echo "\nPOST /products (criar)"
cat <<EOF | curl -s -X POST "$KONG/products" -H 'Content-Type: application/json' -d @-
{
  "nome": "Produto Demo",
  "preco": 49.9,
  "estoque": 10
}
EOF

echo "\nGET /users/:id"
echo "curl -s \"$KONG/users/<ID>\""

echo "\nPOST /users (criar)"
cat <<EOF | curl -s -X POST "$KONG/users" -H 'Content-Type: application/json' -d @-
{
  "nome": "Fulano",
  "email": "fulano@example.com"
}
EOF

echo "\nPOST /orders (criar pedido)"
cat <<EOF | curl -s -X POST "$KONG/orders" -H 'Content-Type: application/json' -d @-
{
  "usuarioId": "1",
  "itens": [
    { "produtoId": "1", "quantidade": 1 }
  ],
  "pagamento": { "metodo": "PIX" }
}
EOF

echo "\nGET /orders/:id"
echo "curl -s \"$KONG/orders/<ID>\""

echo "\nPOST /payments/confirmar"
cat <<EOF | curl -s -X POST "$KONG/payments/confirmar" -H 'Content-Type: application/json' -d @-
{
  "pedidoId": "<PEDIDO_ID>",
  "valorPago": 49.9,
  "pagamentos": [
    { "metodo": "PIX", "valor": 49.9, "status": "SUCESSO" }
  ]
}
EOF

echo "\nGET /payments/types"
curl -s "$KONG/payments/types" | jq '.' || curl -s "$KONG/payments/types"

echo "\nFim do script. Substitua <ID> e <PEDIDO_ID> pelos IDs reais retornados nas respostas."