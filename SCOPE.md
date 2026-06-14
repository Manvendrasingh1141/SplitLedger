# Import Pipeline Scope & Anomaly Detection

## Anomaly Types Detected

1. **DUPLICATE**: Detected by MD5 hash of date, amount, payer, and description. Action: `PENDING_APPROVAL` (requires user review).
2. **SETTLEMENT_DETECTED**: Regex matching "paid back|settled|transfer|reimburs". Action: `RE_ROUTE_TO_SETTLEMENTS`.
3. **NEGATIVE_AMOUNT**: Amount is negative, treated as a refund. Action: `CONVERTED_TO_REFUND`.
4. **CURRENCY_CONVERTED**: Symbol $ or £ detected. Looks up rate and converts to INR. Action: `CURRENCY_CONVERTED`.
5. **FORMAT_NORMALIZED**: Date was non-ISO but parsable. Action: `FORMAT_NORMALIZED`.
6. **MEMBER_EXCLUDED**: Participant was not active in the group on the expense date. Action: `MEMBER_EXCLUDED_NOT_ACTIVE`.
7. **CONFLICTING_DUPLICATE**: Same date and description but different amount. Action: `PENDING_USER_RESOLUTION`.
8. **UNKNOWN_PAYER**: Payer is not recognized in the system. Action: `UNKNOWN_PAYER` (Skipped).
9. **SPLIT_MISMATCH**: Split amounts do not exactly sum up to the total. Action: `SPLIT_REMAINDER_ADDED_TO_PAYER`.
10. **ZERO_AMOUNT**: Amount is exactly 0. Action: `ZERO_AMOUNT_SKIPPED` (Skipped).
11. **INVALID_DATE**: Date format unparseable. Action: `INVALID_DATE` (Skipped).

## Assumptions
- CSV files have columns like Date, Description, Amount, PaidBy, Currency.
- Splits can be provided dynamically but default to equal if absent (in actual UI, user decides).
- Database handles conversion to INR using predefined rates.
