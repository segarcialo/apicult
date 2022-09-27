import { GraphQLError } from "graphql";
import { camelCase, each, first, map, merge, reduce } from "lodash";

import getNexusControllerTypes from "../lib/nexus/getNexusControllerTypes";
import getFilesOfType from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";
import { ControllerAttribute, ControllerAttributeParams } from "./ControllerAttribute";
import { PersimonError } from "./PersimonError";
import { Policy, PolicyList, PolicyNamesList } from "./Policy";

import type { NexusExtendTypeDef, NexusObjectTypeDef } from "nexus/dist/core";

import type { Persimon, Context } from "./Persimon";
/**
 * Key/value pairs as defined in `Controller.args`.
 */
type ControllerArgs = Record<string, any>;
type ControllerOutput = Record<string, any>;

/**
 * Accepted parameters for creating a new Controller instance
 *
 * @export
 * @interface ControllerParams
 */
interface ControllerParams {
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
   * Accepts either a boolean or an array of defined Policy names:
   *
   * * If boolean, it specifies if the controller is allowed to be accessed (`true`) or not (`false`).
   *
   * * If string[], all relative policies must be allowed to access this controller. It checks every policy in the specified array order.
   */
  policies: PolicyNamesList;

  /**
   * Accepted parameters the controlled can be called with.
   */
  args?: Record<string, ControllerAttributeParams>;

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
    | Record<string, ControllerAttributeParams>
    | Record<string, ControllerAttributeParams>[];

  /**
   * Optional name for the GraphQL type given to controller output.
   * Defaults to a PascalCased version of the controller name + `Output`
   */
  outputName?: string;

  /**
   * Resolver function for the controller. Business logic is executed here.
   *
   * Has to return either `response.success(payload)` or `output.error.myCustomError()`
   *
   * @async
   * @param {ControllerAttributes} args Input parameters defined in controller's `args` key
   * @param {Context} context Context in which the controller is being called
   */
  resolve(args: ControllerArgs, context: Context): Promise<any>;

  /**
   * Function to transform inputs of blueprints to apply row-level permissions.
   * Returned object will be forwarded to blueprint as `args`
   *
   * @async
   * @param {params.ControllerArgs} args Object containing all args passed by the user
   * @param {params.Context} context Persimon context with user data
   */
  transformArgs?(
    params: ControllerTransformArgsParams
  ): Promise<ControllerArgs>;

  /**
   * Function to transform output of blueprints to apply row-level permissions.
   * Returned object will be forwarded to client
   *
   * @async
   * @param {params.ControllerArgs} args Object containing all args passed by the user
   * @param {params.Context} context Persimon context with user data
   */
  transformOutput?(
    params: ControllerTransformOutputParams
  ): Promise<ControllerArgs>;
}

type ControllerOperation = "Query" | "Mutation";

export interface ControllerTransformArgsParams {
  args: ControllerArgs;
  context: Context;
}

export interface ControllerTransformOutputParams {
  args: ControllerArgs;
  output: any;
  context: Context;
}

/**
 * Custom controller callable from the GraphQL API
 *
 * @export
 * @class Controller
 */
export class Controller<
  ArgsType = ControllerArgs,
  OutputType = ControllerOutput
> {
  params: ControllerParams;
  name: string;
  description: string;
  operation: ControllerOperation;
  isArray: boolean;

  args: Record<string, ControllerAttribute>;
  output: Record<string, ControllerAttribute>;
  outputName: string;

  policies: PolicyList;

  nexusOutputTypeName: string;

  constructor(operation: ControllerOperation, params: ControllerParams) {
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
        const controllerInput = new ControllerAttribute(
          {
            ...input,
            name: inputName,
          },
          this
        );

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
        const controllerOutput = new ControllerAttribute(
          {
            ...output,
            name: outputName,
          },
          this
        );

        return {
          ...memo,
          [controllerOutput.name]: controllerOutput,
        };
      },
      {}
    );

    this.resolve = async (
      args: ArgsType,
      context: Context
    ): Promise<OutputType | GraphQLError> => {
      let error: GraphQLError | Error = undefined;
      const response = await params.resolve(args, context).catch((e: Error) => {
        return;
      });

      if (error) {
        return new PersimonError(error).graphQLError;
      }

      return response;
    };

    if (params.transformArgs) {
      this.transformArgs = params.transformArgs;
    }

    if (params.transformOutput) {
      this.transformOutput = params.transformOutput;
    }
  }

  static getControllers(persimon: Persimon) {
    const controllers = getFilesOfType<Controller>(
      [persimon.distDir],
      ["query", "mutation"]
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

  async resolve(args: ControllerArgs, context: Context): Promise<any> {
    // Overridden
    return {};
  }

  hydrate(persimon: Persimon) {
    this.policies = Policy.hydratePolicies(persimon, this.params.policies);
  }

  getNexusTypeDefs(): (
    | NexusObjectTypeDef<string>
    | NexusExtendTypeDef<string>
  )[] {
    return getNexusControllerTypes(this);
  }

  async transformArgs(
    params: ControllerTransformArgsParams
  ): Promise<ControllerArgs> {
    return params.args;
  }

  async transformOutput(params: ControllerTransformOutputParams): Promise<any> {
    return params.output;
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
          [controller.name]: Policy.toPolicyRules(controller.policies),
        },
      };
    });

    return reduce(rules, (memo, rule) => merge(memo, rule), {});
  }
}

export type QueryArgs = ControllerArgs;
export type QueryOutput = ControllerOutput;
export type QueryParams = ControllerParams;

export class Query<
  ArgsType = QueryArgs,
  OutputType = QueryOutput
> extends Controller<ArgsType, OutputType> {
  constructor(params: QueryParams) {
    super("Query", params);
  }
}

export type MutationArgs = ControllerArgs;
export type MutationOutput = ControllerOutput;
export type MutationParams = ControllerParams;

export class Mutation<
  ArgsType = MutationArgs,
  OutputType = MutationOutput
> extends Controller<ArgsType, OutputType> {
  constructor(params: MutationParams) {
    super("Mutation", params);
  }
}
