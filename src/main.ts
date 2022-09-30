/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

export {
  Model,
  ModelParams,
  ModelRecord,
  ModelArgs,
  ModelChanges,
  ModelBeforeCreateParams,
  ModelAfterCreateParams,
  ModelBeforeUpdateParams,
  ModelAfterUpdateParams,
  ModelBeforeDeleteParams,
  ModelAfterDeleteParams,
  ModelTransformArgsParams,
  ModelTransformOutputParams,
} from "./classes/Model";
export {
  Query,
  Mutation,
  ControllerTransformArgsParams,
  ControllerTransformOutputParams,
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
export {
  ModelBlueprintType,
  ModelBlueprintCreateType,
  ModelBlueprintReadType,
  ModelBlueprintUpdateType,
  ModelBlueprintDeleteType,
} from "./classes/ModelBlueprint";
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
export { mergeFilters } from "./lib/utils/mergeFilters";

// types
export {
  Persimon,
  PersimonParameters,
  Context,
  PersimonAuthenticatedUser,
} from "./classes/Persimon";
export { PersimonError, PersimonErrorParams } from "./classes/PersimonError";

export {
  RestEndpoint,
  RestEndpointParams,
  RestEndpointArgs,
} from "./classes/RestEndpoint";

export {
  RestEndpointAttribute,
  RestEndpointAttributeParams,
} from "./classes/RestEndpointAttribute";

export {
  HttpMessages,
  HttpStatuses,
  RestResponse,
  RestResponseParams,
  successHttpResponse,
  badGatewayHttpResponse,
  badRequestHttpResponse,
  forbiddenHttpResponse,
  methodNotAllowedHttpResponse,
  notFoundHttpResponse,
  notImplementedHttpResponse,
  serverErrorHttpResponse,
  unauthorizedHttpResponse,
  fileDownloadHttpResponse,
  badRequestGraphQLResponse,
  unauthorizedGraphQLResponse,
  forbiddenGraphQLResponse,
  notFoundGraphQLResponse,
  methodNotAllowedGraphQLResponse,
  serverErrorGraphQLResponse,
  notImplementedGraphQLResponse,
  badGatewayGraphQLResponse,
} from "./classes/Responses";

import { File } from "./classes/File";

const { getFilePath } = File;
export { getFilePath, File };
