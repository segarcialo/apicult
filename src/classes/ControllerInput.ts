import { find } from "lodash";
import type { PersimonController } from "./Controller";
import type { PersimonScalar } from "./Scalar";

export interface PersimonControllerInputParams {
  name?: string;
  description?: string;
  required?: boolean;
  type: "string" | "integer" | "float" | "boolean" | "datetime" | "json";
  _controller?: PersimonController;
}

export class PersimonControllerInput {
  name: string;
  description: string;
  required: boolean;
  type: string;
  scalar: PersimonScalar;
  _controller: PersimonController;

  constructor(params: PersimonControllerInputParams) {
    this.name = params.name;
    this.description = params.description || params.name;
    this.required = Boolean(params.required);
    this.type = params.type;
    this._controller = params._controller;
  }

  hydrate(scalars: PersimonScalar[]) {
    this.scalar = find(scalars, (s) => s.persimonType === this.type);
  }
}
