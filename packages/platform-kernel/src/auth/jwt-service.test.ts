import { describe, expect, it } from "vitest";
import { JwtService } from "./jwt-service.js";

describe("JwtService", () => {
  const jwt = new JwtService("test-secret-min-16-chars");

  it("issues and verifies registration token", async () => {
    const { token, purpose } = await jwt.issueRegistrationToken("+254712345678");
    expect(purpose).toBe("registration");
    const payload = await jwt.verifyToken(token);
    expect(payload.msisdn).toBe("+254712345678");
    expect(payload.purpose).toBe("registration");
    expect(payload.role).toBeUndefined();
  });

  it("issues and verifies access token with role claim", async () => {
    const userId = "550e8400-e29b-41d4-a716-446655440000";
    const { token, purpose, role } = await jwt.issueAccessToken(
      userId,
      "+254712345678",
      "smallholder"
    );
    expect(purpose).toBe("access");
    expect(role).toBe("smallholder");
    const payload = await jwt.verifyToken(token);
    expect(payload.sub).toBe(userId);
    expect(payload.purpose).toBe("access");
    expect(payload.role).toBe("smallholder");
  });

  it("carries admin role on access tokens", async () => {
    const { token, role } = await jwt.issueAccessToken(
      "550e8400-e29b-41d4-a716-446655440000",
      "+254712345678",
      "admin"
    );
    expect(role).toBe("admin");
    const payload = await jwt.verifyToken(token);
    expect(payload.role).toBe("admin");
  });
});
