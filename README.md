# SplitLedger

A premium shared expenses web application built to help flatmates track expenses clearly and settle debts efficiently without the mess of spreadsheets.

## Architecture

- **Frontend**: React 18 + Vite + TypeScript + TailwindCSS v3
- **Backend**: Node.js 20 + Express + TypeScript
- **ORM**: Prisma
- **Database**: PostgreSQL
- **Auth**: Custom JWT (Access Token) + bcrypt

## Setup Instructions

### Prerequisites
- Node.js 20+
- PostgreSQL
- npm

### 1. Clone & Install
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Environment Variables
Create a `.env` file in the `backend` directory:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/splitledger"
JWT_SECRET="your_super_secret_jwt_key"
PORT=3001
```

Create a `.env` file in the `frontend` directory:
```env
VITE_API_URL="http://localhost:3001/api"
```

### 3. Database Migration & Seeding
```bash
cd backend
npx prisma migrate dev --name init
npm run seed
```

### 4. Run Development Servers
```bash
# Backend
cd backend
npm run dev

# Frontend
cd frontend
npm run dev
```

## Deployment Guide
- **Frontend (Vercel)**: Import the `frontend` directory in Vercel. Build command: `npm run build`, Output directory: `dist`.
- **Backend (Railway)**: Connect GitHub repo to Railway, set Root Directory to `backend`, add `DATABASE_URL` and `JWT_SECRET` as environment variables.
- **Database (Neon)**: Set up a Neon PostgreSQL project and provide the connection string to Railway.

## AI Tools Used
This project was generated using an autonomous AI agent utilizing standard React, Node, Express, and Prisma best practices.
