import { reduce, each, camelCase, snakeCase, mapValues, first } from "lodash";

import {
  PersimonControllerAttribute,
  PersimonControllerAttributeParams,
} from "./ControllerAttribute";
import { PersimonPolicy } from "./Policy";
import { PersimonError, PersimonErrorParams, serverError } from "./Error";

import getFilesOfType from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";
import getNexusControllerTypes from "../lib/nexus/getNexusControllerTypes";

import type { Persimon, PersimonContext } from "./Persimon";

/**
 * Parameters for `PersimonControllerResponse` class constructor.
 *
 * @interface PersimonControllerResponseParams
 */
interface PersimonControllerResponseParams {
  /**
   * Error to return to client
   */
  error?: PersimonErrorParams | PersimonError;

  /**
   * Success data to return to client
   */
  success?: any;
}

/**
 * Response returned by `PersimonController.resolver`.
 *
 * It exists to enforce the user
 * to return a callback `output.success()` or `output.error.myError()` in the controller
 * resolver instead of returning any object.
 *
 * If an `error` parameter is provided, `success` parameter is ignored.
 *
 * * If an `{ error }` is provided, an error response is sent back
 * * If a `{ success }` is provided, a successful response is sent with the actual payload
 *
 * @class PersimonControllerResponse
 */
class PersimonControllerResponse {
  error: PersimonError;
  success: any;

  constructor(params: PersimonControllerResponseParams) {
    if (params.error) {
      this.error =
        params.error instanceof PersimonError
          ? params.error
          : new PersimonError(params.error);
    } else {
      this.success = params.success;
    }
  }
}

/**
 * Key/value pairs as defined in `PersimonController.input`.
 */
export type PersimonControllerInput = Record<string, any>;

/**
 * * `.success(payload)` returns a success callback
 * * `.myCustomError()` returns an error callback.
 *
 * `myCustomError` refers to the camelCased name of every defined error
 * in `PersimonController.output.error`.
 */
export type PersimonControllerOutput = Record<string, any>;

/**
 * Accepted parameters for creating a new PersimonController instance
 *
 * @export
 * @interface PersimonControllerParams
 */
export interface PersimonControllerParams {
  /**
   * Name of the query or mutation field in GraphQL.
   *
   * Value will be casted to camelCase.
   */
  name: string;

  /**
   * Description for the field.
   */
  description?: string;

  /**
   * Operation type for GraphQL. Can be either `query` or `mutation`.
   */
  type: "query" | "mutation";

  /**
   * PersimonPolicies to apply for this controller.
   *
   * Accepts either a boolean or an array of defined PersimonPolicy names:
   *
   * * If boolean, it specifies if the controller is allowed to be accessed (`true`) or not (`false`).
   *
   * * If string[], all relative policies must be allowed to access this controller. It checks every policy in the specified array order.
   */
  policies: string[] | boolean;

  /**
   * Accepted parameters the controlled can be called with.
   */
  input: Record<string, PersimonControllerAttributeParams>;

  /**
   * Different outputs the controller can return.
   * * `success` is mandatory
   * * `error` is optional
   */
  output: {
    /**
     * Structure definition for returned object on successful API calls.
     * Controller can return either an object or a collection.
     *
     * To define a collection, just wrap the object in brackets `[ ]`.
     *
     * To return a success, `return output.success(payload)` in the resolver function
     * with an object/collection following this structure.
     */
    success:
      | Record<string, PersimonControllerAttributeParams>
      | Record<string, PersimonControllerAttributeParams>[];

    /**
     * Error definition for all possible errors the controller can throw.
     * When an error is thrown, a PersimonError instance is returned.
     *
     * To return an error, `return output.error.myErrorCode()` in the resolver function.
     * All defined keys under `output.error` will expose `output.error` camelCased methods.
     *
     * For instance, given this `output.error` definition:
     * ```json
     * {
     *   "errors": {
     *      "UNAUTHORIZED": "Not allowed to perform this action",
     *      "INVALID_CREDENTIALS": "Incorrect username or password"
     *   }
     * }
     * ```
     *
     * ...those methods for the resolver function will be exposed:
     * ```typescript
     *    return output.error.unauthorized();
     *    return output.error.invalidCredentials();
     * ```
     */
    error?: Record<string, string | PersimonErrorParams>;
  };

  /**
   * Resolver function for the controller. Business logic is executed here.
   *
   * Has to return either `output.success(payload)` or `output.error.myCustomError()`
   *
   * @async
   * @param {PersimonControllerAttributes} input Input parameters defined in controller's `input` key
   * @param {PersimonControllerOutputs} output Exposes a `success` and an `error` method to return
   * @param {PersimonContext} context Context in which the controller is being called
   */
  resolve(
    input: PersimonControllerInput,
    output: PersimonControllerOutput,
    context: PersimonContext
  ): Promise<PersimonControllerResponse>;
}

/**
 * Custom controller callable from the GraphQL API
 *
 * @export
 * @class PersimonController
 */
export class PersimonController {
  name: string;
  description: string;
  type: "query" | "mutation";
  isArray: boolean;

  inputs: Record<string, PersimonControllerAttribute>;
  output: Record<string, PersimonControllerAttribute>;
  errors: Record<string, PersimonError> = {};

  policyNames: string[] | boolean = [];
  policies: PersimonPolicy[];

  nexusOutputType: string;
  nexusSuccessType: string;

  constructor(params: PersimonControllerParams) {
    this.name = camelCase(params.name);
    this.description = params.description || params.name;

    this.type = params.type;
    this.policyNames = params.policies;

    this.nexusOutputType = pascalCase(`${this.name}_output`);
    this.nexusSuccessType = pascalCase(`${this.name}_success`);

    this.isArray = Array.isArray(params.output.success);
    const iterableOutputs = Array.isArray(params.output.success)
      ? first(params.output.success)
      : params.output.success;

    this.inputs = reduce(
      params.input,
      (memo, input, inputName) => {
        const controllerInput = new PersimonControllerAttribute({
          ...input,
          name: inputName,
          _controller: this,
        });

        return {
          ...memo,
          [controllerInput.name]: controllerInput,
        };
      },
      {}
    );

    this.output = reduce(
      iterableOutputs,
      (memo, output, outputName) => {
        const controllerOutput = new PersimonControllerAttribute({
          ...output,
          name: outputName,
          _controller: this,
        });

        return {
          ...memo,
          [controllerOutput.name]: controllerOutput,
        };
      },
      {}
    );

    if (params.output.error) {
      this.errors = reduce(
        params.output.error,
        (memo, value, key) => ({
          ...memo,
          [camelCase(key)]:
            typeof value === "string"
              ? new PersimonError({
                  code: snakeCase(key).toUpperCase(),
                  message: value.trim(),
                })
              : value,
        }),
        {}
      );
    }

    this.resolve = async (input: any, context: PersimonContext) => {
      const policyError = await PersimonPolicy.validate(context, this.policies);

      // If it's an error, we return it
      if (policyError) {
        throw policyError;
        // return new PersimonControllerResponse({
        //   error: notAllowed,
        // });
      }

      const output = {
        success: PersimonController.successCallback,
        error: mapValues(
          this.errors,
          // (error) => () =>
          (error) => {
            throw error;
          }
        ),
      };

      return params.resolve(input, output, context).catch((e) => {
        console.error(e);

        return new PersimonControllerResponse({
          error: serverError,
        });
      });
    };
  }

  static getControllers(persimon: Persimon) {
    const controllers = <PersimonController[]>(
      getFilesOfType([persimon.src], "controller")
    );

    each(controllers, (controller) => {
      each(controller.inputs, (input) => {
        input.hydrate(persimon.scalars);
      });

      each(controller.output, (output) => {
        output.hydrate(persimon.scalars);
      });

      controller.hydrate(persimon);
    });

    return controllers;
  }

  async resolve(
    inputs: PersimonControllerInput,
    context: PersimonContext
  ): Promise<PersimonControllerResponse> {
    // Overridden
    return new PersimonControllerResponse({});
  }

  static errorCallback(error: PersimonErrorParams) {
    return new PersimonControllerResponse({ error });
  }

  static successCallback(success: any) {
    return new PersimonControllerResponse({ success });
  }

  hydrate(persimon: Persimon) {
    this.policies = PersimonPolicy.hydratePolicies(persimon, this.policyNames);
  }

  getNexusTypeDefs() {
    return getNexusControllerTypes(this);
  }
}
