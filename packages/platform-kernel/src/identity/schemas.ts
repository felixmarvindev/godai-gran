import { z } from "zod";
import { normalizeMsisdn } from "../msisdn.js";

export const sendOtpSchema = z.object({
  msisdn: z.string().transform((v) => normalizeMsisdn(v)),
});

export const verifyOtpSchema = z.object({
  msisdn: z.string().transform((v) => normalizeMsisdn(v)),
  otp: z.string().regex(/^\d{4}$/, "OTP must be 4 digits"),
});

export const registerUserSchema = z.object({
  msisdn: z.string().transform((v) => normalizeMsisdn(v)),
  fullName: z.string().min(2).max(100),
  nationalId: z.string().min(6).max(20),
  countyId: z.number().int().positive(),
  subcountyId: z.number().int().positive().optional(),
  wardId: z.number().int().positive().optional(),
  userType: z.enum(["smallholder", "commercial", "agri_youth", "field_agent", "admin"]),
  registrationChannel: z.enum(["ussd", "web", "field_agent"]).default("web"),
  whatsappOptedIn: z.boolean().optional(),
});

export type RegisterUserInput = z.infer<typeof registerUserSchema>;

export interface UserDto {
  id: string;
  msisdn: string;
  fullName: string;
  nationalId: string | null;
  countyId: number | null;
  userType: string;
  isVerified: boolean;
  registrationChannel: string;
  createdAt: Date;
}
