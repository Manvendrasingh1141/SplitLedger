# Build Plan: SplitLedger

## 1. Product Research

### How we studied Splitwise
We analyzed the core loops of the Splitwise application, focusing exclusively on the features that provide 90% of the value for friends and roommates: tracking shared expenses, calculating debts, and settling up.

### What we learned
- The value of Splitwise lies in its **Debt Simplification Algorithm**. Without it, a group of 5 people creates a chaotic web of transactions. With it, money flows optimally.
- Real-time transparency is key; users need to see balances update instantly when an expense is added.
- Not all splits are equal. Users require the flexibility to split by exact amounts, percentages, or equal parts.
- Multi-currency support is essential for international trips, requiring a unified base-currency conversion engine under the hood.

### Identified Workflows
1. **User Onboarding**: Register/Login and set a preferred home currency.
2. **Group Management**: Create groups, invite users by email, and accept/reject join requests (with admin approvals).
3. **Expense Logging**: Add expenses to a group, defining the payer, the total amount, the currency used, and the split distribution.
4. **Balance Viewing**: Visualizing net balances and seeing simplified "Who Owes Who" settlements.
5. **Settling Up**: Recording a payment to clear out a specific debt between two users.

### Product Assumptions
- We assumed users primarily interact within the context of "Groups" rather than individual 1-on-1 friend connections, simplifying the MVP architecture.
- We assumed static currency exchange rates for the MVP to prioritize core functionality over integrating live third-party financial APIs.
- We assumed a single group admin is sufficient for moderating membership requests.

## 2. Architecture

### Tech Stack
- **Frontend**: React 19, TypeScript, Vite, TailwindCSS
- **Backend**: Node.js, Express, TypeScript, Prisma ORM
- **Database**: PostgreSQL (hosted on Neon)

### Database Schema (High-Level)
- `User`: id, name, email, password, preferredCurrency
- `Group`: id, name, createdAt
- `GroupMember`: id, groupId, userId, isAdmin, joinedAt, leftAt
- `GroupJoinRequest`: id, groupId, userId, status
- `Expense`: id, groupId, paidById, amount, currency, amountInr, splitType, date
- `ExpenseSplit`: id, expenseId, userId, shareAmount
- `Settlement`: id, groupId, payerId, payeeId, amount, date
- `CurrencyRate`: id, fromCode, toCode, rate

### API Design
RESTful API principles were followed.
- `POST /api/auth/register`, `POST /api/auth/login`, `PATCH /api/auth/profile`
- `GET /api/groups`, `POST /api/groups`, `POST /api/groups/:id/join`
- `POST /api/groups/:id/expenses`, `GET /api/groups/:id/balances`
- `POST /api/groups/:id/settlements`

### Frontend Structure
A standard React SPA approach:
- `/src/pages`: Top-level route components (Dashboard, Groups, GroupDetail, Login, Register).
- `/src/components`: Reusable UI elements (BalanceGraph, AddExpenseModal, ProfileSettings).
- `/src/context` & `/src/hooks`: Global state (Auth, Notifications, WebSockets).

### Deployment Approach
- The backend is designed as a stateless Express server, easily deployable to platforms like Render, Heroku, or AWS Elastic Beanstalk.
- The frontend is a static Vite bundle, perfect for deployment on Vercel, Netlify, or AWS S3.
- PostgreSQL database is hosted globally on Neon.

## 3. AI Collaboration Process

### How the AI was Instructed
The process began with a macro-level instruction to clone Splitwise, followed by iterative, highly specific instructions targeting vertical slices of the app. 

### What questions the AI asked
- The AI consistently probed for edge-case handling: "What happens if a user adds an expense in a currency different from their profile?", "Should we check for duplicate member requests?"

### How the plan evolved
- Initially, the plan was just to record expenses in a single currency. Through collaboration, we realized multi-currency was vital for travel scenarios, evolving the database schema to store a base currency (`amountInr`) while keeping the original `currency` and `amount` for display.
- We added an admin-approval flow for joining groups to prevent unauthorized users from viewing private financial data.

### Maintaining Context
The AI maintained a strong mental model of the project by reading the Prisma schema and the `balanceEngine.ts` file before implementing any new features. When bugs occurred (e.g., duplicate group members), the AI wrote scripts to manually audit the database and ensure the state matched the expected context.

## 4. Tradeoffs

### What we simplified
- **Debt Simplification**: We implemented a greedy algorithm for debt minimization rather than a perfect bipartite matching algorithm. It works well for small groups but isn't mathematically optimal for complex webs.
- **Currency Rates**: We hardcoded static exchange rates seeded into the database rather than integrating a live API like OpenExchangeRates.

### What we hardcoded
- Base currency for the backend calculation engine is hardcoded to `INR`. All other currencies pivot around this base.

### What we avoided
- **1-on-1 non-group expenses**: To keep the MVP scoped to 3 days, all expenses must belong to a group.

### Improvements with more time
- Add picture receipts and PDF exports.
- Integrate Stripe/PayPal APIs to allow users to *actually* transfer money within the app, rather than just manually recording that a settlement happened.
- Implement live push notifications (PWA) instead of just in-app toast alerts.
