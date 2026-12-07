# Procurement Copilot — Vue and Express edition

This edition reuses the original Demo site's base CSS, workspace CSS and product catalog. Vue renders the inventory, catalog, counting, supplier comparison, order review, receiving, profile and reporting screens. Express saves the shared store in MongoDB. The sales page records simulated sales and deducts inventory.

## Run locally

1. Install Node.js 22 or newer and start MongoDB Community, or obtain an Atlas connection string.
2. Open this folder in a terminal.
3. Set MONGODB_URI in .env. The default connects to MongoDB Community on your computer.
4. Run `npm install`.
5. Run `npm start`.
6. Open http://localhost:3000.

This version saves inventory and orders atomically in one MongoDB document and works with a standalone local MongoDB server. It creates the procurement_copilot database automatically. Revision checks reject stale updates from other tabs.

## Source guide

- server.js serves the application, seeds MongoDB, validates store updates and checks revisions.
- products.json contains the original sample catalog.
- public/index.html contains readable Vue templates for each screen.
- public/vue-app.js contains state, filters and actions.
- public/base.css and public/workspace.css preserve the original visual styling.
- The catalog, profile and reports HTML entry points retain the original URLs.

## Demo boundaries

The original stock layout, visual styling and catalog are retained. The reports screen is expanded for sales. This is a shared local classroom workspace. The original browser-only account login has not been migrated to server authentication. Run it locally as configured. Separate user accounts and permissions need implementation before shared deployment.

Supplier quotes are sample USD values. Orders are stored internally and are not transmitted to vendors. The original exchange-rate request has been replaced with consistent sample USD quotes. Sales use the inventory ordering unit and an explicitly entered selling price. There is no payment processing, refunds or ingredient recipe deduction.

The single store document is suitable for a classroom demo. A production implementation should use separate collections, authenticated API operations and bounded report queries.

## Manual acceptance checks

- Search a product and apply the low-stock and due-review filters.
- Save a physical count and check the suggested order quantity.
- Confirm a sample order and receive it. Confirm stock increases once.
- Open catalog details, select a size and reload to check persistence.
- Record a sale and verify stock decreases and reports increase.
- Try a sale larger than available stock and verify it is rejected.
- Change profile and theme, save and reload.
- Open two tabs and try saving from a stale tab. Confirm a conflict message appears.

JavaScript syntax was checked during preparation. A MongoDB-backed end-to-end run and visual browser comparison still need verification.
