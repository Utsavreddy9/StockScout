import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { createApp } from '../app.js';

async function start(t, collection) {
  const server = createApp(collection).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api/store';
  return {
    read: () => fetch(url).then(r => r.json()),
    save: data => fetch(url, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
  };
}

test('reject invalid counts and missing product data before any write', async t => {
  const api = await start(t, {});
  const store = { revision: 0, orders: [], sales: [], messages: [], profile: {} };
  for (const item of [null, {}, { name: 'Beans', shelf: -1, alert: 5, target: 30, price: 4 }]) {
    const response = await api.save({ ...store, items: [item] });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /Invalid store data/);
  }
});

test('seed the catalog once and return a conflict on a stale save', async t => {
  const updates = [];
  const api = await start(t, {
    async updateOne(filter, update, options) {
      assert.deepEqual(filter, { _id: 'demo' });
      assert.ok(options.upsert);
      updates.push(update);
    },
    async findOne() { return updates[0].$setOnInsert; },
    async findOneAndUpdate(filter, update, options) {
      assert.deepEqual(filter, { _id: 'demo', revision: 0 });
      assert.deepEqual(update.$inc, { revision: 1 });
      assert.equal(options.returnDocument, 'after');
      return null;
    }
  });
  const store = await api.read();
  assert.equal(store.items.length, 100);
  assert.equal(store.revision, 0);
  assert.equal((await api.save(store)).status, 409);
});

test('MongoDB accepts one of two simultaneous writes and preserves the winner', {
  skip: !process.env.MONGODB_TEST_URI && 'Set MONGODB_TEST_URI for the database test'
}, async t => {
  const client = new MongoClient(process.env.MONGODB_TEST_URI);
  await client.connect();
  // The test only writes to its own temporary collection, never the demo store.
  const collection = client.db('stockscout_tests').collection('store_' + randomUUID());
  t.after(async () => {
    try { await collection.drop(); } finally { await client.close(); }
  });
  const api = await start(t, collection);
  const original = await api.read();
  const proposals = [3, 7].map(shelf => {
    const copy = structuredClone(original);
    copy.items[0].shelf = shelf;
    return copy;
  });
  const results = await Promise.all(proposals.map(api.save));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const winner = results.findIndex(r => r.ok);
  const stored = await api.read();
  assert.equal(stored.revision, original.revision + 1);
  assert.equal(stored.items[0].shelf, proposals[winner].items[0].shelf);
  assert.deepEqual(stored, await results[winner].json());
});
