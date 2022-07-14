/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

export { Model } from "./classes/Model";
export { PersimonQuery, PersimonMutation } from "./classes/Controller";
export { ControllerAttribute } from "./classes/ControllerAttribute";
export { Policy } from "./classes/Policy";
export { Seed } from "./classes/Seed";
export { Cron } from "./classes/Cron";
export { Struct } from "./classes/Struct";
export { StructAttribute } from "./classes/StructAttribute";

// utils
export { hashPassword, comparePassword } from "./lib/crypto/password";
export { encodeJWT, decodeJWT } from "./lib/crypto/jwt";
export type { EncodeJwtOptions, DecodeJwtOptions } from "./lib/crypto/jwt";

// types
export type {
  Persimon,
  PersimonParameters,
  PersimonContext,
} from "./classes/Persimon";
export type { ControllerArgs, ControllerErrors } from "./classes/Controller";
export type {
  ControllerAttributeParams,
  ControllerAttributeType,
} from "./classes/ControllerAttribute";
export type { CronParams } from "./classes/Cron";
export type { SeedParams } from "./classes/Seed";
export type { StructParams } from "./classes/Struct";
export type {
  StructAttributeParams,
  StructAttributeType,
} from "./classes/StructAttribute";
export { unauthorizedError, serverError, PersimonError } from "./classes/Error";

export { RestController } from "./classes/RESTController";
export type { RestControllerParams } from "./classes/RESTController";

import { File } from "./classes/File";

const { getFilePath } = File;
export { getFilePath, File };
