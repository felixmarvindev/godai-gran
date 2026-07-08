import { describe, expect, it } from "vitest";
import { JwtService } from "./jwt-service.js";

describe("JwtService", () => {
  const jwt = new JwtService("test-secret-min-16-chars");

  it("issues and verifies registration token", async () => {
    const { token } = await jwt.issueRegistrationToken("+254712345678");
    const payload = await jwt.verifyToken(token);
    expect(payload.msisdn).toBe("+254712345678");
    expect(payload.purpose).toBe("registration");
  });

  it("issues and verifies access token", async () => {
    const userId = "550e8400-e29b-41d4-a716-446655440000";
    const { token } = await jwt.issueAccessToken(userId, "+254712345678");
    const payload = await jwt.verifyToken(token);
    expect(payload.sub).toBe(userId);
    expect(payload.purpose).toBe("access");
  });
});
