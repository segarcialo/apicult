import { and, or } from "graphql-shield";
// dependencies
import { camelCase, compact, endsWith, find, includes, isEmpty, map, snakeCase } from "lodash";

import { hashPassword } from "../lib/crypto/password";
// lib
import getNexusOptionsEnumType from "../lib/nexus/getNexusOptionsEnumType";
import pascalCase from "../lib/utils/pascalCase";
import { PersimonPolicy, PersimonPolicyList, PersimonPolicyNamesList } from "./Policy";

// types
import type { NexusEnumTypeDef } from "nexus/dist/core";
import type { Persimon } from "./Persimon";
import type { PersimonModel } from "./Model";
import type { PersimonScalar } from "./Scalar";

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
  | "jwt";

/**
 * Possible values a string PersimonAttribute with restricted values can have
 */
export interface PersimonModelAttributeOption {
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
 * Parameters for PersimonAttribute constructor
 */
export interface PersimonModelAttributeParams {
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
   * * `model`: Foreign key for another defined PersimonModel. A `model` string key with the foreign model name must be declared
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
   * Name of the PersimonModel the key of type `model` refers to.
   *
   * Ignored if `type` is not set to `model`.
   */
  model?: string;

  /**
   * Associated PersimonModel instance
   */
  _model?: PersimonModel;

  /**
   * Description for the attribute
   */
  description?: string;

  /**
   * If set to `true`, the field is not required in the API
   */
  allowNull?: boolean;

  /**
   * Default value for the attribute when none is defined
   */
  defaultsTo?: any;

  /**
   * If a string message is provided, attribute will be displayed as `@deprecated` in the GraphQL API
   * with the given message for deprecation reason
   */
  deprecated?: string;

  /**
   * If set to `true`, the attribute is required in mutations
   */
  required?: boolean;

  /**
   * If set to `true`, the attribute value cannot be repeated across all model records
   */
  unique?: boolean;

  /**
   * If set to `true`, Persimon will give an auto increment value (+1) from the previous record when it's created.
   *
   * Ignored if `type` is not set to `integer`.
   */
  autoIncrement?: boolean;

  /**
   * If set to `true`, Persimon will give the attribute the current timestamp value when it's created.
   *
   * Ignored if `type` is not set to `datetime`.
   */
  autoCreatedAt?: boolean;

  /**
   * If set to `true`, Persimon will give the attribute the current timestamp value when it's updated.
   *
   * Ignored if `type` is not set to `datetime`.
   */
  autoUpdatedAt?: boolean;

  /**
   * Possible value options the attribute can have.
   *
   * Ignored if `type` is not set to `string`.
   */
  options?: PersimonModelAttributeOption[];

  /**
   * If set to `true`, the attribute will not be returned in the GraphQL API by the blueprints.
   */
  private?: boolean;

  /**
   * If set to `true`, attribute will be accessible via API
   * If set to `false`, it will not (same behavior as `private: true`)
   * If set to an array of policies, they will be applied before returning the value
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
}

export class PersimonModelAttribute {
  // meta info
  name: string;
  columnName: string;
  description: string;
  model: PersimonModel;
  type: ModelAttributeType;
  private: boolean;
  params: PersimonModelAttributeParams;
  isPrimaryKey: boolean;
  policies: PersimonPolicyList;

  // specific options
  cuid: boolean;
  allowNull: boolean;
  defaultsTo: any;
  deprecation: string;
  required: boolean;
  unique: boolean;
  isArray: boolean;
  arrayDepth: number;
  autoIncrement: boolean;
  autoCreatedAt: boolean;
  autoUpdatedAt: boolean;
  options: PersimonModelAttributeOption[];

  // foreign relations
  foreignModelName: string;
  foreignAttributeName: string;
  foreignModel: PersimonModel;
  foreignModelPrimaryKey: PersimonModelAttribute;

  foreignReverseAttributeName: string;
  privateReverseAttribute: boolean;

  // definitions and meta
  scalar: PersimonScalar;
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
  constructor(params: PersimonModelAttributeParams) {
    this.params = params;
    this.name = camelCase(params.name);
    this.columnName = params.columnName || snakeCase(params.name);
    this.model = params._model;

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
      console.log(
        `⚠️ Model attribute ${this.model.name}.${this.name} arrayDepth set to 1 as arrayDepth > 1 is not supported for type \`${this.type}\`.`
      );
    }

    this.private =
      Boolean(params.private) ||
      this.type === "password" ||
      (typeof params.policies === "boolean" && !params.policies);

    this.unique = Boolean(this.unique);

    this.autoIncrement = params.autoIncrement && this.type === "integer";

    this.autoCreatedAt = this.type === "datetime" && params.autoCreatedAt;
    this.autoUpdatedAt = this.type === "datetime" && params.autoUpdatedAt;

    this.defaultsTo = params.defaultsTo;
    this.required =
      params.required ||
      (this.isPrimaryKey && !this.autoIncrement) ||
      (!params.allowNull &&
        !this.autoCreatedAt &&
        !this.autoUpdatedAt &&
        !this.autoIncrement &&
        !this.cuid &&
        this.type !== "uuid" &&
        params.defaultsTo === undefined);

    this.allowNull =
      !this.required ||
      this.autoIncrement ||
      params.allowNull ||
      this.defaultsTo === undefined ||
      this.autoCreatedAt ||
      this.autoUpdatedAt;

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
   * - Set `scalar` based on `persimon.scalars`
   */
  hydrate(persimon: Persimon, models: PersimonModel[]) {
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

    // Set `scalar` based on `persimon.scalars`
    this.scalar = find(persimon.scalars, (s) => s.persimonType === scalarName);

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
      : PersimonPolicy.hydratePolicies(persimon, this.params.policies || true);
  }

  getNexusTypeDefs() {
    return compact([this.nexusEnumTypeDef]);
  }

  getShieldRules(additionalOrPolicies: PersimonPolicyList[]) {
    if (this.private) {
      return {};
    }

    // Computed regular attribute rules without further references from other models/controllers

    let attributePolicies = PersimonPolicy.mergePolicies(
      this.policies,
      this.model.crud.read.policies
    );

    if (this.type === "model") {
      attributePolicies = PersimonPolicy.mergePolicies(
        attributePolicies,
        this.foreignModel.crud.read.policies
      );
    }

    const attributeRules = PersimonPolicy.toPolicyRules(attributePolicies);

    // Rules taking into account computed rules + additionalOrPolicies
    const rules = isEmpty(additionalOrPolicies)
      ? attributeRules
      : or(
          attributeRules,
          ...map(additionalOrPolicies, (p) => PersimonPolicy.toPolicyRules(p))
        );

    return {
      [this.model.name]: {
        [this.name]: rules,
        // If type === 'model' pointing to the same model, add reverse foreign attribute here
        ...(this.type === "model" &&
        !this.privateReverseAttribute &&
        this.foreignModel.name === this.model.name
          ? { [this.foreignReverseAttributeName]: rules }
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
    if (this.defaultsTo === undefined || this.isArray) {
      return null;
    }

    if (this.options) {
      // If options is set, default value is returned as a string without quotes
      // as it is an enum value, hence no quotes are expected from prisma
      return `@default(${this.defaultsTo})`;
    }

    return this.scalar.getPrismaDefaultDecorator(this.defaultsTo);
  }
}
