const { createClient } = require('redis');

const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';

const client = createClient({ url: REDIS_URL });
client.on('error', (err) => console.error('Redis Client Error', err));
(async () => {
  try {
    await client.connect();
    console.log('[api-pagamentos] Conectado ao Redis');
  } catch (err) {
    console.error('[api-pagamentos] Falha ao conectar no Redis', err.message);
  }
})();

const getCache = async (key) => {
  const data = await client.get(key);
  return data ? JSON.parse(data) : null;
};

const setCache = async (key, value, ttlSeconds) => {
  const str = JSON.stringify(value);
  if (ttlSeconds) {
    await client.setEx(key, ttlSeconds, str);
  } else {
    await client.set(key, str);
  }
};

const delCache = async (key) => {
  await client.del(key);
};

module.exports = { getCache, setCache, delCache, client };
