import { MongoClient } from 'mongodb';
import { createApp } from './app.js';

if (!process.env.MONGODB_URI) {
  throw new Error('Set MONGODB_URI in .env using .env.example as a starting point.');
}

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const stores = client.db('procurement_copilot').collection('stores');
const port = Number(process.env.PORT || 3000);
createApp(stores).listen(port, '127.0.0.1', () => console.log('Open http://localhost:' + port));
