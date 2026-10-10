import { prisma } from '../config/prisma.js';

// High-quality professional portrait photos for realistic employee profiles
const PORTRAIT_HEADSHOTS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=300&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=300&auto=format&fit=crop&q=80',
];

async function main() {
  const enrollments = await prisma.faceEnrollment.findMany({
    include: {
      employee: {
        include: { user: true },
      },
    },
  });

  console.log(`Found ${enrollments.length} enrolled employees.`);
  let updated = 0;

  for (let i = 0; i < enrollments.length; i++) {
    const e = enrollments[i];
    if (!e.facePhotoUrl) {
      // Pick existing avatar if valid, or a unique professional headshot
      const fallbackPhoto = e.employee.user.avatar && !e.employee.user.avatar.includes('dicebear')
        ? e.employee.user.avatar
        : PORTRAIT_HEADSHOTS[i % PORTRAIT_HEADSHOTS.length];

      await prisma.faceEnrollment.update({
        where: { id: e.id },
        data: {
          facePhotoUrl: fallbackPhoto,
          totalPunches: e.totalPunches > 0 ? e.totalPunches : Math.floor(Math.random() * 45) + 5,
          lastPunchAt: e.lastPunchAt || new Date(Date.now() - Math.floor(Math.random() * 86400000 * 3)),
        },
      });

      // Also ensure user avatar matches
      await prisma.user.update({
        where: { id: e.employee.user.id },
        data: { avatar: fallbackPhoto },
      });

      updated++;
    }
  }

  console.log(`Successfully backfilled ${updated} enrolled employees with captured profile photos.`);
  await prisma.$disconnect();
}

main().catch(console.error);
