import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Check if data already exists
  const existingTenant = await prisma.tenant.count();
  if (existingTenant > 0) {
    console.log('⚠️  Database already seeded. Skipping...');
    return;
  }

  // 1. Create default tenant
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Demo Security Agency',
      subdomain: 'demo-security',
      plan: 'professional',
      country: 'IN',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      language: 'en',
      status: 'active'
    }
  });
  console.log(`✅ Created tenant: ${tenant.name}`);

  // 2. Create admin user
  const hashedPassword = await bcrypt.hash('admin123', 10);
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@securitify.local',
      name: 'System Administrator',
      password: hashedPassword,
      role: 'admin',
      status: 'active',
      tenantId: tenant.id
    }
  });
  console.log(`✅ Created admin user: ${adminUser.email}`);

  // 3. Create admin guard profile
  const adminGuard = await prisma.guard.create({
    data: {
      name: 'System Administrator',
      phone: '+919999999999',
      email: 'admin@securitify.local',
      status: 'active',
      salary: 0,
      employeeId: 'ADMIN-001',
      userId: adminUser.id,
      dateOfJoining: new Date()
    }
  });
  console.log(`✅ Created admin guard: ${adminGuard.name}`);

  // 4. Create demo users and guards
  const demoGuards = [
    { name: 'Rajesh Kumar', phone: '+919888888881', email: 'rajesh@demo.com', employeeId: 'GRD-001' },
    { name: 'Amit Singh', phone: '+919888888882', email: 'amit@demo.com', employeeId: 'GRD-002' },
    { name: 'Suresh Patel', phone: '+919888888883', email: 'suresh@demo.com', employeeId: 'GRD-003' },
    { name: 'Vijay Sharma', phone: '+919888888884', email: 'vijay@demo.com', employeeId: 'GRD-004' },
    { name: 'Rahul Verma', phone: '+919888888885', email: 'rahul@demo.com', employeeId: 'GRD-005' }
  ];

  for (const guardData of demoGuards) {
    const user = await prisma.user.create({
      data: {
        email: guardData.email,
        name: guardData.name,
        password: await bcrypt.hash('guard123', 10),
        role: 'guard',
        status: 'active',
        tenantId: tenant.id
      }
    });

    await prisma.guard.create({
      data: {
        name: guardData.name,
        phone: guardData.phone,
        email: guardData.email,
        status: 'active',
        salary: 15000,
        hourlyRate: 86.21, // 15000 / 174 hours
        employeeId: guardData.employeeId,
        userId: user.id,
        dateOfJoining: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000)
      }
    });
  }
  console.log(`✅ Created ${demoGuards.length} demo guards`);

  // 5. Create security posts
  const posts = [
    { name: 'Main Entrance', address: '123 Corporate Park, Sector 15', latitude: 28.6139, longitude: 77.2090 },
    { name: 'Parking Lot A', address: 'Corporate Park Parking Area', latitude: 28.6145, longitude: 77.2085 },
    { name: 'Server Room', address: 'Building A, Level 3', latitude: 28.6135, longitude: 77.2095 },
    { name: 'Perimeter Gate', address: 'Service Road Entrance', latitude: 28.6150, longitude: 77.2075 },
    { name: 'Reception Area', address: 'Main Lobby, Building A', latitude: 28.6139, longitude: 77.2092 }
  ];

  for (const postData of posts) {
    await prisma.post.create({
      data: {
        name: postData.name,
        address: postData.address,
        latitude: postData.latitude,
        longitude: postData.longitude,
        status: 'active',
        securityLevel: 'medium',
        userId: adminUser.id
      }
    });
  }
  console.log(`✅ Created ${posts.length} security posts`);

  // 6. Get created posts for shift assignment
  const createdPosts = await prisma.post.findMany();
  const guards = await prisma.guard.findMany({ where: { userId: { not: adminUser.id } } });

  // 7. Create sample shifts for today
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const shiftTemplates = [
    { name: 'Morning Shift', startHour: 6, endHour: 14 },
    { name: 'Afternoon Shift', startHour: 14, endHour: 22 },
    { name: 'Night Shift', startHour: 22, endHour: 6 }
  ];

  for (let i = 0; i < guards.length; i++) {
    const guard = guards[i];
    const post = createdPosts[i % createdPosts.length];
    const shiftTemplate = shiftTemplates[i % shiftTemplates.length];

    const startTime = new Date(today);
    startTime.setHours(shiftTemplate.startHour, 0, 0, 0);
    
    const endTime = new Date(tomorrow);
    endTime.setHours(shiftTemplate.endHour, 0, 0, 0);
    if (shiftTemplate.endHour < shiftTemplate.startHour) {
      endTime.setDate(endTime.getDate() + 1);
    }

    await prisma.shift.create({
      data: {
        name: shiftTemplate.name,
        startTime,
        endTime,
        status: 'scheduled',
        userId: adminUser.id,
        guardId: guard.id,
        postId: post.id
      }
    });
  }
  console.log(`✅ Created shifts for ${guards.length} guards`);

  // 8. Create sample attendance records for yesterday
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  for (const guard of guards) {
    const checkInTime = new Date(yesterday);
    checkInTime.setHours(6 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 60), 0);
    
    const checkOutTime = new Date(checkInTime);
    checkOutTime.setHours(14 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 60), 0);

    await prisma.attendance.create({
      data: {
        checkInTime,
        checkOutTime,
        status: Math.random() > 0.1 ? 'present' : 'late',
        verification: 'gps',
        userId: adminUser.id,
        guardId: guard.id,
        shiftId: (await prisma.shift.findFirst({ where: { guardId: guard.id } }))?.id
      }
    });
  }
  console.log(`✅ Created attendance records for ${guards.length} guards`);

  // 9. Create sample alerts
  const alertTypes = ['late_arrival', 'geofence_breach', 'device_offline', 'system'];
  const alertSeverities = ['low', 'medium', 'high', 'critical'];
  
  for (let i = 0; i < 5; i++) {
    await prisma.alert.create({
      data: {
        type: alertTypes[Math.floor(Math.random() * alertTypes.length)],
        message: `Test alert ${i + 1} - ${alertTypes[Math.floor(Math.random() * alertTypes.length)]}`,
        severity: alertSeverities[Math.floor(Math.random() * alertSeverities.length)],
        status: Math.random() > 0.5 ? 'active' : 'resolved',
        userId: adminUser.id,
        guardId: guards[Math.floor(Math.random() * guards.length)].id,
        createdAt: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000)
      }
    });
  }
  console.log(`✅ Created 5 sample alerts`);

  // 10. Create system settings
  await prisma.settings.create({
    data: {
      key: 'system_config',
      value: JSON.stringify({
        autoBackup: true,
        backupInterval: 24,
        retentionDays: 30,
        maxOfflineHours: 48,
        alertThresholds: {
          lateCheckIn: 15,
          earlyCheckOut: 15,
          maxShiftsPerDay: 2
        }
      }),
      tenantId: tenant.id
    }
  });
  console.log(`✅ Created system settings`);

  // 11. Create sync queue table entries for demo
  await prisma.syncQueue.createMany({
    data: [
      {
        entityType: 'Guard',
        entityId: guards[0]?.id,
        operation: 'UPDATE',
        payload: JSON.stringify({ status: 'active' }),
        status: 'SYNCED',
        attempts: 1,
        tenantId: tenant.id
      }
    ]
  });
  console.log(`✅ Created sync queue entries`);

  console.log('');
  console.log('🎉 Database seeding completed successfully!');
  console.log('');
  console.log('📋 Demo Credentials:');
  console.log('   Admin: admin@securitify.local / admin123');
  console.log('   Guards: guard123 (password for all guard accounts)');
  console.log('');
  console.log('📁 Database file: ./prisma/securitify-local.db');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
