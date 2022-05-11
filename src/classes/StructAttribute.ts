import { camelCase, endsWith, find, includes } from "lodash";

import pascalCase from "../lib/utils/pascalCase";
import { PersimonModel } from "./Model";
import { Persimon } from "./Persimon";
import { PersimonScalar } from "./Scalar";
import { PersimonStruct } from "./Struct";

export type PersimonStructAttributeType =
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

export interface PersimonStructAttributeParams {
  name?: string;
  description?: string;
  allowNull?: boolean;
  type: PersimonStructAttributeType;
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
   * Ignored if `type` does not end with `[]`
   * Only valid for scalar types
   *
   * Ie. An attribute with type `string[]` and `arrayDepth = 3`
   * will be converted to `string[][][]`.
   */
  arrayDepth?: number;
}

export class PersimonStructAttribute {
  params: PersimonStructAttributeParams;
  _struct: PersimonStruct;
  struct: PersimonStruct;
  foreignStruct: PersimonStruct;

  name: string;
  description: string;
  type: PersimonStructAttributeType;
  model: PersimonModel;
  scalar: PersimonScalar;
  isArray: boolean;
  required: boolean;
  arrayDepth: number;

  constructor(params: PersimonStructAttributeParams, struct: PersimonStruct) {
    this.params = params;
    this._struct = struct;

    this.name = camelCase(params.name);
    this.description = params.description || params.name;
    this.required = !Boolean(params.allowNull);

    this.isArray = endsWith(params.type, "[]");
    this.arrayDepth = this.isArray ? params?.arrayDepth || 1 : 0;

    this.type = (
      this.isArray ? params.type.slice(0, -2) : params.type
    ).toLowerCase() as PersimonStructAttributeType;

    if (params.allowNull && this.type === "struct") {
      console.log(
        `💫 Struct attribute ${this._struct.name}.${this.name} set to allowNull = true to prevent infinite loops!`
      );
      this.required = false;
    } else {
      this.required = !Boolean(params.allowNull);
    }
  }

  hydrate(persimon: Persimon, structs: PersimonStruct[]) {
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
        throw new Error(`Struct ${this.params.struct} does not exist.`);
      }
    }
  }
}
