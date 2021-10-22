// dependencies
import { camelCase, endsWith } from "lodash";

export interface IModelAttribute {
  name?: string;
  type?: string;
  model?: string;
  description?: string;
  allowNull?: boolean;
  defaultsTo?: string | number;
  deprecated?: string;
  required?: boolean;
  unique?: boolean;
  autoincrement?: boolean;
  autoCreatedAt?: boolean;
}

export default class ModelAttribute {
  name: string;
  type: string;
  model: string;
  description: string;
  allowNull: boolean;
  defaultsTo: string | number;
  deprecation: string;
  required: boolean;
  unique: boolean;
  isArray: boolean;
  autoincrement?: boolean;
  autoCreatedAt: boolean;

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

    this.allowNull = !Boolean(params.required) && Boolean(params.allowNull);
    this.unique = this.unique || false;
    this.autoincrement = this.autoincrement && this.type === "number";

    this.autoCreatedAt = this.type === "datetime" && params.autoCreatedAt;
  }
}
