import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// In-memory cache for simple conversion
let ratesCache: Record<string, number> = {};
let lastFetched: number = 0;

export async function getConversionRate(fromCurrency: string, toCurrency: string): Promise<number> {
  if (fromCurrency === toCurrency) return 1.0;

  // Cache for 1 minute
  if (Date.now() - lastFetched > 60000) {
    const rates = await prisma.currencyRate.findMany({
      where: { toCode: 'INR' } // Currently all rates are against INR
    });
    ratesCache = {};
    rates.forEach(r => {
      ratesCache[r.fromCode] = Number(r.rate);
    });
    ratesCache['INR'] = 1.0;
    lastFetched = Date.now();
  }

  const fromRate = ratesCache[fromCurrency] || 1.0;
  const toRate = ratesCache[toCurrency] || 1.0;

  // Convert "from" to INR, then INR to "to"
  const amountInInr = fromRate; 
  return amountInInr / toRate;
}

export async function convertAmount(amount: number, fromCurrency: string, toCurrency: string): Promise<number> {
  const rate = await getConversionRate(fromCurrency, toCurrency);
  return amount * rate;
}
