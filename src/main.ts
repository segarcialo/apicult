/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

// imports
// import type { Prisma } from "@prisma/client";

export { PersimonModel } from "./classes/Model";
export { PersimonController } from "./classes/Controller";
export { PersimonPolicy } from "./classes/Policy";
// export { PersimonError } from "./classes/Error";

// scalars
// export const JSON = (input: any) => {
//   return input as Prisma.JsonObject;
// };

// utils
export { hashPassword, comparePassword } from "./lib/crypto/password";
export { encode, decode } from "./lib/crypto/jwt";

// types
export type {
  Persimon,
  PersimonParameters as PersimonParams,
  PersimonContext,
} from "./classes/Persimon";
export type {
  PersimonControllerInput,
  PersimonControllerOutput,
} from "./classes/Controller";
export type { PersimonPolicyResolver } from "./classes/Policy";
export { unauthorizedError, serverError } from "./classes/Error";
