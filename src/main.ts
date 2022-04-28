/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

// imports
// import type { Prisma } from "@prisma/client";

export { PersimonModel } from "./classes/Model";
export { PersimonQuery, PersimonMutation } from "./classes/Controller";
export { PersimonPolicy } from "./classes/Policy";
export { PersimonSeed } from "./classes/Seed";
export { PersimonCron } from "./classes/Cron";

// export { PersimonError } from "./classes/Error";

// scalars
// export const JSON = (input: any) => {
//   return input as Prisma.JsonObject;
// };

// utils
export { hashPassword, comparePassword } from "./lib/crypto/password";
export { encodeJWT, decodeJWT } from "./lib/crypto/jwt";
export type { EncodeJwtOptions, DecodeJwtOptions } from "./lib/crypto/jwt";

// types
export type {
  Persimon,
  PersimonParameters as PersimonParams,
  PersimonContext,
} from "./classes/Persimon";
export type {
  PersimonControllerArgs,
  PersimonControllerErrors,
} from "./classes/Controller";
export type { PersimonCronParams } from "./classes/Cron";
export { unauthorizedError, serverError, PersimonError } from "./classes/Error";

export { PersimonRESTController } from "./classes/RESTController";
export type { PersimonRESTControllerParams } from "./classes/RESTController";

import { PersimonFile } from "./classes/File";

const { getFilePath } = PersimonFile;
export { getFilePath, PersimonFile };
