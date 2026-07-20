import type { PrismaClient, User } from "@prisma/client";
import type { JwtService } from "../auth/jwt-service.js";
import { ConflictError, NotFoundError, UnauthorizedError, ValidationError } from "../errors.js";
import { normalizeMsisdn } from "../msisdn.js";
import type { OtpService } from "../otp/otp-service.js";
import type { AuthTokenResult } from "../auth/jwt-service.js";
import type { OtpSendResult } from "../otp/otp-service.js";
import type { RegisterUserInput, UserDto } from "./schemas.js";
import type { NationalIdCrypto } from "../pii/national-id-crypto.js";
import { CONSENT_POLICY_VERSION } from "../consent/policy-version.js";

function toUserDto(user: User, nationalIdCrypto: NationalIdCrypto): UserDto {
  return {
    id: user.id,
    msisdn: user.msisdn,
    fullName: user.fullName,
    nationalId: user.nationalId ? nationalIdCrypto.decrypt(user.nationalId) : null,
    countyId: user.countyId,
    userType: user.userType,
    isVerified: user.isVerified,
    registrationChannel: user.registrationChannel,
    createdAt: user.createdAt,
  };
}

export type UserRegisteredHandler = (user: UserDto) => void | Promise<void>;

export class IdentityService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly otpService: OtpService,
    private readonly jwtService: JwtService,
    private readonly nationalIdCrypto: NationalIdCrypto,
    private readonly onUserRegistered?: UserRegisteredHandler,
    private readonly consentPolicyVersion: string = CONSENT_POLICY_VERSION
  ) {}

  async sendOtp(rawMsisdn: string): Promise<OtpSendResult> {
    const msisdn = normalizeMsisdn(rawMsisdn);
    return this.otpService.sendOtp(msisdn);
  }

  async verifyOtp(rawMsisdn: string, otp: string): Promise<AuthTokenResult> {
    const msisdn = normalizeMsisdn(rawMsisdn);
    const valid = await this.otpService.verifyOtp(msisdn, otp);
    if (!valid) {
      throw new ValidationError("Invalid or expired OTP");
    }

    const user = await this.prisma.user.findUnique({ where: { msisdn } });
    if (user) {
      return this.jwtService.issueAccessToken(user.id, msisdn, user.userType);
    }
    return this.jwtService.issueRegistrationToken(msisdn);
  }

  async register(input: RegisterUserInput, authMsisdn: string): Promise<UserDto> {
    if (input.msisdn !== authMsisdn) {
      throw new UnauthorizedError("MSISDN does not match verified token");
    }

    const existing = await this.prisma.user.findUnique({ where: { msisdn: input.msisdn } });
    if (existing) {
      throw new ConflictError("MSISDN already registered");
    }

    const nationalIdHash = this.nationalIdCrypto.hash(input.nationalId);
    const dupId = await this.prisma.user.findUnique({ where: { nationalIdHash } });
    if (dupId) {
      throw new ConflictError("National ID already registered");
    }

    const whatsappOptedIn = input.whatsappOptedIn ?? false;

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          msisdn: input.msisdn,
          fullName: input.fullName,
          nationalId: this.nationalIdCrypto.encrypt(input.nationalId),
          nationalIdHash,
          countyId: input.countyId,
          subcountyId: input.subcountyId,
          wardId: input.wardId,
          userType: input.userType,
          registrationChannel: input.registrationChannel,
          whatsappOptedIn,
          isVerified: true,
        },
      });

      await tx.consentLog.create({
        data: {
          userId: created.id,
          consentType: "registration",
          policyVersion: this.consentPolicyVersion,
          channel: input.registrationChannel,
        },
      });

      if (whatsappOptedIn) {
        await tx.consentLog.create({
          data: {
            userId: created.id,
            consentType: "whatsapp",
            policyVersion: this.consentPolicyVersion,
            channel: input.registrationChannel,
          },
        });
      }

      return created;
    });

    const dto = toUserDto(user, this.nationalIdCrypto);
    if (this.onUserRegistered) {
      await this.onUserRegistered(dto);
    }
    return dto;
  }

  /**
   * Agent-vouch identity recovery (ADR-002 / S10-05).
   * Records in-person National ID verification by a field agent.
   */
  async recordAgentVouch(input: {
    userId: string;
    agentId: string;
  }): Promise<{ id: string; userId: string; agentId: string; method: string; verifiedAt: Date }> {
    const user = await this.prisma.user.findUnique({ where: { id: input.userId } });
    if (!user) {
      throw new NotFoundError("User not found");
    }
    const agent = await this.prisma.user.findUnique({ where: { id: input.agentId } });
    if (!agent || (agent.userType !== "field_agent" && agent.userType !== "admin")) {
      throw new ValidationError("agentId must be a field_agent or admin user");
    }

    const row = await this.prisma.identityRecoveryLog.create({
      data: {
        userId: input.userId,
        agentId: input.agentId,
        method: "field_agent_vouch",
      },
    });

    return {
      id: row.id,
      userId: row.userId,
      agentId: row.agentId ?? input.agentId,
      method: row.method,
      verifiedAt: row.verifiedAt,
    };
  }

  /**
   * Admin MSISDN change after recovery vouch (ADR-002 / S10-05).
   * Writes msisdn_history and ensures an identity_recovery_logs row.
   */
  async changeMsisdn(input: {
    userId: string;
    newMsisdn: string;
    changedBy: string;
    reason?: string;
    recoveryLogId?: string;
    method?: "field_agent_vouch" | "admin_override";
  }): Promise<UserDto> {
    const newMsisdn = normalizeMsisdn(input.newMsisdn);
    const user = await this.prisma.user.findUnique({ where: { id: input.userId } });
    if (!user) {
      throw new NotFoundError("User not found");
    }
    if (user.msisdn === newMsisdn) {
      throw new ValidationError("newMsisdn matches current MSISDN");
    }
    const taken = await this.prisma.user.findUnique({ where: { msisdn: newMsisdn } });
    if (taken) {
      throw new ConflictError("MSISDN already registered");
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.recoveryLogId) {
        const log = await tx.identityRecoveryLog.findUnique({
          where: { id: input.recoveryLogId },
        });
        if (!log || log.userId !== input.userId) {
          throw new ValidationError("recoveryLogId does not match user");
        }
      } else {
        await tx.identityRecoveryLog.create({
          data: {
            userId: input.userId,
            agentId: input.method === "field_agent_vouch" ? input.changedBy : null,
            method: input.method ?? "admin_override",
          },
        });
      }

      await tx.msisdnHistory.create({
        data: {
          userId: input.userId,
          oldMsisdn: user.msisdn,
          newMsisdn,
          changedBy: input.changedBy,
          reason: input.reason?.trim() || "identity_recovery",
        },
      });

      return tx.user.update({
        where: { id: input.userId },
        data: { msisdn: newMsisdn },
      });
    });

    return toUserDto(updated, this.nationalIdCrypto);
  }

  async getByMsisdn(rawMsisdn: string): Promise<UserDto> {
    const msisdn = normalizeMsisdn(rawMsisdn);
    const user = await this.prisma.user.findUnique({ where: { msisdn } });
    if (!user) {
      throw new NotFoundError("User not found");
    }
    return toUserDto(user, this.nationalIdCrypto);
  }
}
