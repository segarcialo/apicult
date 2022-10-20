import { or } from "graphql-shield";
// dependencies
import {
  camelCase,
  compact,
  endsWith,
  find,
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
  | "password"
  | "file"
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

/**
 * Parameters for ApicultAttribute constructor
 */
export interface ModelAttributeParams {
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
   * Name of the relation column in the database for `model` type attributes.
   * Defaults to attribute name in snake_case + primary key of the foreign model.
   *
   * Ignored if `type` is not set to `model`.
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
   * Ignored if `type` is not set to `model`.
   *
   */
  reverseAttributeName?: string;

  /**
   * If set to `true`, the associated model attribute reverse relation will be private and hence not exposed to the API.
   * Defaults to `false`.
   *
   * Ignored if `type` is not set to `model`.
   */
  privateReverseAttribute?: boolean;

  /**
   * Value type. Options are:
   *
   * * `string`
   * * `integer`
   * * `float`
   * * `boolean`
   * * `datetime`: `Date` instance serialized into [ISOString format](https://developer.mozilla.org/es/docs/Web/JavaScript/Reference/Global_Objects/Date/toISOString)
   * * `json`: plain JSON object serialized into string
   * * `model`: Foreign key for another defined Model. A `model` string key with the foreign model name must be declared
   * * `password`: String value for password. This attribute will not be returned by the API and will be stored as an encrypted string in database
   *
   * `string[]`, `integer[]`, `float[]`, `boolean[]`, `datetime[]` array versions are also accepted.
   *
   * Prisma documentation on UUID and CUID:
   * https://www.prisma.io/docs/reference/api-reference/prisma-schema-reference#uuid
   * https://www.prisma.io/docs/reference/api-reference/prisma-schema-reference#cuid
   */
  type: ModelAttributeType;
  /**
   * Name of the Model the key of type `model` refers to.
   *
   * Ignored if `type` is not set to `model`.
   */
  model?: string;

  /**
   * Description for the attribute
   */
  description?: string;

  /**
   * Default value for the attribute when none is defined
   */
  defaultValue?: any;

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

  // /**
  //  * If set to `true`, Apicult will give an auto increment value (+1) from the previous record when it's created.
  //  *
  //  * Ignored if `type` is not set to `integer`.
  //  */
  // autoIncrement?: boolean;

  /**
   * If set to `true`, Apicult will give the attribute the current timestamp value when it's created.
   *
   * Ignored if `type` is not set to `datetime`.
   */
  autoCreatedAt?: boolean;

  /**
   * If set to `true`, Apicult will give the attribute the current timestamp value when it's updated.
   *
   * Ignored if `type` is not set to `datetime`.
   */
  autoUpdatedAt?: boolean;

  /**
   * Possible value options the attribute can have.
   *
   * Ignored if `type` is not set to `string`.
   */
  options?: ModelAttributeOption[];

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
   * If set to true, attribute will not be listed as an input of the creation blueprint
   */
  noCreateInput?: boolean;

  /**
   * If set to true, attribute will not be listed as an input of the update blueprint
   */
  noUpdateInput?: boolean;

  /**
   * Depth of the array. Defaults to `1`
   * Ignored if `type` does not end with `[]`.
   * Only valid for scalar types
   *
   * Ie. An attribute with type `string[]` and `arrayDepth = 3`
   * will be converted to `string[][][]`.
   */
  arrayDepth?: number;

  /**
   * Example value for the given attribute
   * Will be used in Swagger
   */
  example?: any;
}

export class ModelAttribute {
  // meta info
  name: string;
  columnName: string;
  description: string;
  model: Model;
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
  foreignModel: Model;
  foreignModelPrimaryKey: ModelAttribute;

  foreignReverseAttributeName: string;
  privateReverseAttribute: boolean;

  // definitions and meta
  scalar: Scalar;
  nexusEnumTypeName: string;
  nexusEnumTypeDef: NexusEnumTypeDef<string>;

  // uploads
  saveOnUpload: boolean;
  allowedMimeTypes: string[];
  ignoredMimeTypes: string[];

  // blueprints
  noCreateInput: boolean;
  noUpdateInput: boolean;
  noDistinct: boolean;

  /**
   * @name constructor
   * @param params {ImodelAttribute}
   */
  constructor(params: ModelAttributeParams, model: Model) {
    this.params = params;
    this.name = camelCase(params.name);
    this.columnName = params.columnName || snakeCase(params.name);
    this.model = model;
    this.example = params?.example;

    this.description = params.description || this.name;
    this.deprecation = params.deprecated || null;

    this.isArray = endsWith(params.type, "[]");
    this.arrayDepth = this.isArray ? params?.arrayDepth || 1 : 0;
    this.isPrimaryKey = this.name === this.model.primaryKey;

    if (params.type === "cuid") {
      this.cuid = true;
      this.type = "string";
    } else if (params.model) {
      this.type = "model";
      this.foreignModelName = pascalCase(params.model.trim());
      this.foreignReverseAttributeName =
        params.reverseAttributeName || this.model.reverseAttributeName;
      this.privateReverseAttribute =
        Boolean(params.privateReverseAttribute) || false;
    } else {
      this.type = (
        this.isArray ? params.type.slice(0, -2) : params.type
      ).toLowerCase() as ModelAttributeType;
    }

    if (this.type === "file") {
      this.foreignReverseAttributeName =
        params.reverseAttributeName || camelCase(this.model.pluralName);
      this.privateReverseAttribute = true;
      this.ignoredMimeTypes = params.ignoredMimeTypes;
      this.allowedMimeTypes = params.allowedMimeTypes;
      this.saveOnUpload = Boolean(params.saveOnUpload);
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
      this.type === "file" ||
      (typeof params.policies === "boolean" && !params.policies);

    this.unique = Boolean(this.unique);

    this.autoIncrement = this.type === "serial";

    if (this.autoIncrement) {
      this.type = "integer";
    }

    this.autoCreatedAt = this.type === "datetime" && params.autoCreatedAt;
    this.autoUpdatedAt = this.type === "datetime" && params.autoUpdatedAt;

    this.defaultValue = params.defaultValue;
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

    this.options =
      this.type !== "string" || isEmpty(params.options)
        ? null
        : map(params.options, (option) => ({
            value: option.value,
            description: option.description || option.value,
          }));

    if (this.options) {
      this.nexusEnumTypeDef = getNexusOptionsEnumType(this);
      this.nexusEnumTypeName = this.nexusEnumTypeDef.name;
    }

    this.noCreateInput = Boolean(params?.noCreateInput);
    this.noUpdateInput = Boolean(params?.noUpdateInput);
    this.noDistinct =
      this.private ||
      this.type === "model" ||
      this.type === "file" ||
      this.autoIncrement;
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
  hydrate(apicult: Apicult, models: Model[]) {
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
        this.params.relationAttributeName ||
        snakeCase(`${this.name}_${this.foreignModelPrimaryKey.name}`);

      // If reverse attribute needs to be exposed in the API,
      // add it to `foreignReverseAttributes` of the foreign model

      if (!this.privateReverseAttribute) {
        foreignModel.foreignReverseAttributes.push(this);
      }

      scalarName = this.foreignModelPrimaryKey.type;
    }

    // Set `scalar` based on `apicult.scalars`
    this.scalar = find(apicult.scalars, (s) => s.apicultType === scalarName);

    this.example = this.example ?? this.scalar.example;

    if (this.type === "file") {
      this.foreignModel = this.scalar.model;
      this.foreignModelPrimaryKey =
        this.foreignModel.attributes[this.foreignModel.primaryKey];
      this.foreignAttributeName = snakeCase(
        `${this.name}_${this.foreignModelPrimaryKey.name}`
      );
      this.foreignModelName = this.foreignModel.name;
    }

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
        !this.privateReverseAttribute &&
        this.foreignModel.name === this.model.name
          ? {
              [this.foreignReverseAttributeName]: rules,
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
      !this.privateReverseAttribute &&
      this.foreignModel.name !== this.model.name
        ? {
            [this.foreignModel.name]: {
              [this.foreignReverseAttributeName]: rules,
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
