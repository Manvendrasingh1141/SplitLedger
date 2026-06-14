# SplitLedger (Expense Manager)

A full-stack, modern Splitwise clone built as a 3-day MVP. This application allows users to create groups, add expenses with flexible split logic (equally, by percentage, or by exact shares), and manage real-time settlements across multiple currencies.

## Technology Stack
- **Frontend**: React 19, TypeScript, Vite, TailwindCSS v4, React Router, Axios, Date-fns, React Hot Toast
- **Backend**: Node.js, Express, TypeScript, Prisma ORM
- **Database**: PostgreSQL (Neon Serverless)
- **Real-time**: Socket.io (for live notifications)

## Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- A PostgreSQL connection string

## Setup Instructions

### 1. Database Setup
1. Create a PostgreSQL database (e.g., using Neon or Supabase).
2. Obtain your connection string.

### 2. Backend Setup
1. Open a terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up the environment variables. Create a `.env` file in the `backend` directory:
   ```env
   DATABASE_URL="your-postgresql-connection-string"
   JWT_SECRET="your-super-secret-key"
   PORT=3001
   ```
4. Push the Prisma schema to your database:
   ```bash
   npx prisma db push
   ```
5. Start the backend development server:
   ```bash
   npm run dev
   ```
   The backend should now be running on `http://localhost:3001`.

### 3. Frontend Setup
1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. The frontend is configured to proxy API requests to `http://localhost:3001` via `vite.config.ts`.
4. Start the frontend development server:
   ```bash
   npm run dev
   ```
5. Open your browser and visit `http://localhost:5175`.

## AI Collaboration & Tools Used
This project was built entirely through collaborative pair-programming with **Google Antigravity (DeepMind)**. The AI agent served as the primary engineer, taking high-level product workflows and architectural instructions from the user to independently design the database schema, construct the backend APIs, style the frontend UX using Tailwind, and implement complex debt-simplification algorithms.
