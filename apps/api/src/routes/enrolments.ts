import { Router } from "express";
import { z } from "zod";
import type { EnrolmentService } from "@godai/gran";
import type { JwtService } from "@godai/platform-kernel";
import { NotFoundError, UnauthorizedError } from "@godai/platform-kernel";
import { createAuthMiddleware, requireAccessToken } from "../middleware/auth.js";
import type { EnrolmentDto } from "@godai/gran";

const createEnrolmentSchema = z.object({
  userId: z.string().uuid(),
  courseId: z.string().uuid(),
});

function toEnrolmentResponse(enrolment: EnrolmentDto) {
  return {
    id: enrolment.id,
    userId: enrolment.userId,
    courseId: enrolment.courseId,
    currentWeek: enrolment.currentWeek,
    currentLesson: enrolment.currentLesson,
    status: enrolment.status,
    createdAt: enrolment.createdAt.toISOString(),
    updatedAt: enrolment.updatedAt.toISOString(),
  };
}

export function createEnrolmentsRouter(
  enrolmentService: EnrolmentService,
  jwtService: JwtService
): Router {
  const router = Router();
  const auth = createAuthMiddleware(jwtService);

  router.post("/", auth, requireAccessToken, async (req, res, next) => {
    try {
      const body = createEnrolmentSchema.parse(req.body);
      if (body.userId !== req.auth!.sub) {
        throw new UnauthorizedError("Cannot enrol on behalf of another user");
      }

      const enrolment = await enrolmentService.enrol(body.userId, body.courseId);
      res.status(201).json(toEnrolmentResponse(enrolment));
    } catch (error) {
      next(error);
    }
  });

  router.get("/:userId", auth, requireAccessToken, async (req, res, next) => {
    try {
      const userId = req.params.userId;
      if (userId !== req.auth!.sub) {
        throw new UnauthorizedError("Cannot view another user's enrolment");
      }

      const enrolment = await enrolmentService.getActiveEnrolment(userId);
      if (!enrolment) {
        throw new NotFoundError("No active enrolment");
      }

      res.json(toEnrolmentResponse(enrolment));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
