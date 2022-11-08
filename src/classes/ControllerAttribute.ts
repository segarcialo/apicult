import {
  camelCase,
  endsWith,
  find,
  flatten,
  has,
  includes,
  isEmpty,
  map,
  memoize,
  reduce,
} from "lodash";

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

export type ControllerArgType = ControllerAttributeType;
export type ControllerOutputType = Exclude<ControllerAttributeType, "file">;

export type ControllerAttributeMetaType = "arg" | "output";
export type ComputedControllerType<T extends ControllerAttributeMetaType> =
  T extends "arg" ? ControllerArgType : ControllerOutputType;

export type ModelIncludeOption = Record<string, boolean | any>;

export type RecursiveModelIncludeOption = Record<
  string,
  boolean | ModelIncludeOption
>;

/**
 * Input or output for a single Controller
 */
export interface ControllerAttributeParams<
  T extends ControllerAttributeMetaType
> {
  /**
   * Custom name for the controller input or output.
   */
  name?: string;

  /**
   * Optional description of the field
   */
  description?: string;

  /**
   * Is it required to call the controller or to return it inside the success response?
   */
  required?: boolean;

  type: ComputedControllerType<T>;

  /**
   * If set to `true`, attribute will be accessible via API
   * If set to `false`, it will not (same behavior as `private: true`)
   * If set to an array of policies, they will be applied before returning the value
   *
   * Defaults to `true`.
   */
  policies?: PolicyNamesList;

  /**
   * List of MIME types accepted for uploads.
   *
   * Ignored if `type` is not set to `file`.
   */
  acceptedMimeTypes?: string[];

  /**
   * List of MIME types ignored for uploads.
   *
   * Ignored if `type` is not set to `file` or if `acceptedMimeTypes` is set.
   */
  ignoredMimeTypes?: string[];

  /**
   * If set to `true`, the uploaded file will be saved into the filesystem
   *
   * Enable with caution, as it can be a security risk.
   *
   * Ignored if `type` is not set to `file`.
   */
  saveOnUpload?: boolean;

  /**
   * Directory to upload file. If none is set, default uploadDir will be used.
   *
   * Ignored if `type` is not set to `file`.
   */
  uploadDir?: string;

  /**
   * Upload file using hashed directory architecture.
   *
   * Defaults to `true` and ignored if `type` is not set to `file`.
   */
  uploadAsHashedDirectory?: boolean;

  /**
   * Name of the associated Model
   *
   * Ignored if `type` is not set to `model`
   */
  model?: string;

  /**
   * Name of foreign attribute models to populate in Prisma calls when attribute is passed as `args`
   *
   * Ignored if `type` is not set to `model` or `modelRawInclude` is set
   */
  modelPopulate?: string | string[];

  /**
   * Raw `include` Prisma object passed to Prisma calls when attribute is passed as `args`
   *
   * Ignored if `type` is not set to `model`
   */
  modelRawInclude?: RecursiveModelIncludeOption;

  /**
   * Name of the associated Struct
   *
   * Ignored if `type` is not set to `struct`
   */
  struct?: string;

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
/**
 * Input or output for a single Controller
 *
 * @export
 * @class ControllerAttribute
 */
export class ControllerAttribute<T extends ControllerAttributeMetaType> {
  params: ControllerAttributeParams<T>;
  name: string;
  description: string;
  required: boolean;
  type: ControllerAttributeType;
  scalar: Scalar;
  controller: Controller<any, any>;
  policies: PolicyList;
  model: Model<any>;
  modelRawInclude?: RecursiveModelIncludeOption;
  struct: Struct;
  isArray: boolean;
  arrayDepth: number;
  metaType: ControllerAttributeMetaType;

  // uploads
  saveOnUpload: boolean;
  uploadDir: string;
  uploadAsHashedDirectory: boolean;
  acceptedMimeTypes: string[];
  ignoredMimeTypes: string[];

  constructor(
    params: ControllerAttributeParams<ControllerAttributeMetaType>,
    controller: Controller<any, any>,
    metaType: ControllerAttributeMetaType
  ) {
    this.params = params;
    this.controller = controller;
    this.metaType = metaType;

    this.name = camelCase(params.name);
    this.description = params.description || params.name;
    this.required = params.required ?? true;

    this.isArray = endsWith(params.type, "[]");
    this.arrayDepth = this.isArray ? params?.arrayDepth || 1 : 0;

    this.type = (
      this.isArray ? params.type.slice(0, -2) : params.type
    ).toLowerCase() as ControllerAttributeType;

    if (this.type === "file") {
      this.ignoredMimeTypes = params.ignoredMimeTypes;
      this.acceptedMimeTypes = params.acceptedMimeTypes;
      this.saveOnUpload = Boolean(params.saveOnUpload);
      this.uploadDir = params.uploadDir;
      this.uploadAsHashedDirectory = params.uploadAsHashedDirectory ?? true;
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
        (model) => model.name === pascalCase(this.params.model)
      );
      this.scalar = this.model
        ? this.model.attributes[this.model.primaryKey].scalar
        : this.scalar;

      if (this.params.modelRawInclude) {
        this.modelRawInclude = this.params.modelRawInclude;
      } else if (this.params.modelPopulate) {
        const computedModelRawInclude = reduce(
          flatten([this.params.modelPopulate]),
          (memo, item) => {
            const sanitizedAttributeName = camelCase(item);
            if (has(this.model.attributes, sanitizedAttributeName)) {
              return {
                ...memo,
                [sanitizedAttributeName]: true,
              };
            }

            return memo;
          },
          {} as RecursiveModelIncludeOption
        );

        this.modelRawInclude = isEmpty(computedModelRawInclude)
          ? undefined
          : computedModelRawInclude;
      } else {
        this.modelRawInclude = undefined;
      }
    }

    if (this.type === "struct") {
      this.struct = find(
        apicult.structs,
        (s) => s.name === pascalCase(this.params.struct)
      );
    }

    if (this.type === "file") {
      this.uploadDir = this.uploadDir || apicult.uploadsDir;
    }
  }

  getShieldRules() {
    return {
      [this.controller.nexusOutputTypeName]: {
        [this.name]: Policy.toPolicyRules(this.policies),
      },
    };
  }
}
