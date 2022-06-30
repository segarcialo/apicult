import { camelCase, each, first, map, merge, reduce } from "lodash";

import getNexusControllerTypes from "../lib/nexus/getNexusControllerTypes";
import getFilesOfType from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";
import {
    PersimonControllerAttribute, PersimonControllerAttributeParams
} from "./ControllerAttribute";
import { PersimonError, PersimonErrorParamObject, PersimonErrorParams } from "./Error";
import { PersimonPolicy, PersimonPolicyList, PersimonPolicyNamesList } from "./Policy";

import type { NexusExtendTypeDef, NexusObjectTypeDef } from "nexus/dist/core";

import type { Persimon, PersimonContext } from "./Persimon";

/**
 * Key/value pairs as defined in `PersimonController.args`.
 */
export type PersimonControllerArgs = Record<string, any>;
export type PersimonControllerOutput = Record<string, any>;

/**
 * `myCustomError` refers to the camelCased name of every defined error
 * in `PersimonController.output.error`.
 */
export type PersimonControllerErrors = Record<string, PersimonError>;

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
   * PersimonPolicies to apply for this controller.
   *
   * Accepts either a boolean or an array of defined PersimonPolicy names:
   *
   * * If boolean, it specifies if the controller is allowed to be accessed (`true`) or not (`false`).
   *
   * * If string[], all relative policies must be allowed to access this controller. It checks every policy in the specified array order.
   */
  policies: PersimonPolicyNamesList;

  /**
   * Accepted parameters the controlled can be called with.
   */
  args?: Record<string, PersimonControllerAttributeParams>;

  /**
   * Structure definition for returned object on successful API calls.
   * Controller can return either an object or a collection.
   *
   * To define a collection, just wrap the object in brackets `[ ]`.
   *
   * To return a success, `return output.success(payload)` in the resolver function
   * with an object/collection following this structure.
   */
  output:
    | Record<string, PersimonControllerAttributeParams>
    | Record<string, PersimonControllerAttributeParams>[];

  /**
   * Optional name for the GraphQL type given to controller output.
   * Defaults to a PascalCased version of the controller name + `Output`
   */
  outputName?: string;

  /**
   * Error definition for all possible errors the controller can throw.
   * When an error is thrown, a PersimonError instance is returned.
   *
   * To return an error, `return response.myErrorCode()` in the resolver function.
   * All defined keys under `errors` will expose `output.error` camelCased methods.
   *
   * I.e., given this `errors` definition:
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
   *    return response.unauthorized();
   *    return response.invalidCredentials();
   * ```
   */
  errors?: Record<string, PersimonErrorParams>;

  /**
   * Resolver function for the controller. Business logic is executed here.
   *
   * Has to return either `response.success(payload)` or `output.error.myCustomError()`
   *
   * @async
   * @param {PersimonControllerAttributes} args Input parameters defined in controller's `args` key
   * @param {PersimonContext} context Context in which the controller is being called
   * @param {PersimonControllerErrors} errors Exposes all throwable errors
   */
  resolve(
    args: PersimonControllerArgs,
    context: PersimonContext,
    errors: PersimonControllerErrors
  ): Promise<any>;
}

type PersimonControllerOperation = "Query" | "Mutation";

/**
 * Custom controller callable from the GraphQL API
 *
 * @export
 * @class PersimonController
 */
export class PersimonController<
  ArgsType = PersimonControllerArgs,
  OutputType = PersimonControllerOutput
> {
  params: PersimonControllerParams;
  name: string;
  description: string;
  operation: PersimonControllerOperation;
  isArray: boolean;

  args: Record<string, PersimonControllerAttribute>;
  output: Record<string, PersimonControllerAttribute>;
  outputName: string;
  errors: Record<string, PersimonError> = {};

  policies: PersimonPolicyList;

  nexusOutputTypeName: string;

  constructor(
    operation: PersimonControllerOperation,
    params: PersimonControllerParams
  ) {
    this.params = params;
    this.name = camelCase(params.name);
    this.description = params.description || params.name;

    this.operation = operation;

    this.nexusOutputTypeName = pascalCase(
      params.outputName || `${this.name}_output`
    );

    this.isArray = Array.isArray(params.output);
    const iterableOutputs = Array.isArray(params.output)
      ? first(params.output)
      : params.output;

    this.args = reduce(
      params.args || {},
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

    if (params.errors) {
      this.errors = reduce(
        params.errors,
        (memo, value, key) => ({
          ...memo,
          [camelCase(key)]: (message?: string) => {
            if (message) {
              console.error(message);
            }

            throw new PersimonError({
              code: key,
              message: message || value,
            } as PersimonErrorParamObject);
          },
        }),
        {}
      );
    }

    this.resolve = async (
      args: ArgsType,
      context: PersimonContext
    ): Promise<OutputType> => {
      const response = await params
        .resolve(args, context, this.errors)
        .catch((e) => {
          console.error(e);
          throw e;
        });

      if (response instanceof PersimonError) {
        throw response;
      }

      return response;
    };
  }

  static getControllers(persimon: Persimon) {
    const controllers = <PersimonController[]>(
      getFilesOfType([persimon.src], ["query", "mutation"])
    );

    each(controllers, (controller) => {
      each(controller.args, (input) => {
        input.hydrate(persimon);
      });

      each(controller.output, (output) => {
        output.hydrate(persimon);
      });

      controller.hydrate(persimon);
    });

    return controllers;
  }

  async resolve(
    args: PersimonControllerArgs,
    context: PersimonContext
  ): Promise<any> {
    // Overridden
    return {};
  }

  hydrate(persimon: Persimon) {
    this.policies = PersimonPolicy.hydratePolicies(
      persimon,
      this.params.policies
    );
  }

  getNexusTypeDefs(): (
    | NexusObjectTypeDef<string>
    | NexusExtendTypeDef<string>
  )[] {
    return getNexusControllerTypes(this);
  }

  static getShieldRules(persimon: Persimon) {
    const rules = map(persimon.controllers, (controller) => {
      const outputRules = reduce(
        controller.output,
        (memo, output) => merge(memo, output.getShieldRules()),
        {}
      );

      return {
        ...outputRules,
        [controller.operation]: {
          [controller.name]: PersimonPolicy.toPolicyRules(controller.policies),
        },
      };
    });

    return reduce(rules, (memo, rule) => merge(memo, rule), {});
  }
}

export class PersimonQuery<
  ArgsType = PersimonControllerArgs,
  OutputType = PersimonControllerOutput
> extends PersimonController<ArgsType, OutputType> {
  constructor(params: PersimonControllerParams) {
    super("Query", params);
  }
}

export class PersimonMutation<
  ArgsType = PersimonControllerArgs,
  OutputType = PersimonControllerOutput
> extends PersimonController<ArgsType, OutputType> {
  constructor(params: PersimonControllerParams) {
    super("Mutation", params);
  }
}
