import type { Prisma } from "@prisma/client";

/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

// types
export type { Persimon } from "./classes/Persimon";
export type { PersimonOptions, PersimonContext } from "./classes/Persimon";

// classes
export { PersimonModel } from "./classes/Model";
export { PersimonController } from "./classes/Controller";

// scalars
export const JSON = (input: any) => {
  return input as Prisma.JsonObject;
};

// utils
export { hashPassword, comparePassword } from "./lib/crypto/password";
export { signJWT, verifyJWT } from './lib/crypto/jwt';
