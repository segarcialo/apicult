// dependencies
import { camelCase, each, endsWith, isEmpty, map, find } from "lodash";
import type { Model } from "./Model";
export interface ModelAttributeOption {
  value: string;
  label?: string;
  description?: string;
}

export interface IModelAttribute {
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
    | "model"
    | "password";
  model?: string;
  description?: string;
  allowNull?: boolean;
  defaultsTo?: any;
  deprecated?: string;
  required?: boolean;
  unique?: boolean;
  autoIncrement?: boolean;
  autoCreatedAt?: boolean;
  options?: ModelAttributeOption[];
}

export class ModelAttribute {
  name: string;
  type: string;
  model: string;
  description: string;
  allowNull: boolean;
  defaultsTo: any;
  deprecation: string;
  required: boolean;
  unique: boolean;
  isArray: boolean;
  autoIncrement?: boolean;
  autoCreatedAt: boolean;
  options: ModelAttributeOption[];
  foreignModel: Model;
  foreignModelPrimaryKey: ModelAttribute;
  foreignFieldName: string;

  asCreateOneArg: boolean;

  constructor(params: IModelAttribute) {
    this.name = camelCase(params.name);
    this.description = params.description || this.name;
    this.deprecation = params.deprecated || null;

    // TODO comprobar si el type es válido
    this.isArray = endsWith(params.type, "[]");

    if (params.model) {
      // TODO chequear si existe ese modelo concretos
      this.model = params.model;
      this.type = "model";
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
  }

  /**
   * @async
   * @name createRelations
   *
   * Creates relations between ModelAttributes to populate foreignModels
   */
  static createRelations(models: Model[]): void {
    each(models, (Model) => {
      each(Model.attributes, (attribute) => {
        if (attribute.type !== "model") {
          return;
        }

        const foreignModel = find(models, (m) => m.name === attribute.model);

        attribute.foreignModel = foreignModel;
        attribute.foreignModelPrimaryKey =
          foreignModel.attributes[foreignModel.primaryKey];
        attribute.foreignFieldName = `${attribute.name}_${attribute.foreignModelPrimaryKey.name}`;
      });
    });

    return;
  }
}
