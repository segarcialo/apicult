import type { Prisma } from "@prisma/client";

/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

// classes/Persimon
export type { Persimon } from "./classes/Persimon";
export type { PersimonOptions, PersimonContext } from "./classes/Persimon";

// classes/Model
export { PersimonModel } from "./classes/Model";

export const JSON = (input: any) => {
  return input as Prisma.JsonObject;
};

export { hashPassword } from "./lib/crypto/hashPassword";
export { comparePassword } from "./lib/crypto/comparePassword";
