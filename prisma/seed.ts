import {
  AdmissionStatus,
  AppointmentStatus,
  BedStatus,
  BillCategory,
  Gender,
  PaymentMode,
  PaymentStatus,
  PrismaClient,
  Role,
  WardType,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding HIMS database...");

  // Clean existing records in dependency order for idempotent re-seeding
  await prisma.auditLog.deleteMany();
  await prisma.discharge.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.billItem.deleteMany();
  await prisma.bill.deleteMany();
  await prisma.admission.deleteMany();
  await prisma.bed.deleteMany();
  await prisma.ward.deleteMany();
  await prisma.consultation.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.doctor.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.user.deleteMany();

  const [adminHash, receptionHash, doctorHash, billingHash] = await Promise.all([
    bcrypt.hash("Admin@123", 10),
    bcrypt.hash("Reception@123", 10),
    bcrypt.hash("Doctor@123", 10),
    bcrypt.hash("Billing@123", 10),
  ]);

  // 1. Seed 4 Demo Users (Admin, Reception, Doctor, Billing)
  const adminUser = await prisma.user.create({
    data: {
      name: "Dr. Meera Deshmukh",
      email: "admin@carepulse.in",
      passwordHash: adminHash,
      role: Role.ADMIN,
    },
  });

  await prisma.user.create({
    data: {
      name: "Ananya Verma",
      email: "reception@carepulse.in",
      passwordHash: receptionHash,
      role: Role.RECEPTION,
    },
  });

  const doctorUser = await prisma.user.create({
    data: {
      name: "Dr. Vikramaditya Rao",
      email: "doctor@carepulse.in",
      passwordHash: doctorHash,
      role: Role.DOCTOR,
    },
  });

  await prisma.user.create({
    data: {
      name: "Karthik Subramanian",
      email: "billing@carepulse.in",
      passwordHash: billingHash,
      role: Role.BILLING,
    },
  });

  // 2. Seed 4 Doctors across departments
  const standardSlots = [
    "09:00 AM",
    "09:30 AM",
    "10:00 AM",
    "10:30 AM",
    "11:00 AM",
    "02:00 PM",
    "02:30 PM",
    "03:00 PM",
  ];

  const doc1 = await prisma.doctor.create({
    data: {
      userId: doctorUser.id,
      name: "Dr. Vikramaditya Rao",
      department: "Cardiology",
      speciality: "Interventional Cardiology",
      consultationFee: 1200,
      availability: { days: ["Mon", "Tue", "Wed", "Thu", "Fri"], slots: standardSlots },
      active: true,
    },
  });

  const doc2 = await prisma.doctor.create({
    data: {
      name: "Dr. Priya Nair",
      department: "General Medicine",
      speciality: "Internal Medicine & Diabetology",
      consultationFee: 800,
      availability: { days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], slots: standardSlots },
      active: true,
    },
  });

  const doc3 = await prisma.doctor.create({
    data: {
      name: "Dr. Arjun Malhotra",
      department: "Orthopedics",
      speciality: "Joint Replacement & Sports Injury",
      consultationFee: 1000,
      availability: { days: ["Mon", "Wed", "Fri"], slots: standardSlots },
      active: true,
    },
  });

  const doc4 = await prisma.doctor.create({
    data: {
      name: "Dr. Kavita Iyer",
      department: "Pediatrics",
      speciality: "Neonatology & Pediatric Care",
      consultationFee: 900,
      availability: { days: ["Tue", "Thu", "Sat"], slots: standardSlots },
      active: true,
    },
  });

  // 3. Seed 3 Wards & 12 Beds
  const generalWard = await prisma.ward.create({
    data: { name: "General Ward A", type: WardType.GENERAL, dailyRate: 1800 },
  });
  const privateWard = await prisma.ward.create({
    data: { name: "Private Suite B", type: WardType.PRIVATE, dailyRate: 4500 },
  });
  const icuWard = await prisma.ward.create({
    data: { name: "ICU Critical Care", type: WardType.ICU, dailyRate: 9500 },
  });

  const generalBeds = await Promise.all(
    ["G-101", "G-102", "G-103", "G-104", "G-105"].map((bedNumber, idx) =>
      prisma.bed.create({
        data: {
          wardId: generalWard.id,
          bedNumber,
          status: idx === 0 ? BedStatus.OCCUPIED : idx === 4 ? BedStatus.CLEANING : BedStatus.AVAILABLE,
        },
      })
    )
  );

  const privateBeds = await Promise.all(
    ["P-201", "P-202", "P-203", "P-204"].map((bedNumber, idx) =>
      prisma.bed.create({
        data: {
          wardId: privateWard.id,
          bedNumber,
          status: idx === 0 ? BedStatus.OCCUPIED : BedStatus.AVAILABLE,
        },
      })
    )
  );

  await Promise.all(
    ["ICU-01", "ICU-02", "ICU-03"].map((bedNumber, idx) =>
      prisma.bed.create({
        data: {
          wardId: icuWard.id,
          bedNumber,
          status: idx === 2 ? BedStatus.MAINTENANCE : BedStatus.AVAILABLE,
        },
      })
    )
  );

  // 4. Seed 6 Realistic Demo Patients
  const patients = await Promise.all([
    prisma.patient.create({
      data: {
        uhid: "HIMS-2026-0001",
        fullName: "Rajesh Sharma",
        dob: new Date("1972-04-14"),
        age: 54,
        gender: Gender.MALE,
        phone: "+91 98201 11234",
        address: "42 Indiranagar 2nd Stage, Bengaluru",
        emergencyContactName: "Sunita Sharma",
        emergencyContactPhone: "+91 98201 11235",
      },
    }),
    prisma.patient.create({
      data: {
        uhid: "HIMS-2026-0002",
        fullName: "Neha Kulkarni",
        dob: new Date("1990-09-21"),
        age: 35,
        gender: Gender.FEMALE,
        phone: "+91 98450 22345",
        address: "18 Kothrud Colony, Pune",
        emergencyContactName: "Rohan Kulkarni",
        emergencyContactPhone: "+91 98450 22346",
      },
    }),
    prisma.patient.create({
      data: {
        uhid: "HIMS-2026-0003",
        fullName: "Mohammed Irfan",
        dob: new Date("1984-11-02"),
        age: 41,
        gender: Gender.MALE,
        phone: "+91 97111 33456",
        address: "712 Banjara Hills, Hyderabad",
        emergencyContactName: "Ayesha Begum",
        emergencyContactPhone: "+91 97111 33457",
      },
    }),
    prisma.patient.create({
      data: {
        uhid: "HIMS-2026-0004",
        fullName: "Lakshmi Narayanan",
        dob: new Date("1965-01-19"),
        age: 61,
        gender: Gender.FEMALE,
        phone: "+91 94440 44567",
        address: "9 Mylapore East, Chennai",
        emergencyContactName: "Suresh Narayanan",
        emergencyContactPhone: "+91 94440 44568",
      },
    }),
    prisma.patient.create({
      data: {
        uhid: "HIMS-2026-0005",
        fullName: "Aarav Patel",
        dob: new Date("2018-06-11"),
        age: 8,
        gender: Gender.MALE,
        phone: "+91 98980 55678",
        address: "204 Satellite Road, Ahmedabad",
        emergencyContactName: "Devika Patel",
        emergencyContactPhone: "+91 98980 55679",
      },
    }),
    prisma.patient.create({
      data: {
        uhid: "HIMS-2026-0006",
        fullName: "Sneha Chatterjee",
        dob: new Date("1995-03-28"),
        age: 31,
        gender: Gender.FEMALE,
        phone: "+91 98300 66789",
        address: "55 Salt Lake Sector V, Kolkata",
        emergencyContactName: "Anirban Chatterjee",
        emergencyContactPhone: "+91 98300 66790",
      },
    }),
  ]);

  // 5. Seed Today's Appointments & 1 Completed Consultation
  const todayMidnight = new Date();
  todayMidnight.setUTCHours(0, 0, 0, 0);
  const dateKey = todayMidnight.toISOString().slice(0, 10);

  const appt1 = await prisma.appointment.create({
    data: {
      patientId: patients[0].id,
      doctorId: doc1.id,
      department: doc1.department,
      dateTime: todayMidnight,
      timeSlot: "09:00 AM",
      status: AppointmentStatus.COMPLETED,
      reason: "Chest tightness on exertion and blood pressure check",
      activeSlotKey: `${doc1.id}|${dateKey}|09:00 AM`,
    },
  });

  await prisma.appointment.create({
    data: {
      patientId: patients[1].id,
      doctorId: doc2.id,
      department: doc2.department,
      dateTime: todayMidnight,
      timeSlot: "10:00 AM",
      status: AppointmentStatus.CHECKED_IN,
      reason: "Persistent fever and fatigue for 3 days",
      activeSlotKey: `${doc2.id}|${dateKey}|10:00 AM`,
    },
  });

  await prisma.appointment.create({
    data: {
      patientId: patients[2].id,
      doctorId: doc3.id,
      department: doc3.department,
      dateTime: todayMidnight,
      timeSlot: "10:30 AM",
      status: AppointmentStatus.CONFIRMED,
      reason: "Right knee ligament pain follow-up",
      activeSlotKey: `${doc3.id}|${dateKey}|10:30 AM`,
    },
  });

  await prisma.appointment.create({
    data: {
      patientId: patients[4].id,
      doctorId: doc4.id,
      department: doc4.department,
      dateTime: todayMidnight,
      timeSlot: "11:00 AM",
      status: AppointmentStatus.BOOKED,
      reason: "Seasonal cough and pediatric vaccination review",
      activeSlotKey: `${doc4.id}|${dateKey}|11:00 AM`,
    },
  });

  await prisma.consultation.create({
    data: {
      appointmentId: appt1.id,
      patientId: patients[0].id,
      doctorId: doc1.id,
      symptoms: "Mild exertional angina, BP 152/94 mmHg",
      diagnosis: "Stage 2 Hypertension with suspected stable angina",
      notes: "ECG ordered, Troponin-I baseline normal. Advised IPD telemetry observation.",
      advice: "Low-sodium diet, avoid strenuous activity, monitor BP twice daily.",
      prescription: [
        {
          medicine: "Telmisartan 40mg",
          dosage: "1 tablet",
          frequency: "Once daily (Morning)",
          duration: "30 days",
        },
        {
          medicine: "Atorvastatin 20mg",
          dosage: "1 tablet",
          frequency: "Once daily (Night)",
          duration: "30 days",
        },
      ],
    },
  });

  // 6. Seed 2 Active IPD Admissions (occupying G-101 and P-201)
  const adm1 = await prisma.admission.create({
    data: {
      patientId: patients[0].id,
      doctorId: doc1.id,
      bedId: generalBeds[0].id,
      department: "Cardiology",
      reason: "Cardiac telemetry observation & hypertension stabilization",
      status: AdmissionStatus.ADMITTED,
    },
  });

  const adm2 = await prisma.admission.create({
    data: {
      patientId: patients[3].id,
      doctorId: doc2.id,
      bedId: privateBeds[0].id,
      department: "General Medicine",
      reason: "Acute viral pneumonia & IV antibiotic therapy",
      status: AdmissionStatus.ADMITTED,
    },
  });

  // 7. Seed Itemized Bills & Payments (1 Partially Paid for Rajesh, 1 Unpaid for Lakshmi)
  const bill1 = await prisma.bill.create({
    data: {
      patientId: patients[0].id,
      admissionId: adm1.id,
      billNumber: "INV-2026-0001",
      subtotal: 6500,
      discount: 500,
      tax: 0,
      grandTotal: 6000,
      paidAmount: 2500,
      balance: 3500,
      paymentStatus: PaymentStatus.PARTIALLY_PAID,
      items: {
        create: [
          {
            category: BillCategory.CONSULTATION,
            description: "Cardiology Senior Consultation",
            quantity: 1,
            unitPrice: 1200,
            total: 1200,
          },
          {
            category: BillCategory.ROOM_BED,
            description: "General Ward A (2 Days)",
            quantity: 2,
            unitPrice: 1800,
            total: 3600,
          },
          {
            category: BillCategory.LAB,
            description: "12-Lead ECG + Lipid Profile + Troponin-I",
            quantity: 1,
            unitPrice: 1700,
            total: 1700,
          },
        ],
      },
      payments: {
        create: [
          {
            amount: 2500,
            mode: PaymentMode.UPI,
            reference: "UPI-4489120312",
          },
        ],
      },
    },
  });

  await prisma.bill.create({
    data: {
      patientId: patients[3].id,
      admissionId: adm2.id,
      billNumber: "INV-2026-0002",
      subtotal: 9200,
      discount: 0,
      tax: 0,
      grandTotal: 9200,
      paidAmount: 0,
      balance: 9200,
      paymentStatus: PaymentStatus.UNPAID,
      items: {
        create: [
          {
            category: BillCategory.ROOM_BED,
            description: "Private Suite B (1 Day)",
            quantity: 1,
            unitPrice: 4500,
            total: 4500,
          },
          {
            category: BillCategory.PHARMACY,
            description: "IV Ceftriaxone & Nebulization Kit",
            quantity: 1,
            unitPrice: 2900,
            total: 2900,
          },
          {
            category: BillCategory.LAB,
            description: "Chest X-Ray + CBC + CRP Panel",
            quantity: 1,
            unitPrice: 1800,
            total: 1800,
          },
        ],
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: adminUser.id,
      action: "SEED_INITIALIZED",
      entity: "Bill",
      entityId: bill1.id,
      details: { note: "Initial clinical evaluation dataset seeded" },
    },
  });

  console.log("Seed completed: 4 users, 4 doctors, 3 wards, 12 beds, 6 patients, 4 appointments, 2 admissions, 2 bills.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
