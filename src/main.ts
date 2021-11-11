import type { Prisma } from "@prisma/client";

/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

// classes/Persimon
export type { Persimon } from "./classes/Persimon";
export type { PersimonOptions, PersimonContext } from "./classes/Persimon";

// classes
export { PersimonModel } from "./classes/Model";
export { PersimonController } from "./classes/Controller";

export const JSON = (input: any) => {
  return input as Prisma.JsonObject;
};

export { hashPassword } from "./lib/crypto/hashPassword";
export { comparePassword } from "./lib/crypto/comparePassword";
