import getNexusControllerTypes from "@/lib/nexus/getNexusControllerTypes";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import {
  camelCase,
  compact,
  flatten,
  merge,
  pascalCase,
  reduce,
} from "@/lib/utils/lodash";

import { Apicult, Context, log } from "./Apicult";
import { ApicultError } from "./ApicultError";
import {
  ControllerAttribute,
  ControllerAttributeParams,
  ControllerAttributeUnionParams,
} from "./ControllerAttribute";
import { Policy, PolicyList, PolicyNamesList } from "./Policy";

import type {
  NexusEnumTypeDef,
  NexusExtendTypeDef,
  NexusObjectTypeDef,
} from "nexus/dist/core";
/**
 * Accepted parameters for creating a new Controller instance
 *
 * @export
 * @interface ControllerParams
 */
interface ControllerParams<Args, Output> {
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
   * ApicultPolicies to apply for this controller.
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
  args?: Record<keyof Args, ControllerAttributeParams<"arg">>;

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
    | Record<keyof Output, ControllerAttributeParams<"output">>
    | Record<keyof Output, ControllerAttributeParams<"output">>[];

  /**
   * Optional name for the GraphQL type given to controller output.
   * Defaults to a PascalCased version of the controller name + `Output`
   */
  outputName?: string;

  /**
   * Resolver function for the controller. Business logic is executed here
   *
   * @async
   * @param {ControllerAttributes} args Input parameters defined in controller's `args` key
   * @param {Context} context Context in which the controller is being called
   */
  resolve(args: Args, context: Context): Promise<Output>;

  /**
   * Function to transform inputs of blueprints to apply row-level permissions.
   * Returned object will be forwarded to blueprint as `args`
   *
   * @async
   * @param {params.ControllerArgs} args Object containing all args passed by the user
   * @param {params.Context} context Apicult context with user data
   */
  transformArgs?(
    params: ControllerTransformArgsParams<Args>,
    context: Context
  ): Promise<Args>;

  /**
   * Function to transform output of blueprints to apply row-level permissions.
   * Returned object will be forwarded to client
   *
   * @async
   * @param {params.ControllerArgs} args Object containing all args passed by the user
   * @param {params.Context} context Apicult context with user data
   */
  transformOutput?(
    params: ControllerTransformOutputParams<Args, Output>,
    context: Context
  ): Promise<Args>;
}

type ControllerOperation = "Query" | "Mutation";

export interface ControllerTransformArgsParams<Args> {
  args: Args;
}

export interface ControllerTransformOutputParams<Args, Output> {
  args: Args;
  output: Output;
}

/**
 * Custom controller callable from the GraphQL API
 *
 * @export
 * @class Controller
 */
export class Controller<Args, Output> {
  params: ControllerParams<Args, Output>;
  name: string;
  description: string;
  operation: ControllerOperation;
  isArray: boolean;

  args: Record<string, ControllerAttribute>;
  output: Record<string, ControllerAttribute>;
  outputName: string;

  policies: PolicyList;

  nexusOutputTypeName: string;
  nexusControllerTypeDefs: (
    | NexusObjectTypeDef<string>
    | NexusExtendTypeDef<string>
  )[];

  constructor(
    operation: ControllerOperation,
    params: ControllerParams<Args, Output>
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
      ? params.output[0]
      : params.output;

    this.args = reduce(
      params.args,
      (memo, arg, argName) => {
        const controllerArg = new ControllerAttribute(
          arg,
          argName,
          this,
          "arg"
        );

        return {
          ...memo,
          [controllerArg.name]: controllerArg,
        };
      },
      {}
    );

    this.output = reduce(
      iterableOutputs,
      (memo, output, outputName) => {
        const controllerOutput = new ControllerAttribute(
          output,
          outputName,
          this,
          "output"
        );

        return {
          ...memo,
          [controllerOutput.name]: controllerOutput,
        };
      },
      {}
    );
  }

  static getControllers(apicult: Apicult) {
    const controllers = getFilesOfType<Controller<any, any>>({
      dirs: [apicult.distDir],
      types: ["query", "mutation"],
      serializeName(object) {
        return object.name;
      },
    });

    controllers.forEach((controller) => {
      Object.values(controller.args).forEach((arg) => {
        arg.hydrate(apicult);
      });

      Object.values(controller.output).forEach((output) => {
        output.hydrate(apicult);
      });

      controller.hydrate(apicult);
    });

    return controllers;
  }

  async resolve(args: Args, context: Context): Promise<Output> {
    try {
      return this.params.resolve(args, context);
    } catch (e: any) {
      throw new ApicultError(e).graphQLError;
    }
  }

  hydrate(apicult: Apicult) {
    this.policies = Policy.hydratePolicies(apicult, this.params.policies);
    this.nexusControllerTypeDefs = getNexusControllerTypes(this, apicult);
  }

  getNexusTypeDefs(): (
    | NexusObjectTypeDef<string>
    | NexusExtendTypeDef<string>
    | NexusEnumTypeDef<string>
  )[] {
    const argTypeDefs = flatten(
      Object.values(this.args).map((arg) => arg.getNexusTypeDefs())
    ) as (
      | NexusObjectTypeDef<string>
      | NexusExtendTypeDef<string>
      | NexusEnumTypeDef<string>
    )[];

    return [...compact(argTypeDefs), ...this.nexusControllerTypeDefs];
  }

  async transformArgs(
    params: ControllerTransformArgsParams<Args>,
    context: Context
  ): Promise<Args> {
    if (this.params.transformArgs) {
      return (
        (await this.params
          .transformArgs(params, context)
          .catch((error: any) => {
            log.error(error);
            throw error;
          })) || params.args
      );
    }
    return params.args;
  }

  async transformOutput(params, context: Context) {
    if (this.params.transformOutput) {
      return (
        (await this.params
          .transformOutput(params, context)
          .catch((error: any) => {
            log.error(error);
            throw error;
          })) || params.output
      );
    }
    return params.output;
  }

  static getShieldRules(apicult: Apicult) {
    const rules = apicult.controllers.map((controller) => {
      const outputRules = Object.values(controller.output).reduce(
        (memo, output) => merge(memo, output.getShieldRules()),
        {} as Record<string, any>
      );

      return {
        ...outputRules,
        [controller.operation]: {
          [controller.name]: Policy.toPolicyRules(controller.policies),
        },
      };
    });

    return rules.reduce((memo, rule) => merge(memo, rule), {});
  }
}

export class Query<Args, Output> extends Controller<Args, Output> {
  constructor(params: ControllerParams<Args, Output>) {
    super("Query", params);
  }
}

export class Mutation<Args, Output> extends Controller<Args, Output> {
  constructor(params: ControllerParams<Args, Output>) {
    super("Mutation", params);
  }
}
