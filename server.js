import express from 'express';
import { MongoClient } from 'mongodb';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// One document makes each inventory/order update atomic, even on local MongoDB.
// Revision checking prevents two open tabs from overwriting one another.
const app = express();
const root = fileURLToPath(new URL('.', import.meta.url));
const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const stores = client.db('procurement_copilot').collection('stores');
const catalog = JSON.parse(await readFile(new URL('./products.json', import.meta.url)));
app.use(express.json({ limit: '2mb' }));
app.get('/vue.js', (req, res) => res.sendFile(root + 'node_modules/vue/dist/vue.global.prod.js'));
app.use(express.static(root + 'public'));
const route = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

app.get('/api/store', route(async (req, res) => {
  await stores.updateOne({ _id: 'demo' }, { $setOnInsert: {
    revision: 0, items: catalog, orders: [], sales: [], profile: {}, messages: []
  } }, { upsert: true });
  res.json(await stores.findOne({ _id: 'demo' }));
}));

app.put('/api/store', route(async (req, res) => {
  const { revision, items, orders, sales, profile, messages } = req.body;
  const validNumber = n => Number.isFinite(n) && n >= 0 && n <= 1000000;
  if (!Number.isInteger(revision) || !Array.isArray(items) || items.length > 500 ||
      !items.every(p => typeof p.name === 'string' && p.name.trim() &&
        [p.shelf, p.alert, p.target, p.price].every(validNumber)) ||
      !Array.isArray(orders) || !Array.isArray(sales) || !Array.isArray(messages) ||
      !profile || typeof profile !== 'object' || Array.isArray(profile)) {
    return res.status(400).json({ error: 'Invalid store data.' });
  }
  const updated = await stores.findOneAndUpdate(
    { _id: 'demo', revision },
    { $set: { items, orders, sales, profile, messages }, $inc: { revision: 1 } },
    { returnDocument: 'after' }
  );
  if (!updated) return res.status(409).json({ error: 'Another update was saved. Latest data loaded. Please repeat your change.' });
  res.json(updated);
}));
app.use((error, req, res, next) => {
  console.error(error.message);
  res.status(500).json({ error: 'Could not save or load the store.' });
});
app.listen(process.env.PORT || 3000, '127.0.0.1', () => console.log('Open http://localhost:' + (process.env.PORT || 3000)));
