import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const rates = [
    { fromCode: 'USD', toCode: 'INR', rate: 83.5 },
    { fromCode: 'EUR', toCode: 'INR', rate: 90.2 },
    { fromCode: 'GBP', toCode: 'INR', rate: 105.4 },
    { fromCode: 'INR', toCode: 'INR', rate: 1.0 },
  ];

  for (const rate of rates) {
    const existing = await prisma.currencyRate.findFirst({
      where: { fromCode: rate.fromCode, toCode: rate.toCode }
    });

    if (!existing) {
      await prisma.currencyRate.create({
        data: rate
      });
      console.log(`Created rate for ${rate.fromCode} -> ${rate.toCode}`);
    } else {
      console.log(`Rate for ${rate.fromCode} -> ${rate.toCode} already exists.`);
    }
  }

  console.log('Currency rates seeding completed.');
}

main()
  .catch(e => {
    console.error(e);
    throw e;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
