// dependencies
import {
  camelCase,
  each,
  endsWith,
  isEmpty,
  map,
  find,
  compact,
  includes,
  filter,
} from "lodash";

// lib
import getNexusOptionsEnumType from "../lib/nexus/getNexusOptionsEnumType";
import { hashPassword } from "../lib/crypto/password";

// types
import type { NexusEnumTypeDef } from "nexus/dist/core";
import type { Persimon } from "./Persimon";
import type { PersimonModel } from "./Model";
import type { PersimonScalar } from "./Scalar";
import type { PersimonPolicy } from "./Policy";

export interface PersimonModelAttributeOption {
  value: string;
  label?: string;
  description?: string;
}

export interface PersimonModelAttributeParams {
  name?: string;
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
    | "password";
  model?: string;
  _model?: PersimonModel;
  description?: string;
  allowNull?: boolean;
  defaultsTo?: any;
  deprecated?: string;
  required?: boolean;
  unique?: boolean;
  autoIncrement?: boolean;
  autoCreatedAt?: boolean;
  options?: PersimonModelAttributeOption[];
  private?: boolean;
  policies?: string[];
}

export class PersimonModelAttribute {
  // meta info
  name: string;
  description: string;
  model: PersimonModel;
  type: string;
  private: boolean;
  policyNames: string[];
  policies: PersimonPolicy[];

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
  foreignModel: PersimonModel;
  foreignModelPrimaryKey: PersimonModelAttribute;
  foreignFieldName: string;

  // blueprints
  asCreateOneArg: boolean;

  // definitions and meta
  scalar: PersimonScalar;
  nexusEnumType: string;
  nexusEnumTypeDef: NexusEnumTypeDef<string>;

  /**
   * @name constructor
   * @param params {ImodelAttribute}
   */
  constructor(params: PersimonModelAttributeParams) {
    this.name = camelCase(params.name);
    this.model = params._model;
    this.policyNames = params.policies || [];

    this.description = params.description || this.name;
    this.deprecation = params.deprecated || null;

    // TODO comprobar si el type es válido
    this.isArray = endsWith(params.type, "[]");

    if (params.model) {
      // TODO chequear si existe ese modelo concretos
      this.type = "model";
      this.foreignModelName = params.model;
    } else {
      // TODO Chequear que el type es válido
      // TODO El type no puede ser PK y array a la vez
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
      (!this.allowNull && !this.autoCreatedAt && !this.autoIncrement);

    this.asCreateOneArg = !this.autoIncrement && !this.autoCreatedAt;

    this.defaultsTo = params.defaultsTo;

    // TODO Comprobar si el defaultsTo está contenido en this.options
    this.options =
      this.type !== "string" || isEmpty(params.options)
        ? null
        : map(params.options, (option) => ({
            value: option.value,
            description: option.description || option.value,
          }));

    if (this.options) {
      this.nexusEnumTypeDef = getNexusOptionsEnumType(this);
      this.nexusEnumType = this.nexusEnumTypeDef.name;
    }
  }

  serialize(input: any) {
    if (this.type === "password") {
      return hashPassword(<string>input);
    }

    return input;
  }

  /**
   * @name hydrate
   *
   * - Create relations between ModelAttributes to populate foreignModels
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
          // Create relations between ModelAttributes to populate foreignModels
          const foreignModel = find(
            models,
            (m) => m.name === attribute.foreignModelName
          );

          attribute.foreignModel = foreignModel;
          attribute.foreignModelPrimaryKey =
            foreignModel.attributes[foreignModel.primaryKey];
          attribute.foreignFieldName = `${attribute.name}_${attribute.foreignModelPrimaryKey.name}`;

          scalarName = attribute.foreignModelPrimaryKey.type;
        }

        // Set `scalar` based on `persimon.scalars`
        attribute.scalar = find(
          persimon.scalars,
          (s) => s.persimonType === scalarName
        );

        // Set `policies` based on `persimon.policies`
        // Order is important!
        attribute.policies = compact(
          map(this.policyNames, (policyName) =>
            find(persimon.policies, (p) => p.name === policyName)
          )
        );
      });
    });
  }

  getNexusTypeDefs() {
    return compact([this.nexusEnumTypeDef]);
  }
}
