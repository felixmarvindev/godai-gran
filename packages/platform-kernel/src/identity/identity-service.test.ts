import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { JwtService } from "../auth/jwt-service.js";
import { MemoryOtpStore } from "../otp/otp-store.js";
import { OtpService } from "../otp/otp-service.js";
import { createNationalIdCrypto, DEV_NATIONAL_ID_KEY } from "../pii/national-id-crypto.js";
import { IdentityService } from "./identity-service.js";

function createIdentityService(prisma: unknown) {
  const otp = new OtpService(new MemoryOtpStore(), true);
  const jwt = new JwtService("test-secret-min-16-chars");
  const nationalIdCrypto = createNationalIdCrypto(DEV_NATIONAL_ID_KEY);
  return new IdentityService(prisma as PrismaClient, otp, jwt, nationalIdCrypto);
}

describe("IdentityService", () => {
  it("verifyOtp returns registration token for new MSISDN", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    };
    const identity = createIdentityService(prisma);
    const send = await identity.sendOtp("+254712345678");
    const token = await identity.verifyOtp("+254712345678", send.devOtp!);
    expect(token.token).toBeTruthy();
    expect(token.purpose).toBe("registration");
    expect(token.expiresIn).toBeGreaterThan(0);
  });

  it("verifyOtp returns access token with role from userType", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "admin-1",
          msisdn: "+254712345678",
          userType: "admin",
        }),
      },
    };
    const identity = createIdentityService(prisma);
    const send = await identity.sendOtp("+254712345678");
    const token = await identity.verifyOtp("+254712345678", send.devOtp!);
    expect(token.purpose).toBe("access");
    expect(token.role).toBe("admin");
  });

  it("register encrypts national ID and returns decrypted DTO", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: "user-1",
          msisdn: data.msisdn,
          fullName: data.fullName,
          nationalId: data.nationalId,
          nationalIdHash: data.nationalIdHash,
          countyId: data.countyId,
          subcountyId: null,
          wardId: null,
          userType: data.userType,
          whatsappOptedIn: false,
          isVerified: true,
          registrationChannel: data.registrationChannel,
          status: "active",
          createdAt: new Date(),
        })),
      },
    };
    const identity = createIdentityService(prisma);
    const user = await identity.register(
      {
        msisdn: "+254712345678",
        fullName: "Jane Farmer",
        nationalId: "12345678",
        countyId: 1,
        userType: "smallholder",
        registrationChannel: "web",
      },
      "+254712345678"
    );
    expect(user.id).toBe("user-1");
    expect(user.nationalId).toBe("12345678");
    expect(user.isVerified).toBe(true);

    const createArg = (prisma.user.create as ReturnType<typeof vi.fn>).mock.calls[0]![0];
    expect(createArg.data.nationalId).toMatch(/^v1:/);
    expect(createArg.data.nationalIdHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("register rejects duplicate national ID hash", async () => {
    const prisma = {
      user: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce(null) // msisdn
          .mockResolvedValueOnce({ id: "other" }), // nationalIdHash
        create: vi.fn(),
      },
    };
    const identity = createIdentityService(prisma);
    await expect(
      identity.register(
        {
          msisdn: "+254712345678",
          fullName: "Jane Farmer",
          nationalId: "12345678",
          countyId: 1,
          userType: "smallholder",
          registrationChannel: "web",
        },
        "+254712345678"
      )
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });
});
