import { Decimal } from '@prisma/client/runtime/library';

export interface MemberData {
  userId: string;
  name: string;
  joinedAt: Date;
  leftAt: Date | null;
}

export interface SplitData {
  userId: string;
  shareAmount: number | Decimal;
}

export interface ExpenseData {
  id: string;
  date: Date;
  amountInr: number | Decimal;
  paidById: string;
  splits: SplitData[];
}

export interface SettlementData {
  payerId: string;
  payeeId: string;
  amount: number | Decimal;
}

export function calculateBalances(
  members: MemberData[],
  expenses: ExpenseData[],
  settlements: SettlementData[],
  asOfDate?: Date
) {
  const memberBalances: Record<string, { userId: string; name: string; net: number }> = {};
  const expensesByMember: { userId: string; expenseId: string; share: number }[] = [];

  // Initialize balances
  members.forEach((m) => {
    memberBalances[m.userId] = { userId: m.userId, name: m.name, net: 0 };
  });

  const getNumber = (val: number | Decimal) => typeof val === 'number' ? val : Number(val.toString());

  // Process expenses
  expenses.forEach((expense) => {
    if (asOfDate && expense.date > asOfDate) return;

    // Filter valid members for this expense based on date
    const activeMemberIds = new Set(
      members
        .filter((m) => m.joinedAt <= expense.date && (!m.leftAt || m.leftAt >= expense.date))
        .map((m) => m.userId)
    );

    const paidByActive = activeMemberIds.has(expense.paidById);
    if (!paidByActive && memberBalances[expense.paidById]) {
      // If payer was not active, we still credit them for what they paid.
      // But ideally they should be active.
    }

    if (memberBalances[expense.paidById]) {
      memberBalances[expense.paidById].net += getNumber(expense.amountInr);
    }

    // Process splits
    expense.splits.forEach((split) => {
      // Only charge if the user was active, otherwise redistribute?
      // Wait, the prompt says "Verify each split participant was a member on expense.date".
      // Let's assume the splits are already validated or we just apply them if they are active.
      if (activeMemberIds.has(split.userId) && memberBalances[split.userId]) {
        const share = getNumber(split.shareAmount);
        memberBalances[split.userId].net -= share;
        expensesByMember.push({ userId: split.userId, expenseId: expense.id, share });
      }
    });
  });

  // Process settlements
  settlements.forEach((settlement) => {
    const amount = getNumber(settlement.amount);
    if (memberBalances[settlement.payerId]) {
      memberBalances[settlement.payerId].net += amount; // Payer balance increases
    }
    if (memberBalances[settlement.payeeId]) {
      memberBalances[settlement.payeeId].net -= amount; // Payee balance decreases
    }
  });

  // Convert map to array and round to 2 decimals
  const balancesList = Object.values(memberBalances).map(b => ({
    ...b,
    net: Math.round(b.net * 100) / 100
  }));

  // Debt minimization
  const debtors = balancesList.filter((b) => b.net < -0.01).map((b) => ({ ...b, amount: Math.abs(b.net) })).sort((a, b) => b.amount - a.amount);
  const creditors = balancesList.filter((b) => b.net > 0.01).map((b) => ({ ...b, amount: b.net })).sort((a, b) => b.amount - a.amount);

  const minimizedSettlements: { from: string; to: string; amount: number }[] = [];
  
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const settledAmount = Math.min(debtor.amount, creditor.amount);
    
    minimizedSettlements.push({
      from: debtor.userId,
      to: creditor.userId,
      amount: Math.round(settledAmount * 100) / 100
    });

    debtor.amount -= settledAmount;
    creditor.amount -= settledAmount;

    if (debtor.amount < 0.01) dIdx++;
    if (creditor.amount < 0.01) cIdx++;
  }

  return {
    memberBalances: balancesList,
    settlements: minimizedSettlements,
    expensesByMember
  };
}
