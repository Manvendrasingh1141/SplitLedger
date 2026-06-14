import { PrismaClient, SplitType } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Create Users
  const usersData = [
    { email: 'aisha@flat.com', name: 'Aisha' },
    { email: 'rohan@flat.com', name: 'Rohan' },
    { email: 'priya@flat.com', name: 'Priya' },
    { email: 'meera@flat.com', name: 'Meera' },
    { email: 'sam@flat.com', name: 'Sam' },
    { email: 'dev@flat.com', name: 'Dev' },
  ];

  const users = await Promise.all(
    usersData.map((u) =>
      prisma.user.upsert({
        where: { email: u.email },
        update: {},
        create: { ...u, passwordHash },
      })
    )
  );

  const uMap = Object.fromEntries(users.map((u: any) => [u.name, u.id]));

  // 2. Create Group
  const group = await prisma.group.create({
    data: { name: 'The Flat' },
  });

  // 3. Add Members
  const membersData = [
    { userId: uMap['Aisha'], joinedAt: new Date('2025-02-01') },
    { userId: uMap['Rohan'], joinedAt: new Date('2025-02-01') },
    { userId: uMap['Priya'], joinedAt: new Date('2025-02-01') },
    { userId: uMap['Meera'], joinedAt: new Date('2025-02-01'), leftAt: new Date('2025-03-31') },
    { userId: uMap['Sam'], joinedAt: new Date('2025-04-15') },
    { userId: uMap['Dev'], joinedAt: new Date('2025-03-10'), leftAt: new Date('2025-03-15') },
  ];

  await prisma.groupMember.createMany({
    data: membersData.map((m) => ({ ...m, groupId: group.id })),
  });

  // 4. Set Currency Rate
  await prisma.currencyRate.create({
    data: {
      fromCode: 'USD',
      toCode: 'INR',
      rate: 83.5,
      recordedAt: new Date('2025-03-12'),
    },
  });

  // 5. Sample Expenses
  // - Feb electricity ₹3600 paid by Aisha, EQUAL split among active members (Feb members: Aisha, Rohan, Priya, Meera)
  const exp1 = await prisma.expense.create({
    data: {
      groupId: group.id,
      paidById: uMap['Aisha'],
      amount: 3600,
      currency: 'INR',
      amountInr: 3600,
      description: 'Feb electricity',
      date: new Date('2025-02-15'),
      splitType: SplitType.EQUAL,
      splits: {
        create: [
          { userId: uMap['Aisha'], shareAmount: 900 },
          { userId: uMap['Rohan'], shareAmount: 900 },
          { userId: uMap['Priya'], shareAmount: 900 },
          { userId: uMap['Meera'], shareAmount: 900 },
        ],
      },
    },
  });

  // - Feb groceries ₹2400 paid by Rohan, EXACT split
  const exp2 = await prisma.expense.create({
    data: {
      groupId: group.id,
      paidById: uMap['Rohan'],
      amount: 2400,
      currency: 'INR',
      amountInr: 2400,
      description: 'Feb groceries',
      date: new Date('2025-02-20'),
      splitType: SplitType.EXACT,
      splits: {
        create: [
          { userId: uMap['Aisha'], shareAmount: 800 },
          { userId: uMap['Rohan'], shareAmount: 600 },
          { userId: uMap['Priya'], shareAmount: 1000 },
        ],
      },
    },
  });

  // - Trip dinner $45 paid by Dev, EQUAL split among trip members
  const exp3 = await prisma.expense.create({
    data: {
      groupId: group.id,
      paidById: uMap['Dev'],
      amount: 45,
      currency: 'USD',
      amountInr: 45 * 83.5, // 3757.5
      description: 'Trip dinner',
      date: new Date('2025-03-12'),
      splitType: SplitType.EQUAL,
      splits: {
        create: [
          { userId: uMap['Dev'], shareAmount: 15 },
          { userId: uMap['Rohan'], shareAmount: 15 },
          { userId: uMap['Aisha'], shareAmount: 15 },
        ],
      },
    },
  });

  // - March rent ₹48000 paid by Priya, EQUAL among Feb-Mar members (Aisha, Rohan, Priya, Meera)
  const exp4 = await prisma.expense.create({
    data: {
      groupId: group.id,
      paidById: uMap['Priya'],
      amount: 48000,
      currency: 'INR',
      amountInr: 48000,
      description: 'March rent',
      date: new Date('2025-03-01'),
      splitType: SplitType.EQUAL,
      splits: {
        create: [
          { userId: uMap['Aisha'], shareAmount: 12000 },
          { userId: uMap['Rohan'], shareAmount: 12000 },
          { userId: uMap['Priya'], shareAmount: 12000 },
          { userId: uMap['Meera'], shareAmount: 12000 },
        ],
      },
    },
  });

  // - April wifi ₹900 paid by Sam, EQUAL (Sam + current members only: Sam, Aisha, Rohan, Priya)
  const exp5 = await prisma.expense.create({
    data: {
      groupId: group.id,
      paidById: uMap['Sam'],
      amount: 900,
      currency: 'INR',
      amountInr: 900,
      description: 'April wifi',
      date: new Date('2025-04-20'),
      splitType: SplitType.EQUAL,
      splits: {
        create: [
          { userId: uMap['Sam'], shareAmount: 225 },
          { userId: uMap['Aisha'], shareAmount: 225 },
          { userId: uMap['Rohan'], shareAmount: 225 },
          { userId: uMap['Priya'], shareAmount: 225 },
        ],
      },
    },
  });

  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
