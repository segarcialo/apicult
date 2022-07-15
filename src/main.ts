/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

export { Model, ModelParams, ModelRecord } from "./classes/Model";
export {
  Query,
  Mutation,
  QueryArgs,
  QueryOutput,
  QueryParams,
  MutationArgs,
  MutationOutput,
  MutationParams,
} from "./classes/Controller";
export {
  ControllerAttribute,
  ControllerAttributeParams,
  ControllerAttributeType,
} from "./classes/ControllerAttribute";
export {
  Policy,
  PolicyParams,
  PolicyCache,
  PolicyList,
  PolicyNamesList,
} from "./classes/Policy";
export { Seed, SeedParams, SeedOptions } from "./classes/Seed";
export { Cron, CronParams } from "./classes/Cron";
export { Struct, StructParams } from "./classes/Struct";
export {
  StructAttribute,
  StructAttributeParams,
  StructAttributeType,
} from "./classes/StructAttribute";

// utils
export { hashPassword, comparePassword } from "./lib/crypto/password";
export {
  encodeJWT,
  decodeJWT,
  EncodeJwtOptions,
  DecodeJwtOptions,
} from "./lib/crypto/jwt";

// types
export {
  Persimon,
  PersimonParameters,
  Context,
  PersimonAuthenticatedUser,
} from "./classes/Persimon";
export {
  PersimonError,
  PersimonErrorParams,
  badRequestGraphQLResponse,
  unauthorizedGraphQLResponse,
  forbiddenGraphQLResponse,
  notFoundGraphQLResponse,
  methodNotAllowedGraphQLResponse,
  serverErrorGraphQLResponse,
  notImplementedGraphQLResponse,
  badGatewayGraphQLResponse,
} from "./classes/PersimonError";

export {
  RestEndpoint,
  RestEndpointParams,
  RestEndpointArgs,
} from "./classes/RestEndpoint";

export {
  RestResponse,
  RestResponseParams,
  badGatewayHttpResponse,
  badRequestHttpResponse,
  forbiddenHttpResponse,
  methodNotAllowedHttpResponse,
  notFoundHttpResponse,
  notImplementedHttpResponse,
  serverErrorHttpResponse,
  unauthorizedHttpResponse,
} from "./classes/RestResponse";

export { HttpMessages, HttpStatuses } from "./classes/HTTPResponses";

import { File } from "./classes/File";

const { getFilePath } = File;
export { getFilePath, File };
