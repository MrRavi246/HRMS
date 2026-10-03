import { prisma } from '../config/prisma.js';

async function seedDynamicAttendance() {
  console.log('🔄 Seeding dynamic workforce attendance records...');

  const company = await prisma.company.findFirst();
  if (!company) {
    console.error('❌ No company found in DB');
    return;
  }

  const employees = await prisma.employee.findMany({
    where: { companyId: company.id, status: 'active' },
    include: {
      user: true,
      leaveRequests: {
        where: { status: 'approved' },
      },
    },
  });

  console.log(`📋 Found ${employees.length} active employees.`);
  if (employees.length === 0) return;

  // Clear existing attendance records for clean dynamic state
  await prisma.attendance.deleteMany({ where: { companyId: company.id } });
  console.log('🧹 Purged previous attendance records.');

  const recordsToCreate: any[] = [];

  // Helper to format 12h time
  const formatTime = (h: number, m: number) => {
    const period = h >= 12 ? 'PM' : 'AM';
    const displayH = h > 12 ? h - 12 : h === 0 ? 12 : h;
    return `${displayH.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${period}`;
  };

  // Helper for duration
  const calcDuration = (inH: number, inM: number, outH: number, outM: number) => {
    const totalMins = (outH * 60 + outM) - (inH * 60 + inM);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `${hrs.toString().padStart(2, '0')}h ${mins.toString().padStart(2, '0')}m`;
  };

  // 1. Seed September 2026 (Month 8 in 0-indexed JS: 2026-09-01 to 2026-09-30)
  const sepDays = 30;
  for (let day = 1; day <= sepDays; day++) {
    const dStr = `2026-09-${day.toString().padStart(2, '0')}`;
    const dateObj = new Date(Date.UTC(2026, 8, day));
    const dayOfWeek = dateObj.getUTCDay(); // 0 = Sun
    const isSunday = dayOfWeek === 0;

    for (let i = 0; i < employees.length; i++) {
      const emp = employees[i];
      const seed = (parseInt(emp.employeeCode.replace(/\D/g, '') || `${i + 1}`, 10) * 19 + day * 13) % 100;

      // Check if employee has approved leave covering this day
      const hasApprovedLeave = emp.leaveRequests.some((l) => {
        const s = l.startDate.toISOString().split('T')[0];
        const e = l.endDate.toISOString().split('T')[0];
        return dStr >= s && dStr <= e;
      });

      if (hasApprovedLeave) {
        recordsToCreate.push({
          id: `att-${emp.id}-202609${day.toString().padStart(2, '0')}`,
          companyId: company.id,
          employeeId: emp.id,
          date: dateObj,
          punchIn: null,
          punchOut: null,
          workingHours: '0 hrs',
          status: 'on_leave',
          location: 'Approved Leave',
          geofenceValid: true,
          regularizationStatus: 'approved',
          regularizationReason: 'Annual / Privilege Leave (Approved)',
        });
      } else if (isSunday) {
        recordsToCreate.push({
          id: `att-${emp.id}-202609${day.toString().padStart(2, '0')}`,
          companyId: company.id,
          employeeId: emp.id,
          date: dateObj,
          punchIn: null,
          punchOut: null,
          workingHours: '0 hrs',
          status: 'weekly_off',
          location: 'Weekly Off (Sunday)',
          geofenceValid: true,
          regularizationStatus: 'none',
        });
      } else {
        // Working Day
        if (seed < 4) {
          // Absent (~4%)
          recordsToCreate.push({
            id: `att-${emp.id}-202609${day.toString().padStart(2, '0')}`,
            companyId: company.id,
            employeeId: emp.id,
            date: dateObj,
            punchIn: null,
            punchOut: null,
            workingHours: '0 hrs',
            status: 'absent',
            location: `${emp.branch || 'Head Office'} Office`,
            geofenceValid: false,
            regularizationStatus: 'none',
          });
        } else if (seed < 11) {
          // Late arrival (~7%)
          const inMin = 34 + (seed % 20); // 09:34 AM - 09:53 AM
          const outMin = 30 + (seed % 25);
          const pIn = formatTime(9, inMin);
          const pOut = formatTime(18, outMin);
          const dur = calcDuration(9, inMin, 18, outMin);
          const isMobile = seed % 3 === 0;

          recordsToCreate.push({
            id: `att-${emp.id}-202609${day.toString().padStart(2, '0')}`,
            companyId: company.id,
            employeeId: emp.id,
            date: dateObj,
            punchIn: pIn,
            punchOut: pOut,
            workingHours: dur,
            status: 'late',
            location: isMobile ? 'Mobile App (GPS Verified)' : `${emp.branch || 'Head Office'} Biometric Machine`,
            geofenceValid: true,
            regularizationStatus: 'none',
            regularizationReason: JSON.stringify({
              source: isMobile ? 'mobile' : 'biometric',
              deviceId: isMobile ? undefined : 'ZK-Bio-01',
              totalProductiveMinutes: 530,
            }),
          });
        } else {
          // Present on time (~89%)
          const inMin = 8 + (seed % 22); // 09:08 AM - 09:29 AM
          const outMin = 28 + (seed % 32); // 06:28 PM - 06:59 PM
          const pIn = formatTime(9, inMin);
          const pOut = formatTime(18, outMin);
          const dur = calcDuration(9, inMin, 18, outMin);
          const isMobile = seed % 4 === 0;

          recordsToCreate.push({
            id: `att-${emp.id}-202609${day.toString().padStart(2, '0')}`,
            companyId: company.id,
            employeeId: emp.id,
            date: dateObj,
            punchIn: pIn,
            punchOut: pOut,
            workingHours: dur,
            status: 'present',
            location: isMobile ? 'Mobile App (GPS Verified)' : `${emp.branch || 'Head Office'} Biometric Machine`,
            geofenceValid: true,
            regularizationStatus: 'none',
            regularizationReason: JSON.stringify({
              source: isMobile ? 'mobile' : 'biometric',
              deviceId: isMobile ? undefined : 'ZK-Bio-01',
              totalProductiveMinutes: 560,
            }),
          });
        }
      }
    }
  }

  // 2. Seed October 1 and October 2, 2026
  for (let day = 1; day <= 2; day++) {
    const dStr = `2026-10-0${day}`;
    const dateObj = new Date(Date.UTC(2026, 9, day));

    for (let i = 0; i < employees.length; i++) {
      const emp = employees[i];
      const seed = (parseInt(emp.employeeCode.replace(/\D/g, '') || `${i + 1}`, 10) * 23 + day * 17) % 100;

      if (day === 2) {
        // Gandhi Jayanti Public Holiday
        recordsToCreate.push({
          id: `att-${emp.id}-2026100${day}`,
          companyId: company.id,
          employeeId: emp.id,
          date: dateObj,
          punchIn: null,
          punchOut: null,
          workingHours: '0 hrs',
          status: 'holiday',
          location: 'National Holiday (Gandhi Jayanti)',
          geofenceValid: true,
          regularizationStatus: 'none',
        });
        continue;
      }

      // Oct 1 Working Day
      if (seed < 5) {
        recordsToCreate.push({
          id: `att-${emp.id}-2026100${day}`,
          companyId: company.id,
          employeeId: emp.id,
          date: dateObj,
          punchIn: null,
          punchOut: null,
          workingHours: '0 hrs',
          status: 'absent',
          location: `${emp.branch || 'Head Office'} Office`,
          geofenceValid: false,
          regularizationStatus: 'none',
        });
      } else if (seed < 12) {
        const inMin = 35 + (seed % 18);
        const outMin = 32 + (seed % 25);
        recordsToCreate.push({
          id: `att-${emp.id}-2026100${day}`,
          companyId: company.id,
          employeeId: emp.id,
          date: dateObj,
          punchIn: formatTime(9, inMin),
          punchOut: formatTime(18, outMin),
          workingHours: calcDuration(9, inMin, 18, outMin),
          status: 'late',
          location: `${emp.branch || 'Head Office'} Biometric Machine`,
          geofenceValid: true,
          regularizationStatus: 'none',
          regularizationReason: JSON.stringify({ source: 'biometric', deviceId: 'ZK-Bio-01' }),
        });
      } else {
        const inMin = 10 + (seed % 19);
        const outMin = 30 + (seed % 30);
        recordsToCreate.push({
          id: `att-${emp.id}-2026100${day}`,
          companyId: company.id,
          employeeId: emp.id,
          date: dateObj,
          punchIn: formatTime(9, inMin),
          punchOut: formatTime(18, outMin),
          workingHours: calcDuration(9, inMin, 18, outMin),
          status: 'present',
          location: `${emp.branch || 'Head Office'} Biometric Machine`,
          geofenceValid: true,
          regularizationStatus: 'none',
          regularizationReason: JSON.stringify({ source: 'biometric', deviceId: 'ZK-Bio-01' }),
        });
      }
    }
  }

  // 3. Seed TODAY: October 3, 2026 (Live in-progress workday)
  const todayDateObj = new Date(Date.UTC(2026, 9, 3));
  console.log(`⚡ Seeding LIVE attendance for TODAY: 2026-10-03 across ${employees.length} personnel...`);

  // Target: 98 present, 6 late, 3 on approved leave, 3 unpunched/absent
  for (let i = 0; i < employees.length; i++) {
    const emp = employees[i];
    const isLeave = i === 12 || i === 45 || i === 78; // 3 on leave
    const isAbsent = i === 22 || i === 65 || i === 104; // 3 unpunched/absent
    const isLate = i % 15 === 7; // ~7 late arrivals
    const isMobile = i % 4 === 1; // 25% mobile punch, 75% biometric machine

    if (isLeave) {
      recordsToCreate.push({
        id: `att-${emp.id}-20261003`,
        companyId: company.id,
        employeeId: emp.id,
        date: todayDateObj,
        punchIn: null,
        punchOut: null,
        workingHours: '0 hrs',
        status: 'on_leave',
        location: 'Approved Leave',
        geofenceValid: true,
        regularizationStatus: 'approved',
        regularizationReason: 'Casual Leave (Approved by Manager)',
      });
    } else if (isAbsent) {
      // Not punched in today yet
      recordsToCreate.push({
        id: `att-${emp.id}-20261003`,
        companyId: company.id,
        employeeId: emp.id,
        date: todayDateObj,
        punchIn: null,
        punchOut: null,
        workingHours: '0 hrs',
        status: 'absent',
        location: `${emp.branch || 'Head Office'} Office`,
        geofenceValid: false,
        regularizationStatus: 'none',
      });
    } else if (isLate) {
      const lateMin = 33 + (i % 22); // 09:33 AM to 09:54 AM
      const punchInTime = formatTime(9, lateMin);
      recordsToCreate.push({
        id: `att-${emp.id}-20261003`,
        companyId: company.id,
        employeeId: emp.id,
        date: todayDateObj,
        punchIn: punchInTime,
        punchOut: null, // Still in office right now
        workingHours: 'Active',
        status: 'late',
        location: isMobile ? 'Mobile App (GPS Geofence Verified)' : `${emp.branch || 'Head Office'} Biometric Terminal #1`,
        geofenceValid: true,
        regularizationStatus: 'none',
        regularizationReason: JSON.stringify({
          source: isMobile ? 'mobile' : 'biometric',
          deviceId: isMobile ? undefined : 'ZK-Bio-Terminal-01',
          sessions: [{ in: punchInTime, out: null }],
        }),
      });
    } else {
      // Present on time (08:42 AM - 09:28 AM)
      const inMin = 42 + (i % 46); // Spread between 08:42 AM and 09:28 AM
      let punchH = 8;
      let punchM = inMin;
      if (inMin >= 60) {
        punchH = 9;
        punchM = inMin - 60;
      }
      const punchInTime = formatTime(punchH, punchM);

      recordsToCreate.push({
        id: `att-${emp.id}-20261003`,
        companyId: company.id,
        employeeId: emp.id,
        date: todayDateObj,
        punchIn: punchInTime,
        punchOut: null, // In office working right now
        workingHours: 'Active',
        status: 'present',
        location: isMobile ? 'Mobile App (GPS Geofence Verified)' : `${emp.branch || 'Head Office'} Biometric Terminal #1`,
        geofenceValid: true,
        regularizationStatus: 'none',
        regularizationReason: JSON.stringify({
          source: isMobile ? 'mobile' : 'biometric',
          deviceId: isMobile ? undefined : 'ZK-Bio-Terminal-01',
          sessions: [{ in: punchInTime, out: null }],
        }),
      });
    }
  }

  // Batch insert in chunks of 500
  console.log(`💾 Inserting ${recordsToCreate.length} total attendance records into MySQL...`);
  const chunkSize = 500;
  for (let i = 0; i < recordsToCreate.length; i += chunkSize) {
    const chunk = recordsToCreate.slice(i, i + chunkSize);
    await prisma.attendance.createMany({
      data: chunk,
      skipDuplicates: true,
    });
  }

  console.log('✅ Seeding complete! Verifying record counts...');
  const count = await prisma.attendance.count();
  const todayCount = await prisma.attendance.count({ where: { date: todayDateObj } });
  const presentToday = await prisma.attendance.count({
    where: { date: todayDateObj, status: { in: ['present', 'late'] } },
  });

  console.log(`📊 Total Attendance records in DB: ${count}`);
  console.log(`📊 Today's Attendance records: ${todayCount}`);
  console.log(`📊 Today's Working Employees: ${presentToday} / ${employees.length}`);

  await prisma.$disconnect();
}

seedDynamicAttendance().catch((e) => {
  console.error('❌ Seeding failed:', e);
  process.exit(1);
});
