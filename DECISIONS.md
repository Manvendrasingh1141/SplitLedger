# Architecture Decisions

## Balance Engine
- **Pure Function Approach**: The balance engine is written as a pure function `calculateBalances` that takes raw arrays (Members, Expenses, Settlements). This decouples logic from Prisma, making it highly testable.
- **Algorithm**: The algorithm calculates net balances, sorts debtors and creditors, and uses a greedy pairing mechanism (min of debtor vs creditor) to minimize total transactions.

## Audit Logging
- Since user data is sensitive (e.g. Meera leaving), we implemented a generic `AuditLog` table.
- A Prisma middleware could have been used, but explicit logging in the controller for `Expense` updates provides finer control over what is logged (e.g., specific split changes).

## Import Pipeline
- The import pipeline uses a functional step-by-step approach (`processImportRow`). This makes it easy to add or remove anomaly detectors.
- The pipeline processes entirely in memory, storing the results in `ImportSession` and `ImportRow` tables so the user can review before committing to the main `Expense` table.

## Frontend
- **Design System**: A custom color palette was strictly enforced via Tailwind CSS tokens.
- **Balance Graph**: SVGs were used to render the balance graph for precise control over node positioning, coloring, and edge generation.
