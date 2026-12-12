// __mocks__/@prisma/client.ts
// Manual Jest mock for `@prisma/client`. Jest automatically substitutes
// this file for the real package in every test (it lives in a __mocks__
// directory adjacent to node_modules — no explicit jest.mock() call
// needed anywhere application code imports `@prisma/client`).
//
// Every `new PrismaClient()` / singleton `prisma` import anywhere in the
// codebase (auth.routes, auth.middleware, user.routes, rbac.middleware,
// token.service) returns this SAME `prismaMock` object, so a test can
// configure a return value once and have every module observe it
// consistently — including calls made inside
// `prisma.$transaction(async (tx) => { ... })`.
//
// Test files import `prismaMock` directly from this file (relative path)
// rather than from "@prisma/client", so `tsc` — which has no notion of
// Jest's module-mocking indirection — can resolve the export normally.

export interface PrismaMockClient {
  user: {
    findUnique: jest.Mock;
    findUniqueOrThrow: jest.Mock;
    findMany: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  role: {
    upsert: jest.Mock;
  };
  userRole: {
    upsert: jest.Mock;
    delete: jest.Mock;
  };
  refreshToken: {
    create: jest.Mock;
    findUnique: jest.Mock;
    update: jest.Mock;
    updateMany: jest.Mock;
  };
  passwordResetToken: {
    create: jest.Mock;
    findUnique: jest.Mock;
    updateMany: jest.Mock;
  };
  workoutSession: {
    findFirst: jest.Mock;
    findUnique: jest.Mock;
    findMany: jest.Mock;
    updateMany: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  workoutSessionExercise: {
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  workoutPlanSession: {
    findUnique: jest.Mock;
  };
  workoutPlanSessionExercise: {
    findMany: jest.Mock;
  };
  workoutSet: {
    create: jest.Mock;
    aggregate: jest.Mock;
  };
  exercise: {
    findFirst: jest.Mock;
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  streak: {
    upsert: jest.Mock;
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  userProfile: {
    findUnique: jest.Mock;
    upsert: jest.Mock;
  };
  userPreference: {
    findUnique: jest.Mock;
    upsert: jest.Mock;
  };
  userHealthProfile: {
    findUnique: jest.Mock;
    upsert: jest.Mock;
  };
  userAllergy: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    delete: jest.Mock;
  };
  userMedicalNote: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    delete: jest.Mock;
  };
  badge: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    delete: jest.Mock;
  };
  achievement: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  wearableDailySummary: {
    findMany: jest.Mock;
    upsert: jest.Mock;
    count: jest.Mock;
  };
  coachProfile: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    upsert: jest.Mock;
    count: jest.Mock;
  };
  coachSpecialty: {
    findUnique: jest.Mock;
    create: jest.Mock;
    delete: jest.Mock;
  };
  goal: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  nutritionLog: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  gym: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  gymCheckIn: {
    findMany: jest.Mock;
    create: jest.Mock;
    count: jest.Mock;
  };
  workoutPlan: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  mealPlan: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  groceryPlan: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
  // Renamed from the security module's `coachClient` to match the
  // canonical schema's `CoachAssignment` model — see
  // docs/architecture/canonical-schema-decisions.md.
  coachAssignment: {
    findUnique: jest.Mock;
    findMany: jest.Mock;
    upsert: jest.Mock;
    update: jest.Mock;
    create: jest.Mock;
  };
  $transaction: jest.Mock;
}

export const prismaMock: PrismaMockClient = {
  user: {
    findUnique: jest.fn(),
    findUniqueOrThrow: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  role: {
    upsert: jest.fn(),
  },
  userRole: {
    upsert: jest.fn(),
    delete: jest.fn(),
  },
  refreshToken: {
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  passwordResetToken: {
    create: jest.fn(),
    findUnique: jest.fn(),
    updateMany: jest.fn(),
  },
  workoutSession: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  workoutSessionExercise: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  workoutPlanSession: {
    findUnique: jest.fn(),
  },
  workoutPlanSessionExercise: {
    findMany: jest.fn(),
  },
  workoutSet: {
    create: jest.fn(),
    aggregate: jest.fn(),
  },
  exercise: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  streak: {
    upsert: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  userProfile: {
    findUnique: jest.fn(),
    upsert: jest.fn(),
  },
  userPreference: {
    findUnique: jest.fn(),
    upsert: jest.fn(),
  },
  userHealthProfile: {
    findUnique: jest.fn(),
    upsert: jest.fn(),
  },
  userAllergy: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  userMedicalNote: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  badge: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  achievement: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  wearableDailySummary: {
    findMany: jest.fn(),
    upsert: jest.fn(),
    count: jest.fn(),
  },
  coachProfile: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    upsert: jest.fn(),
    count: jest.fn(),
  },
  coachSpecialty: {
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  goal: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  nutritionLog: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  gym: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  gymCheckIn: {
    findMany: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
  },
  workoutPlan: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  mealPlan: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  groceryPlan: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  coachAssignment: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
    create: jest.fn(),
  },
  $transaction: jest.fn(),
};

/**
 * Re-applies the `$transaction` and `PrismaClient` constructor
 * implementations. Called once at module load (below) AND from a global
 * `beforeEach` in tests/setup/mocks.ts, because jest.config.js sets
 * `resetMocks: true` — which wipes every mock's implementation
 * (including this one) before each test, not just its call history. That
 * reset is what's needed for `mockResolvedValueOnce` queues from a test
 * that exits early (e.g. a validation failure short-circuits before its
 * queued repository-layer mock is ever consumed) to never leak into the
 * next test, but it means this default implementation has to be
 * re-established every time too.
 */
export function installPrismaMockDefaults(): void {
  prismaMock.$transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === "function") {
      return (arg as (tx: PrismaMockClient) => unknown)(prismaMock);
    }
    return Promise.all(arg as Promise<unknown>[]);
  });

  // token.service.ts's `issueTokenPair` destructures `{ count }` off this
  // call's result to detect a lost compare-and-swap race (see the comment
  // there). A bare `jest.fn()` with no queued value resolves `undefined`,
  // which would throw on that destructure and turn every unrelated
  // refresh-rotation test into a 500 — default to the ordinary,
  // non-racing outcome so only tests that actually exercise the race need
  // to override it with `mockResolvedValueOnce({ count: 0 })`.
  prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

  // consumePasswordResetToken (password-reset.service.ts) destructures
  // `{ count }` off this call's result the same way - same default, same
  // reasoning.
  prismaMock.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });

  // WorkoutLogRepository.logCompletedSet computes the next setNumber from
  // this aggregate's `_max.setNumber` — default to "no sets logged yet"
  // (null) so tests that don't care about the exact setNumber (most of
  // them) don't all need to stub this individually.
  prismaMock.workoutSet.aggregate.mockResolvedValue({ _max: { setNumber: null } });
}

installPrismaMockDefaults();

export const PrismaClient: any = jest.fn().mockImplementation(() => prismaMock);

// Mirrors the `RoleCode` enum generated by Prisma from prisma/schema.prisma.
export const RoleCode = {
  ADMIN: "ADMIN",
  COACH: "COACH",
  SUBSCRIBER: "SUBSCRIBER",
  USER: "USER",
  GYM_PARTNER: "GYM_PARTNER",
  SUPPORT_OPS: "SUPPORT_OPS",
} as const;

// Mirrors the `ExerciseCategory` enum.
export const ExerciseCategory = {
  strength: "strength",
  cardio: "cardio",
  mobility: "mobility",
  recovery: "recovery",
  sport: "sport",
} as const;
