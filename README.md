# StockScout

A coffee shop inventory app built with Vue, Node.js, Express and MongoDB. Count supplies, find low stock, compare sample supplier quotes and record deliveries and sales across a catalog of **100 products**.

![StockScout showing the 17 low-stock products in the sample catalog](docs/inventory.png)

## Try a reorder

Start with **Coffee beans** in a fresh demo store. The target is 30 bags and there are two on the shelf.

1. Select **Reorder**, change the quantity to 10, review a supplier and confirm the order.
2. Return to **Stock** and open **Reorder** again. StockScout suggests 18 bags because 10 are already on the way.
3. In **My Orders**, mark the first order as received. The shelf count rises to 12 and the outstanding order clears.
4. Record a sale of two bags at $8.50 each. **Reports** shows $17 in sales and the stock count drops to 10.

![The order screen compares delivered totals from four sample suppliers for 18 bags of coffee](docs/compare.png)

## Run locally

Use Node.js 22 or newer and a running MongoDB instance. From the repository root, run these commands in a terminal.

```sh
npm ci
cp .env.example .env
npm start
```

In PowerShell, use `Copy-Item .env.example .env` for the second step. Open [localhost:3000](http://localhost:3000). The example uses a local MongoDB server. For Atlas, set `MONGODB_URI` in your local `.env`. The app creates the `procurement_copilot` database on first use.

## How saves work

- [Vue](public/vue-app.js) stores a working copy of the inventory, suggests order quantities and calculates sales totals. Bakery items default to a daily review and other products to a weekly review.
- [Express](app.js) serves the UI. On the first `GET /api/store`, it seeds the store from [products.json](products.json). Subsequent reads return the saved data.
- A `PUT /api/store` must include the current revision. MongoDB checks that revision and increments it in the same update. When two tabs submit the same revision, one succeeds and the other receives HTTP 409, reloads the store and asks the user to retry.

[server.js](server.js) connects to MongoDB and starts the local server. The app keeps one store in a single document so stock and order updates are atomic on a standalone MongoDB instance.

## Tests

Run `npm test` for the Vue template and API checks. To exercise simultaneous saves with a real MongoDB server, include a dedicated test connection.

```sh
MONGODB_TEST_URI=mongodb://127.0.0.1:27017 npm test
```

The database test creates and removes its own temporary collection in `stockscout_tests`. It skips automatically when the test URI is unset.

## Demo limits

Supplier prices and payments are simulated. Orders stay in the app. Sales deduct the inventory unit you select. The demo has a shared store with no server-side sign-in, so use sample data and run it locally. Shared deployment would require authentication, access controls and separate storage for growing order and sales histories.
