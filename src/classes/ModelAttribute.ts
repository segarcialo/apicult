import { or } from "graphql-shield";
// dependencies
import {
  camelCase,
  compact,
  endsWith,
  find,
  get,
  includes,
  isArray,
  isEmpty,
  isUndefined,
  map,
  snakeCase,
} from "lodash";

import { hashPassword } from "@/lib/crypto/password";
// lib
import getNexusOptionsEnumType from "@/lib/nexus/getNexusOptionsEnumType";
import pascalCase from "@/lib/utils/pascalCase";

import { Apicult, log } from "./Apicult";
import { Policy, PolicyList, PolicyNamesList } from "./Policy";

// types
import type { NexusEnumTypeDef } from "nexus/dist/core";
import type { Model } from "./Model";
import type { Scalar } from "./Scalar";
export type ModelAttributeType =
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
  | "model"
  | "model[]"
  | "password"
  | "uuid"
  | "cuid"
  | "bigint"
  | "bigint[]"
  | "jwt"
  | "serial";

/**
 * Possible values a string ApicultAttribute with restricted values can have
 */
export interface ModelAttributeOption {
  /**
   * Actual value of the field
   */
  value: string;
  /**
   * Description for the value
   */
  description?: string;
}

export interface ModelAttributeBaseParams {
  /**
   * Name of the attribute
   */
  name?: string;

  /**
   * Name of the field in the database.
   * Defaults to attribute name in snake_case.
   */
  columnName?: string;

  /**
   * Description for the attribute
   */
  description?: string;

  /**
   * If a string message is provided, attribute will be displayed as `@deprecated` in the GraphQL API
   * with the given message for deprecation reason
   */
  deprecated?: string;

  /**
   * If set to `true`, the attribute is required and can not be null
   */
  required?: boolean;

  /**
   * If set to `true`, the attribute value cannot be repeated across all model records
   */
  unique?: boolean;

  /**
   * If set to `true`, the attribute will not be returned in the GraphQL API by the blueprints.
   */
  private?: boolean;

  /**
   * If set to `true`, attribute will be accessible via API
   * If set to `false`, it will not (same behavior as `private: true`)
   * If set to an array of policies, they will be applied before returning the value
   */
  policies?: PolicyNamesList;

  /**
   * If set to true, attribute will not be listed as an input of the creation blueprint
   */
  noCreateInput?: boolean;

  /**
   * If set to true, attribute will not be listed as an input of the update blueprint
   */
  noUpdateInput?: boolean;
}

export interface StringModelAttributeParams extends ModelAttributeBaseParams {
  type: "string";
  example?: string;
  defaultValue?: string;
  options?: ModelAttributeOption[];

  /**
   * Name for the generated GraphQL Enum type
   *
   * Ignored if `options` is not set
   */
  enumTypeName?: string;
}

export interface PasswordModelAttributeParams extends ModelAttributeBaseParams {
  type: "password";
  private?: true;
}

export interface UuidModelAttributeParams extends ModelAttributeBaseParams {
  type: "uuid";
}

export interface CuidModelAttributeParams extends ModelAttributeBaseParams {
  type: "cuid";
}

export interface JwtModelAttributeParams extends ModelAttributeBaseParams {
  type: "jwt";
}

export interface StringArrayModelAttributeParams
  extends ModelAttributeBaseParams {
  type: "string[]";
  arrayDepth?: number;
  example?: string[];
  defaultValue?: string[];
}

export interface NumberModelAttributeParams extends ModelAttributeBaseParams {
  type: "integer" | "float" | "bigint";
  example?: number;
  defaultValue?: number;
}

export interface BigIntModelAttributeParams extends ModelAttributeBaseParams {
  type: "bigint";
  example?: bigint | number;
  defaultValue?: bigint | number;
}

export interface SerialModelAttributeParams extends ModelAttributeBaseParams {
  type: "serial";
  required?: true;
}

export interface NumberArrayModelAttributeParams
  extends ModelAttributeBaseParams {
  type: "integer[]" | "float[]";
  arrayDepth?: number;
  example?: number[];
  defaultValue?: number[];
}

export interface BigIntArrayModelAttributeParams
  extends ModelAttributeBaseParams {
  type: "bigint[]";
  arrayDepth?: number;
  example?: (bigint | number)[];
  defaultValue?: (bigint | number)[];
}

export interface BooleanModelAttributeParams extends ModelAttributeBaseParams {
  type: "boolean";
  example?: boolean;
  defaultValue?: boolean;
}

export interface BooleanArrayModelAttributeParams
  extends ModelAttributeBaseParams {
  type: "boolean[]";
  example?: boolean[];
  defaultValue?: boolean[];
}

export interface DatetimeModelAttributeParams extends ModelAttributeBaseParams {
  type: "datetime";
  /**
   * If set to `true`, Apicult will give the attribute the current timestamp value when it's created.
   */
  autoCreatedAt?: boolean;

  /**
   * If set to `true`, Apicult will give the attribute the current timestamp value when it's updated.
   */
  autoUpdatedAt?: boolean;

  example?: Date;
  defaultValue?: Date;
}

export interface DatetimeArrayModelAttributeParams
  extends ModelAttributeBaseParams {
  type: "datetime[]";
  example?: Date[];
  defaultValue?: Date[];
}

export interface JsonModelAttributeParams extends ModelAttributeBaseParams {
  type: "json";
  example?: Record<string, any>;
  defaultValue?: Record<string, any>;
}

export interface ForeignModelAttributeParams extends ModelAttributeBaseParams {
  type: "model";

  /**
   * Name of the Model the key of type `model` refers to.
   */
  model: string;

  /**
   * Name of the relation column in the database for `model` type attributes.
   * Defaults to attribute name in snake_case + primary key of the foreign model.
   *
   * Example:
   *
   * Model `Ticket` has an attribute `author` pointing to `User`:
   * ```json
   * // `Ticket.attributes.author`:
   * {
   *  "author": {
   *    "type": "model",
   *    "model": "User"
   * }
   * // `User.primaryKey
   * {
   *   "primaryKey": "username",
   * }
   * ```
   *
   * The default related column name for `Ticket` will be `author_username` and Prisma schema will look like this:
   * ```prisma
   *   assignee          User             @relation(fields: [assigneeUsername], references: [username])
   *   assignee_username String
   * ```
   */
  relationAttributeName?: string;

  /**
   * Name of the attribute for the associated foreign model reverse relation.
   * Defaults to a pluralized camelCased version of the model.
   *
   */
  reverseAttributeName?: string;

  /**
   * Name of the attribute for the associated foreign model reverse count relation.
   * Defaults to a pluralized camelCased version of the model + "Count"
   *
   */
  reverseCountAttributeName?: string;

  /**
   * If set to `true`, the associated model attribute reverse relation will be private and hence not exposed to the API.
   * Defaults to `false`.
   */
  privateReverseAttribute?: boolean;
}

export interface ForeignModelArrayAttributeParams
  extends ModelAttributeBaseParams {
  type: "model[]";

  /**
   * Name of the Model the key of type `model` refers to.
   */
  model: string;

  /**
   * Name of the attribute for the associated count relation.
   * Defaults to a pluralized camelCased version of the model + "Count"
   *
   */
  countAttributeName?: string;
}

export type ModelAttributeParams =
  | StringModelAttributeParams
  | PasswordModelAttributeParams
  | UuidModelAttributeParams
  | CuidModelAttributeParams
  | JwtModelAttributeParams
  | StringArrayModelAttributeParams
  | NumberModelAttributeParams
  | BigIntModelAttributeParams
  | NumberArrayModelAttributeParams
  | BigIntArrayModelAttributeParams
  | SerialModelAttributeParams
  | BooleanModelAttributeParams
  | BooleanArrayModelAttributeParams
  | DatetimeModelAttributeParams
  | DatetimeArrayModelAttributeParams
  | JsonModelAttributeParams
  | ForeignModelAttributeParams
  | ForeignModelArrayAttributeParams;

export class ModelAttribute {
  // meta info
  name: string;
  columnName: string;
  description: string;
  model: Model<any>;
  type: ModelAttributeType;
  private: boolean;
  params: ModelAttributeParams;
  isPrimaryKey: boolean;
  policies: PolicyList;
  example: any;

  // specific options
  cuid: boolean;
  defaultValue: any;
  hasDefaultValue: boolean;
  deprecation: string;
  required: boolean;
  unique: boolean;
  isArray: boolean;
  arrayDepth: number;
  autoIncrement: boolean;
  autoCreatedAt: boolean;
  autoUpdatedAt: boolean;
  options: ModelAttributeOption[];

  // foreign relations
  foreignModelName: string;
  foreignAttributeName: string;
  foreignModel: Model<any>;
  foreignModelPrimaryKey: ModelAttribute;
  foreignModelArrayCountAttributeName: string;
  relationAttributeName: string;

  foreignReverseAttributeName: string;
  foreignReverseCountAttributeName: string;
  privateReverseAttribute: boolean;

  // definitions and meta
  scalar: Scalar;
  nexusInputTypeName: string;
  nexusOutputTypeName: string;
  nexusEnumTypeName: string;
  nexusEnumTypeDef: NexusEnumTypeDef<string>;

  // uploads
  saveOnUpload: boolean;
  acceptedMimeTypes: string[];
  ignoredMimeTypes: string[];

  // blueprints
  noCreateInput: boolean;
  noUpdateInput: boolean;
  noDistinct: boolean;

  /**
   * @name constructor
   * @param params {ImodelAttribute}
   */
  constructor(params: ModelAttributeParams, model: Model<any>) {
    this.params = params;
    this.name = camelCase(params.name);
    this.columnName = params.columnName || snakeCase(params.name);
    this.model = model;

    this.example = get(params, "example") ?? undefined;

    this.description = params.description || this.name;
    this.deprecation = params.deprecated || null;

    this.isArray = endsWith(params.type, "[]");
    this.arrayDepth = this.isArray ? get(params, "arrayDepth") || 1 : 0;
    this.isPrimaryKey = this.name === this.model.primaryKey;

    if (params.type === "cuid") {
      this.cuid = true;
      this.type = "string";
    } else if (params.type === "model") {
      this.type = "model";
      this.foreignModelName = pascalCase(params.model.trim());
      this.foreignReverseAttributeName =
        params.reverseAttributeName || this.model.reverseAttributeName;
      this.foreignReverseCountAttributeName =
        params.reverseCountAttributeName ||
        camelCase(`${this.foreignReverseAttributeName}_count`);
      this.privateReverseAttribute =
        Boolean(params.privateReverseAttribute) || false;
    } else if (params.type === "model[]") {
      this.type = "model";
      this.foreignModelName = pascalCase(params.model.trim());
      this.foreignModelArrayCountAttributeName = camelCase(
        params.countAttributeName || `${this.name}_count`
      );
    } else {
      this.type = (
        this.isArray ? params.type.slice(0, -2) : params.type
      ).toLowerCase() as ModelAttributeType;
    }

    if (includes(["model", "file"], this.type) && this.arrayDepth > 1) {
      this.arrayDepth = 1;
      log.warn(
        `⚠️ Model attribute ${this.model.name}.${this.name} arrayDepth set to 1 as arrayDepth > 1 is not supported for type \`${this.type}\``
      );
    }

    this.private =
      Boolean(params.private) ||
      this.type === "password" ||
      this.type === "jwt" ||
      (typeof params.policies === "boolean" && !params.policies);

    this.unique = Boolean(this.unique);

    this.autoIncrement = this.type === "serial";

    if (this.autoIncrement) {
      this.type = "integer";
    }

    this.autoCreatedAt =
      this.type === "datetime" && Boolean(get(params, "autoCreatedAt"));
    this.autoUpdatedAt =
      this.type === "datetime" && Boolean(get(params, "autoUpdatedAt"));

    this.defaultValue = get(params, "defaultValue") ?? undefined;
    this.hasDefaultValue = !isUndefined(this.defaultValue);

    /**
     * Attribute is required when:
     * - `params.required` is explicitly set to `true`
     * - Is a non-serial primary key
     * - Is not an autoincrement, autotimestamp or cuid
     * - Has no default value
     * -
     */
    this.required =
      params.required ??
      ((this.isPrimaryKey && !this.autoIncrement) ||
        (!this.autoCreatedAt &&
          !this.autoUpdatedAt &&
          !this.autoIncrement &&
          !this.cuid &&
          this.type !== "uuid" &&
          !this.hasDefaultValue));

    const computedOptions =
      params.type === "string"
        ? map(get(params, "options"), (option) => ({
            value: option.value,
            description: option.description || option.value,
          }))
        : undefined;

    this.options = isEmpty(computedOptions) ? undefined : computedOptions;

    if (this.options) {
      this.nexusEnumTypeName =
        get(params, "enumTypeName") ||
        pascalCase(`${model.name}_${this.name}_Enum`);
      this.nexusEnumTypeDef = getNexusOptionsEnumType(this);
    }

    this.noCreateInput =
      Boolean(params?.noCreateInput) ||
      this.private ||
      (this.isPrimaryKey && this.autoIncrement);
    this.noUpdateInput =
      Boolean(params?.noUpdateInput) ||
      this.private ||
      (this.isPrimaryKey && this.autoIncrement);
    this.noDistinct =
      this.private || this.type === "model" || this.autoIncrement;
  }

  serialize(input: any) {
    if (this.type === "password") {
      return hashPassword(<string>input);
    }

    return input;
  }

  /**
   * - Create relations between ModelAttributes to populate foreign models
   * - Set `scalar` based on `apicult.scalars`
   */
  hydrate(apicult: Apicult, models: Model<any>[]) {
    let scalarName = this.type;

    if (this.type === "password") {
      scalarName = "string";
    }

    if (this.type === "model") {
      // Create relations between ModelAttributes to populate foreign models
      const foreignModel = find(
        models,
        (m) => m.name === this.foreignModelName
      );

      if (!foreignModel || !foreignModel.attributes[foreignModel.primaryKey]) {
        // If foreignModel or it's primary key are invalid,
        // an error is captured on associated model hydration
        // No need for more actions here
        return;
      }

      this.foreignModel = foreignModel;
      this.foreignModelPrimaryKey =
        foreignModel.attributes[foreignModel.primaryKey];
      this.foreignAttributeName =
        get(this.params, "relationAttributeName") ||
        `${this.name}_${this.foreignModelPrimaryKey.name}`;

      if (this.isArray) {
        this.columnName =
          this.params.columnName || snakeCase(this.foreignAttributeName);
      }

      // If reverse attribute needs to be exposed in the API,
      // add it to `foreignReverseAttributes` of the foreign model
      if (!this.privateReverseAttribute && !this.isArray) {
        foreignModel.foreignReverseAttributes.push(this);
      }

      scalarName = this.foreignModelPrimaryKey.type;
    }

    // Set `scalar` based on `apicult.scalars`
    this.scalar = find(apicult.scalars, (s) => s.apicultType === scalarName);

    this.nexusInputTypeName = this.options
      ? this.nexusEnumTypeName
      : this.scalar?.nexusInputTypeName;

    this.nexusOutputTypeName = this.options
      ? this.nexusEnumTypeName
      : this.scalar?.nexusOutputTypeName;

    this.example = this.example ?? this.scalar.example;

    // Set policies for the attribute
    // * If it's private, attribute is not accessible
    // * Otherwise, policies defined on the attribute are taken
    // * If no policy was defined, fall back to model read policies
    // * If it's a type = `model`, fall back to foreign model's read policies + model read policies

    this.policies = this.private
      ? false
      : Policy.hydratePolicies(apicult, this.params.policies || true);
  }

  getNexusTypeDefs() {
    return compact([this.nexusEnumTypeDef]);
  }

  getShieldRules(additionalOrPolicies: PolicyList[]) {
    if (this.private) {
      return {};
    }

    // Computed regular attribute rules without further references from other models/controllers

    let attributePolicies = Policy.mergePolicies(
      this.policies,
      this.model.crud.read.policies
    );

    if (this.type === "model") {
      attributePolicies = Policy.mergePolicies(
        attributePolicies,
        this.foreignModel.crud.read.policies
      );
    }

    const attributeRules = Policy.toPolicyRules(attributePolicies);

    // Rules taking into account computed rules + additionalOrPolicies
    const rules = isEmpty(additionalOrPolicies)
      ? attributeRules
      : or(
          attributeRules,
          ...map(additionalOrPolicies, (p) => Policy.toPolicyRules(p))
        );

    return {
      [this.model.name]: {
        [this.name]: rules,
        // If type === 'model' pointing to the same model, add reverse foreign attribute here
        ...(this.type === "model" &&
        !this.isArray &&
        !this.privateReverseAttribute &&
        this.foreignModel.name === this.model.name
          ? {
              [this.foreignReverseAttributeName]: rules,
              [this.foreignReverseCountAttributeName]: rules,
            }
          : {}),

        // Foreign attribute name `${attribute_name}_${foreignAttribute_pkName}`
        ...(this.type === "model"
          ? {
              [this.foreignAttributeName]: rules,
            }
          : {}),
      },
      // If type === 'model' pointing to another model
      ...(this.type === "model" &&
      !this.isArray &&
      !this.privateReverseAttribute &&
      this.foreignModel.name !== this.model.name
        ? {
            [this.foreignModel.name]: {
              [this.foreignReverseAttributeName]: rules,
              [this.foreignReverseCountAttributeName]: rules,
            },
          }
        : {}),
    };
  }

  getPrismaDefaultDecorator() {
    if (!this.hasDefaultValue) {
      return null;
    }

    if (this.options && this.defaultValue) {
      // If options is set, default value is returned as a string without quotes
      // as it is an enum value, hence no quotes are expected from prisma
      return `@default(${this.defaultValue})`;
    }

    if (this.isArray && isArray(this.defaultValue)) {
      const values = map(this.defaultValue, (item) =>
        this.scalar.getPrismaDefaultDecoratorValue(item)
      );

      return `@default([${values.join(", ")}])`;
    }

    return this.scalar.getPrismaDefaultDecorator(this.defaultValue);
  }

  getPrismaAttributeName() {
    if (this.type === "model") {
      return this.foreignAttributeName;
    }

    return this.name;
  }

  getOpenApiAttributeSchema() {
    if (this.private) {
      return {};
    }

    /**
     * Model attributes will return two attributes:
     * - Full name refering to the full object
     * - PK for the foreign model
     */
    if (this.type === "model") {
      return {
        [this.name]: {
          $ref: `#/components/schemas/${this.foreignModel.openApiName}`,
        },
        [this.foreignAttributeName]: {
          description: this.description,
          type: this.foreignModelPrimaryKey.scalar.openApiType,
          ...(this.foreignModelPrimaryKey.scalar.openApiFormat
            ? {
                format: this.foreignModelPrimaryKey.scalar.openApiFormat,
              }
            : {}),
        },
      };
    }

    const coreDefinition: Record<string, any> = {
      description: this.description,
      type: this.scalar.openApiType,
      ...(this.scalar.openApiFormat
        ? { format: this.scalar.openApiFormat }
        : {}),
      ...(this.options ? { enum: map(this.options, "value") } : {}),
      example: this.scalar.example,
    };

    if (this.isArray) {
      return {
        [this.name]: {
          type: "array",
          items: coreDefinition,
        },
      };
    }

    return {
      [this.name]: coreDefinition,
    };
  }
}
