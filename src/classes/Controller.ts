import { compact, map, reduce, each, camelCase, find, uniq } from "lodash";
import { basename } from "path";

import {
  PersimonControllerInput,
  PersimonControllerInputParams,
} from "./ControllerInput";
import { PersimonPolicy } from "./Policy";
import { PersimonError } from "./Error";

import getFilesOfType from "../lib/utils/getFilesOfType";
import getNexusControllerOutputType from "../lib/nexus/getNexusControllerOutputType";
import getNexusControllerType from "../lib/nexus/getNexusControllerType";

import type {
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
  NexusExtendTypeDef,
} from "nexus/dist/core";
import type { Persimon, PersimonContext } from "./Persimon";

export interface PersimonControllerParams {
  name: string;
  description?: string;
  type: "query" | "mutation";
  policies: string[] | boolean;
  inputs: Record<string, PersimonControllerInputParams>;
  outputs: Record<string, PersimonControllerInputParams>;
  fn(inputs: any, context: PersimonContext): Promise<any>;
}

export class PersimonController {
  name: string;
  description: string;
  type: "query" | "mutation";
  inputs: Record<string, PersimonControllerInput>;
  outputs: Record<string, PersimonControllerInput>;
  policyNames: string[] | boolean = [];
  policies: PersimonPolicy[] | boolean;

  nexusInputTypeDef: NexusInputObjectTypeDef<string>;
  nexusOutputTypeDef: NexusObjectTypeDef<string>;
  nexusMutationTypeDef: NexusExtendTypeDef<"Query" | "Mutation">;

  constructor(params: PersimonControllerParams) {
    this.name = camelCase(params.name);
    this.description = params.description || params.name;

    this.type = params.type;
    this.policyNames = params.policies;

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

    this.fn = async (inputs: any, context: PersimonContext) => {
      const isAllowed = await PersimonPolicy.isAllowed(context, this.policies);

      // If it's an error, we return it
      if (isAllowed instanceof PersimonError) {
        return isAllowed;
      }

      if (!isAllowed) {
        return new PersimonError({
          code: "UNAUTHORIZED",
          message: "Action not allowed",
        });
      }

      return params.fn(inputs, context).catch((e) => {
        console.error(e);

        return new PersimonError({
          code: "SERVER_ERROR",
          message: "Server Error",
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

  async fn(inputs: any, context: PersimonContext): Promise<any> {
    // NotImplemented. Needs to be overwritten
  }

  hydrate(persimon: Persimon) {
    // Generar clases de Nexus
    // Importante primero el input, porque output necesita del input y output
    // this.nexusInputTypeDef = getNexusControllerInputType(this);
    this.nexusOutputTypeDef = getNexusControllerOutputType(this);
    this.nexusMutationTypeDef = getNexusControllerType(this);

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
  }

  getNexusTypeDefs() {
    return [this.nexusOutputTypeDef, this.nexusMutationTypeDef];
  }
}
