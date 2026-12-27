# RobertJShop

An online marketplace that brings multiple clothing shops into one storefront. Customers shop with one cart and one checkout, and each shop manages its own products, stock and orders.

[![Live site](https://img.shields.io/badge/Live_site-robertjshop.store-0A5C44?style=for-the-badge)](https://robertjshop.store)

![RobertJShop storefront](docs/screenshots/storefront.png)

## The problem

The shops ran separately. Customers couldn't buy from more than one shop in a single order, stock was updated in several places, and there was no single view of orders and sales.

## Features

**Customers**

- Browse and search products from every shop
- Add items from different shops to one cart
- Pay with Cash on Delivery, or GCash, Maya and card through Xendit (test mode)
- Track, cancel and return orders
- Answer a few questions to find in-stock matches (rule-based, not AI)

**Shop owners**

- Manage their own products, sizes, colors and stock
- Process orders and view sales and inventory reports

**Administrators**

- Manage users, shops, categories, products and inventory
- Review payments and reports across every shop

![Guided product finder](docs/screenshots/product-finder.png)

## Tech stack

| Part | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | Next.js Server Actions, Zod validation |
| Database and login | Supabase (PostgreSQL, Auth, Storage) |
| Payments | Xendit, in test mode |
| Email | Resend |
| Hosting and automation | Vercel, GitHub Actions |

## Technical highlights

- **Access control in the database.** PostgreSQL Row-Level Security limits each shop owner to their own shop's data, with role checks in the app on top.
- **Safe checkout.** Stock is reduced and the order is created in one database transaction.
- **Automatic payment updates.** Xendit webhooks confirm payments, and a scheduled job checks for any that were missed.
- **Automated tests.** Unit tests cover returns, refunds, product variants, reports and emails.

## Run it locally

You need Node.js 20.9 or newer and a Supabase project.

```bash
git clone https://github.com/Manuel00216/RobertJ-OnlineShop.git
cd RobertJ-OnlineShop
npm install
cp .env.example .env.local   # add your Supabase URL and anon key
npm run dev
```

Set up the database with the files in `supabase/migrations`, then open http://localhost:3000.

| Command | What it does |
|---|---|
| `npm run build` | Creates a production build |
| `npm run lint` | Checks code style |
| `npm run typecheck` | Checks TypeScript types |
| `npm run test:unit` | Runs the unit tests |

## Documentation

- [Project guide](docs/PROJECT-GUIDE.md): scope, roles, roadmap and status
- [Architecture](ARCHITECTURE.md): system design, database and security
- [Modules](MODULES.md) and [decisions](DECISIONS.md): what exists and why
- [Contributing](CONTRIBUTING.md) and [security](SECURITY.md)

## Developer

Built by **Manuel Brillantes**, full-stack web developer.
[Portfolio](https://manuel-brillantes.vercel.app) · [LinkedIn](https://www.linkedin.com/in/manuelbrillantes) · [Email](mailto:manuelbrillantes00@gmail.com)
