// dependencies
import {
  camelCase,
  snakeCase,
  each,
  endsWith,
  isEmpty,
  map,
  find,
  compact,
} from "lodash";

// lib
import getNexusOptionsEnumType from "../lib/nexus/getNexusOptionsEnumType";
import { hashPassword } from "../lib/crypto/password";
import pascalCase from "../lib/utils/pascalCase";

// types
import type { NexusEnumTypeDef } from "nexus/dist/core";
import type { Persimon } from "./Persimon";
import type { PersimonModel } from "./Model";
import type { PersimonScalar } from "./Scalar";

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
   * Name of the column field in the database.
   * Defaults to attribute name in snake_case.
   */
  columnName?: string;

  /**
   * Name of the relation column field in the database for `model` type attributes.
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
   *   assignee          User             @relation(fields: [assignee_username], references: [username])
   *   assignee_username String
   * ```
   */
  relationColumnName?: string;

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
   * `string[]`, `integer[]`, `float[]`, `boolean[]` and `datetime[]` array versions are also accepted.
   */
  type:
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
    | "password";

  /**
   * Name of the PersimonModel the key of type `model` refers to.
   *
   * Only works if `type` is set to `model`.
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
   * Only works if `type` is set to `integer`.
   */
  autoIncrement?: boolean;

  /**
   * If set to `true`, Persimon will give the attribute the current timestamp value when it's created.
   *
   * Only works if `type` is set to `datetime`.
   */
  autoCreatedAt?: boolean;

  /**
   * Possible value options the attribute can have.
   *
   * Only works if `type` is set to `string`.
   */
  options?: PersimonModelAttributeOption[];

  /**
   * If set to `true`, the attribute will not be returned in the GraphQL API by the blueprints.
   */
  private?: boolean;
}

export class PersimonModelAttribute {
  // meta info
  name: string;
  columnName: string;
  description: string;
  model: PersimonModel;
  type: string;
  private: boolean;
  params: PersimonModelAttributeParams;
  isPrimaryKey: boolean;

  // specific options
  allowNull: boolean;
  defaultsTo: any;
  deprecation: string;
  required: boolean;
  unique: boolean;
  isArray: boolean;
  autoIncrement?: boolean;
  autoCreatedAt: boolean;
  options: PersimonModelAttributeOption[];

  // foreign relations
  foreignModelName: string;
  foreignColumnName: string;
  foreignModel: PersimonModel;
  foreignModelPrimaryKey: PersimonModelAttribute;

  // blueprints
  asCreateOneArg: boolean;

  // definitions and meta
  scalar: PersimonScalar;
  nexusEnumTypeName: string;
  nexusEnumTypeDef: NexusEnumTypeDef<string>;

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
    this.isPrimaryKey = this.name === this.model.primaryKey;

    if (params.model) {
      this.type = "model";
      this.foreignModelName = pascalCase(params.model);
    } else {
      this.type = (
        this.isArray ? params.type.slice(0, -2) : params.type
      ).toLowerCase();
    }

    this.private = Boolean(params.private) || this.type === "password";

    this.allowNull =
      !Boolean(params.required) &&
      Boolean(params.allowNull) &&
      !params.defaultsTo;

    this.unique = this.unique || false;

    this.autoIncrement = params.autoIncrement && this.type === "integer";

    this.autoCreatedAt = this.type === "datetime" && params.autoCreatedAt;

    this.required =
      params.required ||
      this.isPrimaryKey ||
      (!this.allowNull && !this.autoCreatedAt && !this.autoIncrement) ||
      this.model.primaryKey === this.name;

    this.asCreateOneArg = !this.autoIncrement && !this.autoCreatedAt;

    this.defaultsTo = params.defaultsTo;

    // TODO Check if `defaultsTo` is in `this.options`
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
    map(models, (model) => {
      each(model.attributes, (attribute) => {
        let scalarName = attribute.type;

        if (attribute.type === "password") {
          scalarName = "string";
        }

        if (attribute.type === "model") {
          // Create relations between ModelAttributes to populate foreign models
          const foreignModel = find(
            models,
            (m) => m.name === attribute.foreignModelName
          );

          if (
            !foreignModel ||
            !foreignModel.attributes[foreignModel.primaryKey]
          ) {
            // If foreignModel or it's primary key are invalid,
            // an error is captured on associated model hydration
            // No need for more actions here
            return;
          }

          attribute.foreignModel = foreignModel;
          attribute.foreignModelPrimaryKey =
            foreignModel.attributes[foreignModel.primaryKey];
          attribute.foreignColumnName =
            attribute.params.relationColumnName ||
            `${attribute.name}_${attribute.foreignModelPrimaryKey.name}`;

          scalarName = attribute.foreignModelPrimaryKey.type;
        }

        // Set `scalar` based on `persimon.scalars`
        attribute.scalar = find(
          persimon.scalars,
          (s) => s.persimonType === scalarName
        );
      });
    });
  }

  getNexusTypeDefs() {
    return compact([this.nexusEnumTypeDef]);
  }
}
