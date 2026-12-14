# SpazaShop (SpazaStock)

A mobile-first stock and sales manager for a small South African spaza shop. Its main workflow is recording multiple goods received or dispatched in one validated batch, previewing the changes, and applying them together so the stock totals and movement history stay aligned.

This app is a working project build. It does not claim that a real shop already uses it.

## Run the app

Open the app's Preview in Replit. The managed web workflow starts the app with the correct preview path and port.

For a local workspace checkout, install with pnpm and start the Vite app with the required environment:

```sh
pnpm install
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/spazashop run dev
```

To check TypeScript:

```sh
pnpm --filter @workspace/spazashop run typecheck
```

## Data modes

### Demo mode

When `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing, SpazaShop starts in **local demo mode**. It seeds realistic example products and activity, marks the data as demo, and saves edits in this browser's local storage. Demo data is not real shop information and does not sync to other devices.

### Supabase mode

To use a shared database, configure both of these values for Preview and Deployment:

```text
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-Supabase-publishable-or-anon-key>
```

Copy the project URL and publishable (or legacy anon) key from your Supabase project settings. These values are intentionally used in the browser; the database is protected by Supabase Auth and row-level security. **Never use a service-role key in this app or any `VITE_` variable.**

Then:

1. In Supabase, enable email/password authentication.
2. Open the Supabase SQL Editor and run [`supabase/schema.sql`](supabase/schema.sql).
3. Add the Supabase URL and anon/publishable key to the app's environment for both Preview and Deployment, then restart the web workflow.
4. In Supabase Authentication URL settings, allow the app's current Preview URL and, after publishing, its published URL for sign-in confirmation redirects.
5. Create an account or sign in from SpazaShop. Each account only sees its own products, sales, and stock history.

New Supabase accounts start empty. Demo data is not uploaded automatically. Local demo data remains in the browser and is separate from Supabase accounts.

## What it does

- Dashboard: product count, stock units, low-stock count, recent movements, and stock value where cost prices exist.
- Inventory: add, edit, search, filter, and delete products. Stock changes are recorded through movements rather than edited on the product form.
- Bulk movements: choose received or dispatched, select existing products or add a new product, enter quantities, validate the whole batch, review it, then apply it as one operation.
- Movement history: audit log with date, type, product name, quantity, and optional note.
- Sales: record a sale containing multiple products, deduct stock, and see today's sales total and activity.
- Reports: export product, movement, and sales data as CSV files.
- Currency: rand values use `en-ZA` formatting.

## Stock and transaction safety

The app validates every batch before changing any stock. A dispatch or sale cannot take a product below zero. In local mode, one complete new state is saved only after the batch passes validation. In Supabase mode, the database functions `apply_stock_movement_batch` and `record_sale` lock and validate all affected products before writing stock, movements, or sale rows. Each function call runs in a single PostgreSQL transaction; failures do not leave partial batches.

The Supabase schema restricts data by the signed-in owner's `auth.uid()`. Product stock is not granted as a directly editable client column; stock adjustments must use the database functions. Movement and sale-line records keep product-name snapshots so history remains readable if a product is deleted.

## Deployment

1. Open the SpazaShop artifact's publishing controls in Replit.
2. If using Supabase, configure the two `VITE_SUPABASE_*` values in the Deployment environment before publishing.
3. Publish the app and add its resulting URL to the Supabase Authentication URL allowlist.
4. Open the published URL and confirm the selected data mode is shown. Test with demo data first, or sign in to the configured Supabase project.

The published website can use local demo mode without Supabase, but local browser data does not sync between users or devices. Use Supabase and a signed-in account for shared persistent shop data.
