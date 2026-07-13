# ServiceHub — Server

> Multi-vendor appointment booking platform — Express + TypeScript API.

## Tech Stack

- **Express.js + TypeScript**
- **MongoDB** (native `mongodb` driver — no Mongoose)
- **Better Auth JWT bridge** (`jose` for JWKS verify)
- **Zod** — request payload validation
- **Cloudinary** — signed image upload

## Getting Started

```bash
npm install
cp .env.example .env
npm run dev
```

## Environment Variables

See `.env.example` for required variables.

## API

Base URL: `http://localhost:5000/api`

See the master blueprint for full route list.

## Related

- [ServiceHub Client](../servicehub-client) — Next.js 16 frontend
