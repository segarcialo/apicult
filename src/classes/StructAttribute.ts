import { NexusEnumTypeDef } from "nexus/dist/core";

import { Apicult, log } from "@/classes/Apicult";
import { Model } from "@/classes/Model";
import { Scalar } from "@/classes/Scalar";
import { Struct } from "@/classes/Struct";
import getNexusOptionsEnumType from "@/lib/nexus/getNexusOptionsEnumType";
import {
  camelCase,
  compact,
  get,
  isEmpty,
  pascalCase,
} from "@/lib/utils/lodash";

export type StructAttributeType =
  | "string" //
  | "string[]" //
  | "integer"
  | "integer[]"
  | "float"
  | "float[]"
  | "boolean"
  | "boolean[]"
  | "datetime"
  | "datetime[]"
  | "json"
  | "bigint"
  | "bigint[]"
  | "jwt"
  | "model"
  | "model[]"
  | "struct"
  | "struct[]";

export interface StructAttributeOption {
  /**
   * Actual value of the field
   */
  value: string;
  /**
   * Description for the value
   */
  description?: string;
}

export interface StructAttributeBaseParams {
  description?: string;
  required?: boolean;
  // type: StructAttributeType;
  // /**
  //  * Name of the associated Model
  //  *
  //  * Ignored if `type` is not set to `model`
  //  */
  // model?: string;

  // /**
  //  * Name of the associated Struct
  //  *
  //  * Ignored if `type` is not set to `struct`
  //  */
  // struct?: string;

  // /**
  //  * Depth of the array. Defaults to `1`
  //  * Ignored if `type` does not end with `[]`
  //  * Only valid for scalar types
  //  *
  //  * Ie. An attribute with type `string[]` and `arrayDepth = 3`
  //  * will be converted to `string[][][]`.
  //  */
  // arrayDepth?: number;
}

export interface StringStructAttributeParams extends StructAttributeBaseParams {
  type: "string";
  example?: string;
  options?: StructAttributeOption[];
}

export interface StringArrayStructAttributeParams
  extends StructAttributeBaseParams {
  type: "string[]";
  arrayDepth?: number;
  example?: string[];
}

export interface NumberStructAttributeParams extends StructAttributeBaseParams {
  type: "integer" | "float";
  example?: number;
}

export interface BigIntStructAttributeParams extends StructAttributeBaseParams {
  type: "bigint";
  example?: bigint | number;
}

export interface NumberArrayStructAttributeParams
  extends StructAttributeBaseParams {
  type: "integer[]" | "float[]";
  arrayDepth?: number;
  example?: number[];
}

export interface BigIntArrayStructAttributeParams
  extends StructAttributeBaseParams {
  type: "bigint[]";
  arrayDepth?: number;
  example?: (bigint | number)[];
}

export interface BooleanStructAttributeParams
  extends StructAttributeBaseParams {
  type: "boolean";
  example?: boolean;
}

export interface BooleanArrayStructAttributeParams
  extends StructAttributeBaseParams {
  type: "boolean[]";
  example?: boolean[];
}

export interface DatetimeStructAttributeParams
  extends StructAttributeBaseParams {
  type: "datetime";

  example?: Date;
}

export interface DatetimeArrayStructAttributeParams
  extends StructAttributeBaseParams {
  type: "datetime[]";
  example?: Date[];
}

export interface JsonStructAttributeParams extends StructAttributeBaseParams {
  type: "json";
  example?: Record<string, any>;
}

export interface ModelStructAttributeParams extends StructAttributeBaseParams {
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

export interface ModelArrayStructAttributeParams
  extends StructAttributeBaseParams {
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

export interface StructStructAttributeParams extends StructAttributeBaseParams {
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

export interface StructArrayStructAttributeParams
  extends StructAttributeBaseParams {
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

export type StructAttributeParams =
  | StringStructAttributeParams
  | StringArrayStructAttributeParams
  | NumberStructAttributeParams
  | BigIntStructAttributeParams
  | NumberArrayStructAttributeParams
  | BigIntArrayStructAttributeParams
  | BooleanStructAttributeParams
  | BooleanArrayStructAttributeParams
  | DatetimeStructAttributeParams
  | DatetimeArrayStructAttributeParams
  | JsonStructAttributeParams
  | ModelStructAttributeParams
  | ModelArrayStructAttributeParams
  | StructStructAttributeParams
  | StructArrayStructAttributeParams;

export class StructAttribute {
  params: StructAttributeParams;
  _struct: Struct;
  struct: Struct;
  foreignStruct: Struct;

  name: string;
  description: string;
  type: StructAttributeType;
  model: Model<any>;
  scalar: Scalar;
  isArray: boolean;
  required: boolean;
  arrayDepth: number;
  options: StructAttributeOption[];

  nexusInputTypeName: string;
  nexusOutputTypeName: string;
  nexusEnumTypeName: string;
  nexusEnumTypeDef: NexusEnumTypeDef<string>;

  constructor(params: StructAttributeParams, name: string, struct: Struct) {
    this.params = params;
    this._struct = struct;

    this.name = camelCase(name);
    this.description = params.description || this.name;
    this.required = params.required ?? true;

    this.isArray = params.type.endsWith("[]");
    this.arrayDepth = this.isArray ? get(params, "arrayDepth", 1) : 0;

    this.type = (
      this.isArray ? params.type.slice(0, -2) : params.type
    ).toLowerCase() as StructAttributeType;

    if (params.required && this.type === "struct") {
      log.warn(
        `💫 Struct attribute ${this._struct.name}.${this.name} set to required = false to prevent infinite loops!`
      );
      this.required = false;
    }

    const computedOptions =
      params.type === "string"
        ? get<StructAttributeOption[]>(params, "options", []).map((option) => ({
            value: option.value,
            description: option.description || option.value,
          }))
        : undefined;

    this.options = isEmpty(computedOptions) ? undefined : computedOptions;

    if (this.options) {
      this.nexusEnumTypeName =
        get(params, "enumTypeName") ||
        pascalCase(`${struct.name}_${this.name}_Enum`);
      this.nexusEnumTypeDef = getNexusOptionsEnumType(this);
    }
  }

  hydrate(apicult: Apicult, structs: Struct[]) {
    this.scalar = apicult.scalars.find((s) => s.apicultType === this.type);

    if (this.type === "model") {
      this.model = apicult.models.find(
        (model) => model.name === pascalCase(get(this.params, "model"))
      );
      this.scalar = this.model
        ? this.model.attributes[this.model.primaryKey].scalar
        : this.scalar;
      this.nexusInputTypeName = this.scalar.nexusInputTypeName;
      this.nexusOutputTypeName = this.scalar.nexusOutputTypeName;
    } else if (this.type === "struct") {
      this.struct = structs.find(
        (s) => s.name === pascalCase(get(this.params, "struct"))
      );

      if (!this.struct) {
        throw new Error(`Struct ${get(this.params, "struct")} does not exist`);
      }
    }

    this.nexusInputTypeName = this._struct.nexusInputTypeName;
    this.nexusOutputTypeName = this._struct.nexusOutputTypeName;
  }

  getNexusTypeDefs(): NexusEnumTypeDef<any>[] {
    return compact([this.nexusEnumTypeDef]);
  }
}
