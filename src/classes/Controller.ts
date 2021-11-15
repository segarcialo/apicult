import { compact, map, mapValues, reduce, each, camelCase, find } from "lodash";
import { basename } from "path";

import {
  PersimonControllerInput,
  PersimonControllerInputParams,
} from "./ControllerInput";
import { PersimonPolicy } from "./Policy";
import { PersimonError, PersimonErrorParams } from "./Error";

import getFilesOfType from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";
import getNexusControllerOutputType from "../lib/nexus/getNexusControllerOutputType";
import getNexusControllerType from "../lib/nexus/getNexusControllerType";
import getNexusControllerResultType from "../lib/nexus/getNexusControllerResultType";

import type {
  NexusObjectTypeDef,
  NexusExtendTypeDef,
  NexusUnionTypeDef,
} from "nexus/dist/core";
import type { Persimon, PersimonContext } from "./Persimon";

interface PersimonControllerResponseParams {
  error?: PersimonErrorParams;
  data?: any;
}
class PersimonControllerResponse {
  error: PersimonError;
  data: any;

  constructor(params: PersimonControllerResponseParams) {
    if (params.error) {
      this.error = new PersimonError(params.error);
    } else {
      this.data = params.data;
    }
  }
}

export type PersimonControllerSuccessCallback = (
  data?: any
) => PersimonControllerResponse;

export type PersimonControllerErrorCallback = (
  error?: PersimonErrorParams
) => PersimonControllerResponse;

export interface PersimonControllerResolver {
  error(error?: PersimonErrorParams): PersimonControllerResponse;
  success(data?: any): PersimonControllerResponse;
}

export interface PersimonControllerParams {
  name: string;
  description?: string;
  type: "query" | "mutation";
  policies: string[] | boolean;
  inputs: Record<string, PersimonControllerInputParams>;
  outputs: Record<string, PersimonControllerInputParams>;
  resolve(
    inputs: Record<string, any>,
    context: PersimonContext,
    callback: PersimonControllerResolver
  ): Promise<PersimonControllerResponse>;
}

export class PersimonController {
  name: string;
  description: string;
  type: "query" | "mutation";
  inputs: Record<string, PersimonControllerInput>;
  outputs: Record<string, PersimonControllerInput>;
  policyNames: string[] | boolean = [];
  policies: PersimonPolicy[] | boolean;

  nexusOutputType: string;
  nexusResultType: string;

  nexusOutputTypeDef: NexusObjectTypeDef<string>;
  nexusResultTypeDef: NexusUnionTypeDef<string>;
  nexusExtendTypeDef: NexusExtendTypeDef<"Query" | "Mutation">;

  constructor(params: PersimonControllerParams) {
    this.name = camelCase(params.name);
    this.description = params.description || params.name;

    this.type = params.type;
    this.policyNames = params.policies;

    this.nexusOutputType = pascalCase(`${this.name}_output`);
    this.nexusResultType = pascalCase(`${this.name}_result`);

    this.inputs = reduce(
      params.inputs,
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

    this.outputs = reduce(
      params.outputs,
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

    // const demoInput = this.getDemoInput();
    // type InputType = typeof demoInput;

    this.resolve = async (inputs: any, context: PersimonContext) => {
      const isAllowed = await PersimonPolicy.isAllowed(context, this.policies);

      // If it's an error, we return it
      if (isAllowed instanceof PersimonError) {
        return new PersimonControllerResponse({
          error: isAllowed,
        });
      }

      if (!isAllowed) {
        return new PersimonControllerResponse({
          error: {
            code: "UNAUTHORIZED",
            message: "Action not allowed",
          },
        });
      }

      const callback = {
        success: PersimonController.successCallback,
        error: PersimonController.errorCallback,
      };

      return params.resolve(inputs, context, callback).catch((e) => {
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
    const files = getFilesOfType([persimon.src], "controller");

    return compact(
      map(files, (path) => {
        const filename = basename(path);

        try {
          const controller: PersimonController = require(path).default;

          each(controller.inputs, (input) => {
            input.hydrate(persimon.scalars);
          });

          each(controller.outputs, (output) => {
            output.hydrate(persimon.scalars);
          });

          controller.hydrate(persimon);

          return controller;
        } catch (e) {
          // TODO Error
          console.error(`ERROR EN ${filename}`);
          console.error(e);
          return;
        }
      })
    );
  }

  async resolve(
    inputs: Record<string, any>,
    context: PersimonContext
  ): Promise<PersimonControllerResponse> {
    // Overridden
    return new PersimonControllerResponse({});
  }

  static errorCallback(error: PersimonErrorParams) {
    return new PersimonControllerResponse({ error });
  }

  static successCallback(data: any) {
    return new PersimonControllerResponse({ data });
  }

  hydrate(persimon: Persimon) {
    // Generar clases de Nexus
    // Importante primero el input, porque output necesita del input y output
    // this.nexusInputTypeDef = getNexusControllerInputType(this);
    this.nexusOutputTypeDef = getNexusControllerOutputType(this);
    this.nexusExtendTypeDef = getNexusControllerType(this);
    this.nexusResultTypeDef = getNexusControllerResultType(this);

    if (typeof this.policyNames === "boolean") {
      this.policies = this.policyNames;
      return;
    }

    this.policies = reduce(
      this.policyNames,
      (memo, policyName) => {
        const foundPolicy = find(
          persimon.policies,
          (p) => p.name === policyName
        );

        if (!foundPolicy) {
          // TODO Avisar de que la policy no existe
          return memo;
        }

        return [...memo, foundPolicy];
      },
      []
    );

    const demoInput = this.getDemoInput();
    type InputType = typeof demoInput;
  }

  getNexusTypeDefs() {
    return [
      this.nexusOutputTypeDef,
      this.nexusResultTypeDef,
      this.nexusExtendTypeDef,
    ];
  }

  getDemoInput() {
    return mapValues(this.inputs, (input) => {
      return input.scalar.example;
    });
  }
}
