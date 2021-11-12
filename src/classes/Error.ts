import { snakeCase } from "lodash";

export interface PersimonErrorParams {
  code: string;
  message: string;
}

export class PersimonError {
  code: string;
  message: string;

  constructor(params: PersimonErrorParams) {
    this.code = snakeCase(params.code || "").toUpperCase();
    this.message = params.message;
  }
}
