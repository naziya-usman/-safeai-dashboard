const express = require('express');
const { loadUsageData, DEFAULT_DATA_PATH } = require('./usage');

const PORT = Number(process.env.PORT) || 4000;
const app = express();

let payload;

try {
  payload = loadUsageData();
} catch (error) {
  console.error(`[api] ${error.message}`);
  process.exit(1);
}

app.get('/api/usage', (request, response) => {
  response.json(payload);
});

app.use((request, response) => {
  response.status(404).json({ error: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`[api] SafeAI usage API listening on http://localhost:${PORT}`);
  console.log(`[api] Source: ${DEFAULT_DATA_PATH}`);
  console.log(
    `[api] Serving ${payload.cleaning.cleanRecords} cleaned records ` +
      `(${payload.cleaning.rawRecords} raw) across ` +
      `${payload.summary.serviceCount} services`
  );
});
