import { GraphQLError } from "graphql";
import { objectType } from "nexus";

/**
 * Parameters for PersimonObject constructor. Errors are in the form:
 *
 * ```json
 * {
 *    "code": "MY_ERROR_CODE",
 *    "message": "My custom error message"
 * }
 * ```
 */
export interface PersimonErrorParamObject {
  /**
   * Error code. It's recommended to use UPPERCASE_SNAKE_CASE.
   */
  code: string;

  /**
   * Error message that will be displayed to client
   */
  message: string;
}

export type PersimonErrorParams =
  | PersimonError
  | PersimonErrorParamObject
  | GraphQLError
  | string;

export class PersimonError {
  code: string;
  message: string;
  path: (string | number)[];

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

    if (params instanceof GraphQLError) {
      try {
        const { code, message } = JSON.parse(
          params.extensions.exception.message
        );

        this.code = code;
        this.message = message;
        this.path = params.path as (string | number)[];
      } catch (e: any) {
        if (params.extensions.code === "INTERNAL_SERVER_ERROR") {
          // TODO Only show this in production
          this.code = serverError.code;
          this.message = serverError.message;
        } else {
          this.code = params.extensions.code;
          this.message = params.message;
        }
        this.path = params.path as (string | number)[];
      }

      return;
    }

    this.code = params.code.trim();
    this.message = params.message;
  }

  static getStaticNexusTypeDefs() {
    return [PersimonError.nexusTypeDef];
  }

  toGraphQLError() {
    return new GraphQLError(JSON.stringify(this));
  }
}

export const serverError = new PersimonError({
  code: "SERVER_ERROR",
  message: "An error ocurred on the server",
});

export const unauthorizedError = new PersimonError({
  code: "UNAUTHORIZED",
  message: "You are not authorized to perform this action",
});
