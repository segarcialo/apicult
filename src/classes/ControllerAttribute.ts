import { camelCase, endsWith, find, flatten, get, isUndefined } from "lodash";

import pascalCase from "@/lib/utils/pascalCase";

import { Apicult } from "./Apicult";
import { Policy, PolicyList, PolicyNamesList } from "./Policy";
import { Struct } from "./Struct";

import type { Controller } from "./Controller";
import type { Scalar } from "./Scalar";
import type { Model } from "./Model";
export type ControllerAttributeType =
  | "string"
  | "string[]"
  | "integer"
  | "integer[]"
  | "float"
  | "float[]"
  | "boolean"
  | "boolean[]"
  | "datetime"
  | "datetime[]"
  | "json"
  | "file"
  | "bigint"
  | "bigint[]"
  | "jwt"
  | "model"
  | "model[]"
  | "struct"
  | "struct[]";

export type ModelIncludeOption = Record<string, boolean | any>;

export type RecursiveModelIncludeOption = Record<
  string,
  boolean | ModelIncludeOption
>;

/**
 * Input or output for a single Controller
 */

export type ControllerAttributeUnionParams =
  | StringControllerAttributeParams
  | JwtControllerAttributeParams
  | StringArrayControllerAttributeParams
  | NumberControllerAttributeParams
  | BigIntControllerAttributeParams
  | NumberArrayControllerAttributeParams
  | BigIntArrayControllerAttributeParams
  | BooleanControllerAttributeParams
  | BooleanArrayControllerAttributeParams
  | DatetimeControllerAttributeParams
  | DatetimeArrayControllerAttributeParams
  | JsonControllerAttributeParams
  | ModelControllerAttributeParams
  | ModelArrayControllerAttributeParams
  | StructControllerAttributeParams
  | StructArrayControllerAttributeParams;

export type ControllerAttributeMetaType = "arg" | "output";
export type ControllerAttributeParams<T extends ControllerAttributeMetaType> =
  T extends "arg"
    ? ControllerAttributeUnionParams | FileControllerAttributeParams
    : ControllerAttributeUnionParams;

export interface ControllerAttributeBaseParams {
  /**
   * Optional description of the field
   */
  description?: string;

  /**
   * Is it required to call the controller or to return it inside the success response?
   */
  required?: boolean;

  /**
   * If set to `true`, attribute will be accessible via API
   * If set to `false`, it will not (same behavior as `private: true`)
   * If set to an array of policies, they will be applied before returning the value
   *
   * Defaults to `true`.
   */
  policies?: PolicyNamesList;
}

export interface JwtControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "jwt";
}

export interface StringControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "string";
  example?: string;
  defaultValue?: string;
  options?: {
    /**
     * Actual value of the field
     */
    value: string;
    /**
     * Description for the value
     */
    description?: string;
  }[];
}

export interface StringArrayControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "string[]";
  arrayDepth?: number;
  example?: string[];
  defaultValue?: string[];
}

export interface NumberControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "integer" | "float";
  example?: number;
  defaultValue?: number;
}

export interface BigIntControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "bigint";
  example?: bigint | number;
  defaultValue?: bigint | number;
}

export interface NumberArrayControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "integer[]" | "float[]";
  arrayDepth?: number;
  example?: number[];
  defaultValue?: number[];
}

export interface BigIntArrayControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "bigint[]";
  arrayDepth?: number;
  example?: (bigint | number)[];
  defaultValue?: (bigint | number)[];
}

export interface BooleanControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "boolean";
  example?: boolean;
  defaultValue?: boolean;
}

export interface BooleanArrayControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "boolean[]";
  example?: boolean[];
  defaultValue?: boolean[];
}

export interface DatetimeControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "datetime";

  example?: Date;
  defaultValue?: Date;
}

export interface DatetimeArrayControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "datetime[]";
  example?: Date[];
  defaultValue?: Date[];
}

export interface JsonControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "json";
  example?: Record<string, any>;
  defaultValue?: Record<string, any>;
}

export interface ModelControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "model";

  /**
   * Name of the associated Model
   */
  model: string;

  /**
   * Name of foreign attribute models to populate in Prisma calls when attribute is passed as `args`
   */
  populate?: string | string[];
}

export interface ModelArrayControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "model[]";

  /**
   * Name of the associated Model
   */
  model: string;

  /**
   * Name of foreign attribute models to populate in Prisma calls when attribute is passed as `args`
   */
  populate?: string | string[];

  /**
   * Depth of the array. Defaults to `1`
   * Ignored if `type` does not end with `[]`.
   * Only valid for scalar types
   *
   * Ie. An attribute with type `string[]` and `arrayDepth = 3`
   * will be converted to `string[][][]`.
   */
  arrayDepth?: number;
}

export interface StructControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "struct";

  /**
   * Name of the associated Struct
   *
   * Ignored if `type` is not set to `struct`
   */
  struct: string;

  /**
   * Name of foreign attribute models to populate in Prisma calls when attribute is passed as `args`
   */
  populate?: string | string[];
}

export interface StructArrayControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "struct[]";

  /**
   * Name of the associated Struct
   *
   * Ignored if `type` is not set to `struct`
   */
  struct: string;

  /**
   * Name of foreign attribute models to populate in Prisma calls when attribute is passed as `args`
   */
  populate?: string | string[];

  /**
   * Depth of the array. Defaults to `1`
   * Ignored if `type` does not end with `[]`.
   * Only valid for scalar types
   *
   * Ie. An attribute with type `string[]` and `arrayDepth = 3`
   * will be converted to `string[][][]`.
   */
  arrayDepth?: number;
}

export interface FileControllerAttributeParams
  extends ControllerAttributeBaseParams {
  type: "file";

  /**
   * List of MIME types accepted for uploads.
   */
  acceptedMimeTypes?: string[];

  /**
   * List of MIME types ignored for uploads.
   */
  ignoredMimeTypes?: string[];

  /**
   * If set to `true`, the uploaded file will be saved into the filesystem
   *
   * Enable with caution, as it can be a security risk.
   */
  saveOnUpload?: boolean;

  /**
   * Delete file after resolving the controller
   *
   * Ignored if `saveOnUpload: false`
   */
  deleteAfterResolving?: boolean;

  /**
   * Directory to upload file. If none is set, default uploadDir will be used.
   */
  uploadDir?: string;

  /**
   * Upload file using hashed directory architecture.
   *
   * Defaults to `true` and ignored if `type` is not set to `file`.
   */
  uploadAsHashedDirectory?: boolean;
}

/**
 * Input or output for a single Controller
 *
 * @export
 * @class ControllerAttribute
 */
export class ControllerAttribute<T extends ControllerAttributeMetaType> {
  params: ControllerAttributeParams<"arg">;
  name: string;
  description: string;
  required: boolean;
  type: ControllerAttributeType;
  scalar: Scalar;
  controller: Controller<any, any>;
  policies: PolicyList;
  model: Model<any>;
  prismaInclude?: RecursiveModelIncludeOption;
  struct: Struct;
  isArray: boolean;
  arrayDepth: number;
  metaType: ControllerAttributeMetaType;
  defaultValue: any;
  hasDefaultValue: boolean;

  // uploads
  saveOnUpload: boolean;
  deleteAfterResolving: boolean;
  uploadDir: string;
  uploadAsHashedDirectory: boolean;
  acceptedMimeTypes: string[];
  ignoredMimeTypes: string[];

  constructor(
    params: ControllerAttributeParams<ControllerAttributeMetaType>,
    name: string,
    controller: Controller<any, any>,
    metaType: ControllerAttributeMetaType
  ) {
    this.params = params;
    this.controller = controller;
    this.metaType = metaType;

    this.name = camelCase(name);
    this.description = params.description || this.name;

    this.defaultValue = get(params, "defaultValue") ?? undefined;
    this.hasDefaultValue = !isUndefined(this.defaultValue);
    this.required = params.required ?? !this.hasDefaultValue;

    this.isArray = endsWith(params.type, "[]");
    this.arrayDepth = this.isArray ? get(params, "arrayDepth") || 1 : 0;

    this.type = (
      this.isArray ? params.type.slice(0, -2) : params.type
    ).toLowerCase() as ControllerAttributeType;

    if (this.type === "file") {
      this.ignoredMimeTypes = get(params, "ignoredMimeTypes");
      this.acceptedMimeTypes = get(params, "acceptedMimeTypes");
      this.saveOnUpload = Boolean(get(params, "saveOnUpload"));
      this.deleteAfterResolving =
        this.saveOnUpload && Boolean(get(params, "deleteAfterResolving"));
      this.uploadDir = get(params, "uploadDir");
      this.uploadAsHashedDirectory =
        get(params, "uploadAsHashedDirectory") ?? true;
    }
  }

  hydrate(apicult: Apicult) {
    this.scalar = find(apicult.scalars, (s) => s.apicultType === this.type);
    this.policies = Policy.hydratePolicies(
      apicult,
      this.params.policies || this.controller.params.policies || true
    );

    if (this.type === "model") {
      this.model = find(
        apicult.models,
        (model) => model.name === pascalCase(get(this.params, "model"))
      );
      this.scalar = this.model
        ? this.model.attributes[this.model.primaryKey].scalar
        : this.scalar;
    }

    if (this.type === "struct") {
      this.struct = find(
        apicult.structs,
        (s) => s.name === pascalCase(get(this.params, "struct"))
      );
    }

    if (this.type === "file") {
      this.uploadDir = this.uploadDir || apicult.uploadsDir;
    }

    this.prismaInclude = get(this.params, "populate")
      ? this.getRawPrismaInclude(
          flatten([get(this.params, "populate")]),
          apicult
        )
      : undefined;
  }

  getShieldRules() {
    return {
      [this.controller.nexusOutputTypeName]: {
        [this.name]: Policy.toPolicyRules(this.policies),
      },
    };
  }

  getRawPrismaInclude(populate: string[], apicult: Apicult) {
    if (this.type === "model") {
      return this.model.getRawPrismaInclude(populate, apicult);
    }

    if (this.type === "struct") {
      return this.struct.getRawPrismaInclude(populate, apicult);
    }

    return undefined;
  }
}
