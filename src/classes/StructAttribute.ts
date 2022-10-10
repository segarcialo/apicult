import { camelCase, endsWith, find, includes } from "lodash";

import pascalCase from "@/lib/utils/pascalCase";

import { Model } from "./Model";
import { Persimon } from "./Persimon";
import { Scalar } from "./Scalar";
import { Struct } from "./Struct";

export type StructAttributeType =
  | "string"
  | "string[]"
  | "integer"
  | "integer[]"
  | "float"
  | "float[]"
  | "boolean"
  | "datetime"
  | "json"
  | "bigint"
  | "jwt"
  | "model"
  | "model[]"
  | "struct"
  | "struct[]";

export interface StructAttributeParams {
  name?: string;
  description?: string;
  required?: boolean;
  type: StructAttributeType;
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
   * Ignored if `type` does not end with `[]`
   * Only valid for scalar types
   *
   * Ie. An attribute with type `string[]` and `arrayDepth = 3`
   * will be converted to `string[][][]`.
   */
  arrayDepth?: number;
}

export class StructAttribute {
  params: StructAttributeParams;
  _struct: Struct;
  struct: Struct;
  foreignStruct: Struct;

  name: string;
  description: string;
  type: StructAttributeType;
  model: Model;
  scalar: Scalar;
  isArray: boolean;
  required: boolean;
  arrayDepth: number;

  constructor(params: StructAttributeParams, struct: Struct) {
    this.params = params;
    this._struct = struct;

    this.name = camelCase(params.name);
    this.description = params.description || params.name;
    this.required = params.required ?? true;

    this.isArray = endsWith(params.type, "[]");
    this.arrayDepth = this.isArray ? params?.arrayDepth || 1 : 0;

    this.type = (
      this.isArray ? params.type.slice(0, -2) : params.type
    ).toLowerCase() as StructAttributeType;

    if (params.required && this.type === "struct") {
      Persimon.log.warn(
        `💫 Struct attribute ${this._struct.name}.${this.name} set to required = false to prevent infinite loops!`
      );
      this.required = false;
    }
  }

  hydrate(persimon: Persimon, structs: Struct[]) {
    this.scalar = find(persimon.scalars, (s) => s.persimonType === this.type);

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
        structs,
        (s) => s.name === pascalCase(this.params.struct)
      );

      if (!this.struct) {
        throw new Error(`Struct ${this.params.struct} does not exist`);
      }
    }
  }
}
