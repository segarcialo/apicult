/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

export { PersimonModel } from "./classes/Model";
export { PersimonQuery, PersimonMutation } from "./classes/Controller";
export { PersimonControllerAttribute } from "./classes/ControllerAttribute";
export { PersimonPolicy } from "./classes/Policy";
export { PersimonSeed } from "./classes/Seed";
export { PersimonCron } from "./classes/Cron";
export { PersimonStruct } from "./classes/Struct";
export { PersimonStructAttribute } from "./classes/StructAttribute";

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
export type {
  PersimonControllerAttributeParams,
  PersimonControllerAttributeType,
} from "./classes/ControllerAttribute";
export type { PersimonCronParams } from "./classes/Cron";
export type { PersimonSeedParams } from "./classes/Seed";
export type { PersimonStructParams } from "./classes/Struct";
export type {
  PersimonStructAttributeParams,
  PersimonStructAttributeType,
} from "./classes/StructAttribute";
export { unauthorizedError, serverError, PersimonError } from "./classes/Error";

export { PersimonRESTController } from "./classes/RESTController";
export type { PersimonRESTControllerParams } from "./classes/RESTController";

import { PersimonFile } from "./classes/File";

const { getFilePath } = PersimonFile;
export { getFilePath, PersimonFile };
