import crypto from 'crypto';
import { parse as parseDate, isValid } from 'date-fns';

export interface ImportRowData {
  date: string;
  description: string;
  amount: string;
  paidBy: string;
  currency?: string;
  splits?: Record<string, string>;
}

export interface PipelineResult {
  pass: boolean;
  anomaly?: string;
  detail?: string;
  action?: string;
  row?: any;
}

function md5(str: string) {
  return crypto.createHash('md5').update(str).digest('hex');
}

export function stripCurrencySymbols(row: ImportRowData): PipelineResult {
  if (row.amount) {
    row.amount = row.amount.replace(/[₹$,£]/g, '').trim();
  }
  return { pass: true, row };
}

export function detectEmbeddedCurrency(row: ImportRowData): PipelineResult {
  if (!row.currency && row.amount) {
    if (row.amount.includes('$')) row.currency = 'USD';
    else if (row.amount.includes('£')) row.currency = 'GBP';
    else if (row.amount.includes('₹')) row.currency = 'INR';
  }
  return { pass: true, row };
}

export function normalizeDateFormat(row: ImportRowData): PipelineResult {
  const formats = ["yyyy-MM-dd", "dd/MM/yyyy", "MM-dd-yyyy", "dd MMM yyyy"];
  let parsedDate: Date | null = null;
  
  for (const fmt of formats) {
    const d = parseDate(row.date, fmt, new Date());
    if (isValid(d)) {
      parsedDate = d;
      break;
    }
  }

  if (!parsedDate) {
    return { pass: false, anomaly: 'INVALID_DATE', detail: `Unrecognized date format: ${row.date}`, action: 'SKIPPED' };
  }

  // Check if non-ISO
  const isISO = /^\d{4}-\d{2}-\d{2}/.test(row.date);
  row.date = parsedDate.toISOString();
  
  if (!isISO) {
    return { pass: true, anomaly: 'FORMAT_NORMALIZED', detail: 'Date format converted to ISO', action: 'FORMAT_NORMALIZED', row };
  }
  return { pass: true, row };
}

export function detectZeroAmount(row: ImportRowData): PipelineResult {
  if (Number(row.amount) === 0) {
    return { pass: false, anomaly: 'ZERO_AMOUNT', detail: 'Amount is exactly 0', action: 'ZERO_AMOUNT_SKIPPED' };
  }
  return { pass: true, row };
}

export function detectNegativeAmount(row: ImportRowData): PipelineResult {
  if (Number(row.amount) < 0) {
    row.amount = String(Math.abs(Number(row.amount)));
    return { pass: true, anomaly: 'NEGATIVE_AMOUNT', detail: 'Negative amount converted to positive', action: 'CONVERTED_TO_REFUND', row };
  }
  return { pass: true, row };
}

export function detectSettlement(row: ImportRowData): PipelineResult {
  if (/paid back|settled|transfer|reimburs/i.test(row.description)) {
    return { pass: false, anomaly: 'SETTLEMENT_DETECTED', detail: 'Description indicates a settlement', action: 'RE_ROUTE_TO_SETTLEMENTS' };
  }
  return { pass: true, row };
}

export function detectMissingPayer(row: ImportRowData, validUsers: string[]): PipelineResult {
  if (!row.paidBy || !validUsers.includes(row.paidBy)) {
    return { pass: false, anomaly: 'UNKNOWN_PAYER', detail: `Payer not found: ${row.paidBy}`, action: 'UNKNOWN_PAYER' };
  }
  return { pass: true, row };
}

export function validateSplitSum(row: ImportRowData): PipelineResult {
  if (row.splits && Object.keys(row.splits).length > 0) {
    const totalSplits = Object.values(row.splits).reduce((sum, val) => sum + Number(val), 0);
    const amount = Number(row.amount);
    if (Math.abs(totalSplits - amount) > 0.01) {
      const diff = amount - totalSplits;
      if (row.splits[row.paidBy]) {
        row.splits[row.paidBy] = String(Number(row.splits[row.paidBy]) + diff);
        return { pass: true, anomaly: 'SPLIT_MISMATCH', detail: `Splits off by ${diff}. Added to payer.`, action: 'SPLIT_REMAINDER_ADDED_TO_PAYER', row };
      }
    }
  }
  return { pass: true, row };
}

export function detectDuplicate(row: ImportRowData, existingHashes: Set<string>): PipelineResult {
  const hash = md5(`${row.date}${row.amount}${row.paidBy}${row.description}`);
  if (existingHashes.has(hash)) {
    return { pass: false, anomaly: 'DUPLICATE', detail: 'Identical expense already exists', action: 'PENDING_APPROVAL' };
  }
  return { pass: true, row };
}

export function detectConflictingDuplicate(row: ImportRowData, allRows: ImportRowData[]): PipelineResult {
  // same date + description but DIFFERENT amount
  const conflict = allRows.find(r => r.date === row.date && r.description === row.description && r.amount !== row.amount);
  if (conflict) {
    return { pass: false, anomaly: 'CONFLICTING_DUPLICATE', detail: 'Same expense description/date but different amount found', action: 'PENDING_USER_RESOLUTION' };
  }
  return { pass: true, row };
}

export function detectCurrency(row: ImportRowData, rates: Record<string, number>): PipelineResult {
  if (row.currency === 'USD' || row.currency === 'GBP') {
    const rate = rates[row.currency];
    if (rate) {
      const originalAmount = row.amount;
      row.amount = String(Number(row.amount) * rate);
      return { pass: true, anomaly: 'CURRENCY_CONVERTED', detail: `Converted ${originalAmount} ${row.currency} to INR at rate ${rate}`, action: 'CURRENCY_CONVERTED', row };
    }
  }
  return { pass: true, row };
}

export function detectPostMembershipExpense(row: ImportRowData, memberships: Record<string, { joinedAt: Date; leftAt: Date | null }>): PipelineResult {
  if (!row.splits) return { pass: true, row };
  
  const expenseDate = new Date(row.date);
  let redistributed = false;
  let excludedMembers: string[] = [];

  for (const userId of Object.keys(row.splits)) {
    const membership = memberships[userId];
    if (!membership || expenseDate < membership.joinedAt || (membership.leftAt && expenseDate > membership.leftAt)) {
      delete row.splits[userId];
      redistributed = true;
      excludedMembers.push(userId);
    }
  }

  if (redistributed) {
    return { pass: true, anomaly: 'MEMBER_EXCLUDED', detail: `Excluded inactive members: ${excludedMembers.join(', ')}`, action: 'MEMBER_EXCLUDED_NOT_ACTIVE', row };
  }
  return { pass: true, row };
}

export function processImportRow(
  row: ImportRowData, 
  validUsers: string[], 
  existingHashes: Set<string>, 
  allRows: ImportRowData[], 
  rates: Record<string, number>, 
  memberships: Record<string, { joinedAt: Date; leftAt: Date | null }>
): PipelineResult[] {
  const anomalies: PipelineResult[] = [];
  
  const steps = [
    () => detectEmbeddedCurrency(row),
    () => stripCurrencySymbols(row),
    () => normalizeDateFormat(row),
    () => detectZeroAmount(row),
    () => detectNegativeAmount(row),
    () => detectSettlement(row),
    () => detectMissingPayer(row, validUsers),
    () => validateSplitSum(row),
    () => detectDuplicate(row, existingHashes),
    () => detectConflictingDuplicate(row, allRows),
    () => detectCurrency(row, rates),
    () => detectPostMembershipExpense(row, memberships),
  ];

  for (const step of steps) {
    const result = step();
    if (result.row) row = result.row;
    
    if (result.anomaly) {
      anomalies.push(result);
    }
    
    if (!result.pass) {
      return anomalies;
    }
  }

  return anomalies.length > 0 ? anomalies : [{ pass: true, row }];
}
