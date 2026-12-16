import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const patientSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  dob: z.string().min(1, "Date of birth is required"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  phone: z.string().min(10, "Valid 10+ digit phone number required").max(20),
  address: z.string().min(5, "Address is required"),
  emergencyContactName: z.string().min(2, "Emergency contact name is required"),
  emergencyContactPhone: z
    .string()
    .min(10, "Valid emergency phone number required")
    .max(20),
});

export const doctorSchema = z.object({
  name: z.string().min(2, "Doctor name is required"),
  department: z.string().min(2, "Department is required"),
  speciality: z.string().min(2, "Speciality is required"),
  consultationFee: z.coerce.number().min(0, "Fee cannot be negative"),
  active: z.boolean().optional().default(true),
  availability: z
    .object({
      days: z.array(z.string()).min(1),
      slots: z.array(z.string()).min(1),
    })
    .optional(),
});

export const appointmentSchema = z.object({
  patientId: z.string().min(1, "Patient is required"),
  doctorId: z.string().min(1, "Doctor is required"),
  department: z.string().min(1, "Department is required"),
  date: z.string().min(1, "Appointment date is required"),
  timeSlot: z.string().min(1, "Time slot is required"),
  reason: z.string().min(3, "Reason for visit is required"),
});

export const appointmentStatusSchema = z.object({
  status: z.enum(["BOOKED", "CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED"]),
});

export const prescriptionItemSchema = z.object({
  medicine: z.string().min(1, "Medicine name is required"),
  dosage: z.string().min(1, "Dosage is required"),
  frequency: z.string().min(1, "Frequency is required"),
  duration: z.string().min(1, "Duration is required"),
});

export const consultationSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required"),
  symptoms: z.string().min(2, "Symptoms are required"),
  diagnosis: z.string().min(2, "Diagnosis is required"),
  notes: z.string().optional().default(""),
  advice: z.string().min(2, "Clinical advice is required"),
  prescription: z.array(prescriptionItemSchema).default([]),
});

export const admissionSchema = z.object({
  patientId: z.string().min(1, "Patient is required"),
  doctorId: z.string().min(1, "Attending doctor is required"),
  bedId: z.string().min(1, "Available bed is required"),
  department: z.string().min(2, "Department is required"),
  reason: z.string().min(3, "Admission reason is required"),
});

export const bedStatusSchema = z.object({
  status: z.enum(["AVAILABLE", "OCCUPIED", "CLEANING", "MAINTENANCE"]),
});

export const billItemSchema = z.object({
  category: z.enum([
    "CONSULTATION",
    "ROOM_BED",
    "PROCEDURE",
    "LAB",
    "PHARMACY",
    "OTHER",
  ]),
  description: z.string().min(2, "Description is required"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitPrice: z.coerce.number().min(0, "Unit price cannot be negative"),
});

export const createBillSchema = z.object({
  patientId: z.string().min(1, "Patient is required"),
  admissionId: z.string().optional().nullable(),
  discount: z.coerce.number().min(0).default(0),
  taxPercent: z.coerce.number().min(0).max(30).default(0),
  items: z.array(billItemSchema).min(1, "Add at least one bill item"),
});

export const paymentSchema = z.object({
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  mode: z.enum(["CASH", "CARD", "UPI", "INSURANCE"]),
  reference: z.string().optional().default(""),
});

export const dischargeSchema = z.object({
  admissionId: z.string().min(1, "Admission ID is required"),
  finalDiagnosis: z.string().min(2, "Final diagnosis is required"),
  summary: z.string().min(5, "Discharge summary is required"),
  advice: z.string().min(3, "Post-discharge advice is required"),
  followUpDate: z.string().optional().nullable(),
  adminOverride: z.boolean().optional().default(false),
  overrideReason: z.string().optional().default(""),
});
