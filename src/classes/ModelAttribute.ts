// dependencies
import { camelCase, each, endsWith, isEmpty, map, find, compact } from "lodash";
import { enumType } from "nexus";
import pascalCase from "../lib/utils/pascalCase";

import type { NexusEnumTypeDef } from "nexus/dist/core";
import type { PersimonModel } from "./Model";
import type { PersimonScalar } from "./Scalar";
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
}

export class PersimonModelAttribute {
  // meta info
  name: string;
  description: string;
  model: PersimonModel;
  type: string;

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
      this.nexusEnumType = pascalCase(`${this.model.name}_${this.name}_enum`);
      this.nexusEnumTypeDef = enumType({
        name: this.nexusEnumType,
        description:
          this.description ||
          `Possible values for ${this.model.name}.${this.name}`,
        members: map(this.options, (option) => ({
          name: option.value,
          value: option.value,
          description: option.description,
        })),
      });
    }
  }

  /**
   * @name hydrate
   *
   * - Create relations between ModelAttributes to populate foreignModels
   * - Set `scalar` based on `persimon.scalars`
   */
  hydrate(models: PersimonModel[], scalars: PersimonScalar[]) {
    map(models, (model) => {
      each(model.attributes, (attribute) => {
        if (attribute.type !== "model") {
          // Set `scalar` based on `persimon.scalars`
          attribute.scalar = find(
            scalars,
            (s) => s.persimonType === attribute.type
          );

          return;
        }

        // Create relations between ModelAttributes to populate foreignModels
        const foreignModel = find(
          models,
          (m) => m.name === attribute.foreignModelName
        );

        attribute.foreignModel = foreignModel;
        attribute.foreignModelPrimaryKey =
          foreignModel.attributes[foreignModel.primaryKey];
        attribute.foreignFieldName = `${attribute.name}_${attribute.foreignModelPrimaryKey.name}`;

        // Set `scalar` based on `persimon.scalars`
        attribute.scalar = find(
          scalars,
          (s) => s.persimonType === attribute.foreignModelPrimaryKey.type
        );
      });

      return model;
    });
  }

  getNexusTypeDefs() {
    return compact([this.nexusEnumTypeDef]);
  }
}
