import { camelCase, endsWith, find } from "lodash";

import pascalCase from "../lib/utils/pascalCase";
import { PersimonPolicy, PersimonPolicyList, PersimonPolicyNamesList } from "./Policy";
import { PersimonStruct } from "./Struct";

import type { Persimon } from "./Persimon";
import type { PersimonController } from "./Controller";
import type { PersimonScalar } from "./Scalar";
import type { PersimonModel } from "./Model";
export type PersimonControllerAttributeType =
  | "string"
  | "string[]"
  | "integer"
  | "integer[]"
  | "float"
  | "float[]"
  | "boolean"
  | "datetime"
  | "json"
  | "file"
  | "bigint"
  | "jwt"
  | "model"
  | "model[]"
  | "struct"
  | "struct[]";

/**
 * Input or output for a single PersimonController
 */
export interface PersimonControllerAttributeParams {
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
  allowNull?: boolean;

  /**
   * Value type. Options are:
   *
   * * `string`
   * * `integer`
   * * `float`
   * * `boolean`
   * * `datetime`: `Date` instance serialized into [ISOString format](https://developer.mozilla.org/es/docs/Web/JavaScript/Reference/Global_Objects/Date/toISOString)
   * * `json`: plain JSON object serialized into string
   */
  type: PersimonControllerAttributeType;

  /**
   * PersimonController instance attribute belongs to
   */
  _controller?: PersimonController;

  /**
   * If set to `true`, attribute will be accessible via API
   * If set to `false`, it will not (same behavior as `private: true`)
   * If set to an array of policies, they will be applied before returning the value
   *
   * Defaults to `true`.
   */
  policies?: PersimonPolicyNamesList;

  /**
   * If set to `true`, the uploaded file will be saved into the filesystem
   *
   * Enable with caution, as it can be a security risk.
   *
   * Ignored if `type` is not set to `file`.
   */
  saveOnUpload?: boolean;

  /**
   * List of MIME types allowed for uploads.
   *
   * Ignored if `type` is not set to `file`.
   */
  allowedMimeTypes?: string[];

  /**
   * List of MIME types ignored for uploads.
   *
   * Ignored if `type` is not set to `file` or if `allowedMimeTypes` is set.
   */
  ignoredMimeTypes?: string[];

  /**
   * Name of the associated PersimonModel
   *
   * Ignored if `type` is not set to `model`
   */
  model?: string;

  /**
   * Name of the associated PersimonStruct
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
 * Input or output for a single PersimonController
 *
 * @export
 * @class PersimonControllerAttribute
 */
export class PersimonControllerAttribute {
  params: PersimonControllerAttributeParams;
  name: string;
  description: string;
  required: boolean;
  type: PersimonControllerAttributeType;
  scalar: PersimonScalar;
  controller: PersimonController;
  policies: PersimonPolicyList;
  model: PersimonModel;
  struct: PersimonStruct;
  isArray: boolean;
  arrayDepth: number;

  // uploads
  saveOnUpload: boolean;
  allowedMimeTypes: string[];
  ignoredMimeTypes: string[];

  constructor(params: PersimonControllerAttributeParams) {
    this.params = params;
    this.controller = params._controller;

    this.name = camelCase(params.name);
    this.description = params.description || params.name;
    this.required = !Boolean(params.allowNull);

    this.isArray = endsWith(params.type, "[]");
    this.arrayDepth = this.isArray ? params?.arrayDepth || 1 : 0;

    this.type = (
      this.isArray ? params.type.slice(0, -2) : params.type
    ).toLowerCase() as PersimonControllerAttributeType;

    if (this.type === "file") {
      this.ignoredMimeTypes = params.ignoredMimeTypes;
      this.allowedMimeTypes = params.allowedMimeTypes;
      this.saveOnUpload = Boolean(params.saveOnUpload);
    }
  }

  hydrate(persimon: Persimon) {
    this.scalar = find(persimon.scalars, (s) => s.persimonType === this.type);
    this.policies = PersimonPolicy.hydratePolicies(
      persimon,
      this.params.policies || this.controller.params.policies || true
    );

    if (this.type === "model") {
      this.model = find(
        persimon.models,
        (model) => model.name === pascalCase(this.params.model)
      );
      this.scalar = this.model
        ? this.model.attributes[this.model.primaryKey].scalar
        : this.scalar;
    }

    if (this.type === "struct") {
      this.struct = find(
        persimon.structs,
        (s) => s.name === pascalCase(this.params.struct)
      );
    }
  }

  getShieldRules() {
    return {
      [this.controller.nexusOutputTypeName]: {
        [this.name]: PersimonPolicy.toPolicyRules(this.policies),
      },
    };
  }
}
