import { camelCase, endsWith, find } from "lodash";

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
   * Name of the associated Model
   *
   * Ignored if `type` is not set to `model`
   */
  model?: string;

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
  struct: Struct;
  isArray: boolean;
  arrayDepth: number;
  metaType: ControllerAttributeMetaType;

  // uploads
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
    }

    if (this.type === "struct") {
      this.struct = find(
        apicult.structs,
        (s) => s.name === pascalCase(this.params.struct)
      );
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
