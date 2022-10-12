/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

// Order is important for ESBuild
// Log must be first!
export {
  Log,
  LogFormat,
  LogLevel,
  LOG_LEVELS,
  LogColorMode,
  LogParams,
} from "@/classes/Log";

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
  ModelAllowRecordParams,
  ModelAllowRecordsParams,
  ModelIsAllowRecordNeededParams,
} from "@/classes/Model";
export {
  Query,
  Mutation,
  ControllerTransformArgsParams,
  ControllerTransformOutputParams,
  Controller,
} from "@/classes/Controller";
export {
  ControllerAttribute,
  ControllerAttributeParams,
  ControllerAttributeType,
} from "@/classes/ControllerAttribute";
export {
  Policy,
  PolicyParams,
  PolicyCache,
  PolicyList,
  PolicyNamesList,
  PolicyArgs,
} from "@/classes/Policy";
export {
  ModelBlueprintType,
  ModelBlueprintCreateType,
  ModelBlueprintReadType,
  ModelBlueprintUpdateType,
  ModelBlueprintDeleteType,
  ModelBlueprintOperation,
} from "@/classes/ModelBlueprint";
export { Seed, SeedParams, SeedOptions } from "@/classes/Seed";
export { Cron, CronParams } from "@/classes/Cron";
export { Struct, StructParams } from "@/classes/Struct";
export {
  StructAttribute,
  StructAttributeParams,
  StructAttributeType,
} from "@/classes/StructAttribute";

// utils
export { hashPassword, comparePassword } from "@/lib/crypto/password";
export {
  encodeJWT,
  decodeJWT,
  EncodeJwtOptions,
  DecodeJwtOptions,
} from "@/lib/crypto/jwt";
export { mergeFilters } from "@/lib/utils/mergeFilters";

import { File } from "@/classes/File";

// types

export {
  Persimon,
  PersimonParameters,
  Context,
  PersimonAuthenticatedUser,
  DEFAULT_PERSIMON_PARAMETERS,
  log,
} from "@/classes/Persimon";

export { PersimonError, PersimonErrorParams } from "@/classes/PersimonError";

export {
  RestEndpoint,
  RestEndpointParams,
  RestEndpointArgs,
  RestEndpointMethod,
  RestEndpointValidation,
} from "@/classes/RestEndpoint";

export {
  RestEndpointAttribute,
  RestEndpointAttributeParams,
  RestEndpointAttributeKeyType,
  RestEndpointAttributeOption,
  RestEndpointAttributeType,
  RestEndpointAttributeValidation,
} from "@/classes/RestEndpointAttribute";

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
} from "@/classes/Responses";

export { FileConfig, FileParams } from "@/classes/File";

const { getFilePath } = File;
export { getFilePath, File };

export {
  LogFilenameFn,
  LogLevelConsoleMethod,
  LogOptions,
  LogTransport,
  LogTransportParams,
  LogTransportType,
} from "@/classes/LogTransport";

export { Trigger, TriggerParams, TriggerResolveFn } from "@/classeS/Trigger";
