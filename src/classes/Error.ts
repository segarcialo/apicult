import { snakeCase } from "lodash";
import { objectType } from "nexus";

export interface PersimonErrorParamObject {
  code: string;
  message: string;
}

export type PersimonErrorParams =
  | PersimonError
  | PersimonErrorParamObject
  | string;

export class PersimonError {
  code: string;
  message: string;

  static nexusType = "Error";

  static nexusTypeDef = objectType({
    name: PersimonError.nexusType,
    description: "Response Error",
    definition(t) {
      t.nonNull.string("code", {
        description: "Error Code",
      });

      t.nonNull.string("message", {
        description: "Error Message",
      });
    },
  });

  constructor(params: PersimonErrorParams) {
    if (typeof params === "string") {
      this.code = params;
      this.message = params;

      return;
    }

    this.code = snakeCase(params.code || "").toUpperCase();
    this.message = params.message;
  }

  static getNexusTypeDefs() {
    return [PersimonError.nexusTypeDef];
  }
}
