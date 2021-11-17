import { reduce, each, camelCase, snakeCase, mapValues, first } from "lodash";

import {
  PersimonControllerInput,
  PersimonControllerInputParams,
} from "./ControllerInput";
import { PersimonPolicy } from "./Policy";
import { PersimonError, PersimonErrorParams } from "./Error";

import getFilesOfType from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";
import getNexusControllerTypes from "../lib/nexus/getNexusControllerTypes";

import type { Persimon, PersimonContext } from "./Persimon";

interface PersimonControllerResponseParams {
  error?: PersimonErrorParams;
  success?: any;
}
class PersimonControllerResponse {
  error: PersimonError;
  success: any;

  constructor(params: PersimonControllerResponseParams) {
    if (params.error) {
      this.error = new PersimonError(params.error);
    } else {
      this.success = params.success;
    }
  }
}

export type PersimonControllerInputs = Record<string, any>;

export type PersimonControllerOutputs = Record<string, any>;

export interface PersimonControllerParams {
  name: string;
  description?: string;
  type: "query" | "mutation";
  policies: string[] | boolean;
  input: Record<string, PersimonControllerInputParams>;
  output: {
    success:
      | Record<string, PersimonControllerInputParams>
      | Record<string, PersimonControllerInputParams>[];
    error?: Record<string, string>;
  };
  resolve(
    input: PersimonControllerInputs,
    output: PersimonControllerOutputs,
    context: PersimonContext
  ): Promise<PersimonControllerResponse>;
}

export class PersimonController {
  name: string;
  description: string;
  type: "query" | "mutation";
  isArray: boolean;

  inputs: Record<string, PersimonControllerInput>;
  output: Record<string, PersimonControllerInput>;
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
        const controllerInput = new PersimonControllerInput({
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
        const controllerOutput = new PersimonControllerInput({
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
          [camelCase(key)]: new PersimonError({
            code: snakeCase(key).toUpperCase(),
            message: value.trim(),
          }),
        }),
        {}
      );
    }

    this.resolve = async (input: any, context: PersimonContext) => {
      const notAllowed = await PersimonPolicy.validate(context, this.policies);

      // If it's an error, we return it
      if (notAllowed) {
        return new PersimonControllerResponse({
          error: notAllowed,
        });
      }

      const output = {
        success: PersimonController.successCallback,
        error: mapValues(
          this.errors,
          (error) => () => PersimonController.errorCallback(error)
        ),
      };

      return params.resolve(input, output, context).catch((e) => {
        console.error(e);

        return new PersimonControllerResponse({
          error: {
            code: "SERVER_ERROR",
            message: "Server Error",
          },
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
    inputs: PersimonControllerInputs,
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
