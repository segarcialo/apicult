/**
 * Global exports for the `apicult` package
 *
 * import { whatever } from 'apicult'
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
  LogLevelSeverity,
} from "@/classes/Log";

export {
  Model,
  ModelParams,
  ModelRecord,
  ModelArgs,
  ModelTransformArgsParams,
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

export { File, FileConfig, FileInterface, FileParams } from "@/classes/File";

// types

export {
  Apicult,
  ApicultParameters,
  Context,
  ApicultAuthenticatedUser,
  DEFAULT_APICULT_PARAMETERS,
  log,
} from "@/classes/Apicult";

export { ApicultError, ApicultErrorParams } from "@/classes/ApicultError";

export {
  RestEndpoint,
  RestEndpointParams,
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
  badRequestHttpResponse,
  forbiddenHttpResponse,
  notFoundHttpResponse,
  serverErrorHttpResponse,
  unauthorizedHttpResponse,
  fileDownloadHttpResponse,
  badRequestGraphQLResponse,
  unauthorizedGraphQLResponse,
  forbiddenGraphQLResponse,
  notFoundGraphQLResponse,
  serverErrorGraphQLResponse,
} from "@/classes/Responses";

export {
  LogFilenameFn,
  LogLevelConsoleMethod,
  LogOptions,
  LogTransport,
  LogTransportParams,
  LogTransportType,
} from "@/classes/LogTransport";

export { Trigger, TriggerParams, TriggerResolveFn } from "@/classes/Trigger";

export { Nullable } from "@/lib/interfaces/Nullable";

export { ModelCrudPolicies } from "@/classes/ModelCrud";

export { View, ViewParams, ViewAttributeParams } from "@/classes/View";
