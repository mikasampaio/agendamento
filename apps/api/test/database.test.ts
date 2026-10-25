import 'dotenv/config';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { validateConfiguration } from '../src/config/configuration';

test('PostgreSQL aceita conexão e executa consulta real', async () => {
  const client = new pg.Client({
    connectionString: validateConfiguration(process.env).database.url,
    connectionTimeoutMillis: 5000,
  });
  try {
    await client.connect();
    const result = await client.query('SELECT 1::integer AS value');
    assert.equal(result.rows[0].value, 1);
  } finally {
    await client.end();
  }
});
