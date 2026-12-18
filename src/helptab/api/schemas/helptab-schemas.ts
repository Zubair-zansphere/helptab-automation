import { z } from 'zod';

export const AuthResponseSchema = z.object({
  accessToken: z.string().min(20),
  refreshToken: z.string().min(20),
  expiresIn: z.union([z.number(), z.string()]),
  isNewUser: z.boolean(),
  user: z.object({ id: z.string().uuid(), email: z.string().email().nullable().optional(), role: z.enum(['CUSTOMER', 'TECHNICIAN', 'ADMIN']) }).passthrough(),
});

export const SendOtpResponseSchema = z.object({
  message: z.string(),
  expiresInSeconds: z.number(),
  cooldownSeconds: z.number(),
  devOtp: z.string().regex(/^\d{6}$/).optional(),
});

export const ServiceabilitySchema = z.object({
  pincode: z.string(),
  isCovered: z.boolean(),
  isServiceable: z.boolean(),
  hasTechnicianCoverage: z.boolean(),
  activeTechnicianCount: z.number(),
  reason: z.string(),
}).passthrough();

export const SubServiceSchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  basePrice: z.union([z.string(), z.number()]),
  isActive: z.boolean(),
}).passthrough();

export const BookingSchema = z.object({
  id: z.string().uuid(),
  bookingNumber: z.string().regex(/^FH-\d{8}-\d{4,}$/),
  status: z.enum([
    'DRAFT', 'PENDING_PAYMENT', 'CONFIRMED', 'ASSIGNED', 'ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS',
    'PRICE_REVISION_PENDING', 'AWAITING_COMPLETION_VERIFICATION', 'COMPLETED', 'PENDING_COLLECTION', 'CANCELLED', 'FAILED',
  ]),
  scheduledSlot: z.string(),
  technicianId: z.string().uuid().nullable(),
}).passthrough();

export const AdditionalChargeSchema = z.object({ amount: z.number().positive(), reason: z.string().optional() });

export type Booking = z.infer<typeof BookingSchema> & Record<string, any>;
export type SubService = z.infer<typeof SubServiceSchema>;
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
