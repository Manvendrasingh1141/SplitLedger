# AI_CONTEXT.md

## 1. Product Understanding
**Goal**: Build a functional, 3-day MVP of Splitwise (named SplitLedger), designed to simplify shared expenses for groups (like roommates or travel buddies).
**Core Value Proposition**: Minimizing the number of transactions required to settle debts within a group using a debt-simplification algorithm.

## 2. Product Scope
### In Scope
- **User Accounts**: JWT-based Authentication (Login, Register), User Profile (Preferred Currency).
- **Group Management**: Create groups, search groups, request to join, admin approval/rejection workflows.
- **Expense Tracking**: Add expenses to a group. Define total amount, currency used, payer, and split logic (Equal, Percentage, Exact Shares).
- **Multi-Currency Support**: Users can record expenses in USD/EUR/GBP/INR and view their net balances converted automatically to their profile's preferred currency.
- **Debt Simplification**: An algorithmic engine that calculates the minimum number of settlements required to clear all group debts.
- **Settlements**: Manually recording payments to clear debts.
- **Real-time Notifications**: Socket.io integration to notify users instantly when added to a group or when a join request is approved.

### Out of Scope
- Direct payment gateway integration (Stripe/PayPal).
- Receipt scanning (OCR).
- 1-on-1 friend connections outside of groups.

## 3. Implementation Decisions & Engineering Requirements
- **Monorepo Structure**: Separate `frontend` and `backend` folders for clean separation of concerns.
- **Balance Engine**: Instead of calculating balances on every database write, the backend dynamically calculates balances on the fly via `GET /api/groups/:id/balances` using `balanceEngine.ts`. This ensures no desynchronization between expense records and ledger state.
- **Base Currency Normalization**: To handle multi-currency math, all expenses are immediately converted and stored in a base currency (`amountInr`) at the time of creation.

## 4. Tech Stack
- **Frontend**: React 19, TypeScript, Vite, TailwindCSS v4, `react-router-dom`, `axios`, `react-hot-toast`, `socket.io-client`, `date-fns`.
- **Backend**: Node.js, Express, TypeScript, `prisma`, `jsonwebtoken`, `bcrypt`, `socket.io`, `cors`.
- **Database**: PostgreSQL (Serverless via Neon).

## 5. Database Schema (Prisma)
```prisma
model User {
  id                String             @id @default(uuid())
  email             String             @unique
  password          String
  name              String
  preferredCurrency String             @default("INR")
  groupMembers      GroupMember[]
  expensesPaid      Expense[]          @relation("PaidBy")
  expenseSplits     ExpenseSplit[]
  settlementsPaid   Settlement[]       @relation("SettlementPayer")
  settlementsRcvd   Settlement[]       @relation("SettlementPayee")
  notifications     Notification[]
  joinRequests      GroupJoinRequest[]
  auditLogs         AuditLog[]
}

model Group {
  id           String             @id @default(uuid())
  name         String             @unique
  createdAt    DateTime           @default(now())
  members      GroupMember[]
  expenses     Expense[]
  settlements  Settlement[]
  joinRequests GroupJoinRequest[]
}

model GroupMember {
  id       String    @id @default(uuid())
  group    Group     @relation(fields: [groupId], references: [id])
  groupId  String
  user     User      @relation(fields: [userId], references: [id])
  userId   String
  isAdmin  Boolean   @default(false)
  joinedAt DateTime  @default(now())
  leftAt   DateTime?
}

model Expense {
  id          String         @id @default(uuid())
  group       Group          @relation(fields: [groupId], references: [id])
  groupId     String
  paidBy      User           @relation("PaidBy", fields: [paidById], references: [id])
  paidById    String
  amount      Decimal
  currency    String         @default("INR")
  amountInr   Decimal
  description String
  date        DateTime
  splitType   String
  splits      ExpenseSplit[]
}

model ExpenseSplit {
  id          String  @id @default(uuid())
  expense     Expense @relation(fields: [expenseId], references: [id], onDelete: Cascade)
  expenseId   String
  user        User    @relation(fields: [userId], references: [id])
  userId      String
  shareAmount Decimal
  sharePct    Decimal?
  shareUnits  Int?
}

model Settlement {
  id      String   @id @default(uuid())
  group   Group    @relation(fields: [groupId], references: [id])
  groupId String
  payer   User     @relation("SettlementPayer", fields: [payerId], references: [id])
  payerId String
  payee   User     @relation("SettlementPayee", fields: [payeeId], references: [id])
  payeeId String
  amount  Decimal
  date    DateTime @default(now())
  note    String?
}

model CurrencyRate {
  id         String   @id @default(uuid())
  fromCode   String
  toCode     String
  rate       Decimal
  recordedAt DateTime @default(now())
}
```

## 6. API Design
- `POST /api/auth/register` & `POST /api/auth/login`: Issue JWT.
- `PATCH /api/auth/profile`: Update `preferredCurrency`.
- `GET /api/groups`: Fetch user's groups.
- `POST /api/groups`: Create new group (creator becomes admin).
- `GET /api/groups/search`: Search groups by name.
- `POST /api/groups/:id/join`: Send join request.
- `POST /api/groups/:id/requests/:reqId/approve`: Admin approve.
- `POST /api/groups/:id/expenses`: Create expense, passing `splits` array. Backend converts foreign currency to `INR`.
- `GET /api/groups/:id/balances`: Triggers `balanceEngine`. Converts resulting `memberBalances` and `settlements` arrays into the user's `preferredCurrency` before sending response.
- `POST /api/groups/:id/settlements`: Records a settlement. Frontend must pass the `baseAmount` (INR equivalent) which was attached to the balance response.

## 7. Frontend Architecture
- **Pages**:
  - `Dashboard`: Aggregates total owed/owing across all groups and lists recent expenses.
  - `Groups`: List of groups, search functionality, create group.
  - `GroupDetail`: Tabs for Expenses, Balances, Members, Settlements, Requests.
- **Components**:
  - `BalanceGraph`: An SVG-based dynamic graph mapping nodes (users) and directed edges (debts) calculated by the backend engine.
  - `AddExpenseModal`: Handles complex state for split logic (Equal, Exact, Percentage).
- **Context**: 
  - `AuthContext`: JWT management.
  - `SocketContext`: Maintains live WebSocket connection.

## 8. Deployment Plan
- **Database**: Remote Postgres (Neon).
- **Backend**: Can be hosted on Railway, Render, or Heroku.
- **Frontend**: Can be built via `npm run build` and hosted on Vercel or Netlify.

## 9. Trade-offs
- **Live Currency Rates**: Instead of calling a real-time exchange API (which introduces latency and requires API keys), static rates were seeded into the `CurrencyRate` table.
- **Soft Deletes vs Hard Deletes**: Group members are not hard-deleted; their `leftAt` timestamp is set to preserve historical expense ledger integrity.

## 10. Changes Made During Implementation
- **Duplicate Members Bug**: Initially, if a user's join request was approved twice or they were added via email while a request was pending, duplicate rows were created in `GroupMember`. We fixed this by introducing a strict validation check in `POST /api/groups/:id/requests/:reqId/approve` and running a cleanup script `clean.ts`.
- **Currency Split Bug**: When adding foreign currency expenses, the `amountInr` was converted, but the individual `splits.shareAmount` was not converted to the base currency. This broke the balance engine because `sum(splits)` didn't match the `totalAmount`. We fixed this in `expenses.ts` by applying the exchange rate multiplier to the `shareAmount` directly before insertion.
- **Date Matching Bug**: The balance engine checked if `joinedAt <= expense.date`. Since date-pickers often output `00:00:00Z` times, joining a group in the afternoon caused the engine to ignore expenses logged for that same day. We updated the logic to ensure splits are honored as long as the user hasn't actively left the group prior to the expense.

## 11. Prompts and AI Responses
*The user prompted the AI to reverse-engineer Splitwise. The AI asked clarifying questions regarding scope (e.g., "Do we need multi-currency?", "Should we support receipt scanning?"). The user requested multi-currency and real-time sockets. The AI generated a data model, which was refined iteratively. During bug fixing (e.g., the missing settlements UI), the AI autonomously queried the database using `debug_group.ts` to identify the root cause (Date-Time mismatch) rather than making blind assumptions.*

## 12. Known Limitations
- Deleting an expense currently requires complex audit-logging (and approval if a specific user "Meera" is involved) per previous scope requirements, which complicates standard CRUD operations.
- The SVG `BalanceGraph` uses fixed math for node positioning. If a group exceeds 15 members, the text and nodes might overlap visually without responsive scaling.
