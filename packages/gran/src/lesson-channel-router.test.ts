import { describe, expect, it } from "vitest";
import {
  LESSON_DELIVERY_TEMPLATE_ID,
  lessonDeliveryIdempotencyKey,
  resolveLessonPushChannel,
} from "./lesson-channel-router.js";

describe("resolveLessonPushChannel", () => {
  it("routes WhatsApp opt-in to whatsapp (preferred)", () => {
    expect(resolveLessonPushChannel(true)).toBe("whatsapp");
  });

  it("routes non-opt-in to sms (TC-19)", () => {
    expect(resolveLessonPushChannel(false)).toBe("sms");
  });
});

describe("lessonDeliveryIdempotencyKey", () => {
  it("includes template-stable key parts", () => {
    expect(lessonDeliveryIdempotencyKey("u1", "l1", "sms")).toBe("lesson:u1:l1:sms");
    expect(lessonDeliveryIdempotencyKey("u1", "l1", "sms-fallback")).toBe(
      "lesson:u1:l1:sms-fallback"
    );
    expect(LESSON_DELIVERY_TEMPLATE_ID).toBe("gran_lesson_delivery_v1");
  });
});
