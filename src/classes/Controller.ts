import { compact, map, reduce, each, camelCase } from "lodash";
import { basename } from "path";

import {
  PersimonControllerInput,
  PersimonControllerInputParams,
} from "./ControllerInput";

import getFilesOfType from "../lib/utils/getFilesOfType";
import getNexusControllerOutputType from "../lib/nexus/getNexusControllerOutputType";
import getNexusControllerMutationType from "../lib/nexus/getNexusControllerMutationType";

import type {
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
  NexusExtendTypeDef,
} from "nexus/dist/core";
import type { Persimon, PersimonContext } from "./Persimon";

export interface PersimonControllerParams {
  name: string;
  description?: string;
  inputs: Record<string, PersimonControllerInputParams>;
  outputs: Record<string, PersimonControllerInputParams>;
  fn(inputs: any, context: PersimonContext): Promise<any>;
}

export class PersimonController {
  name: string;
  description: string;
  inputs: Record<string, PersimonControllerInput>;
  outputs: Record<string, PersimonControllerInput>;

  nexusInputTypeDef: NexusInputObjectTypeDef<string>;
  nexusOutputTypeDef: NexusObjectTypeDef<string>;
  nexusMutationTypeDef: NexusExtendTypeDef<"Mutation">;

  constructor(params: PersimonControllerParams) {
    this.name = camelCase(params.name);
    this.description = params.description || params.name;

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

    this.fn = params.fn;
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

          controller.hydrate();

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

  async fn(inputs: any, context: PersimonContext) {
    // NotImplemented. Needs to be overwritten
  }

  hydrate() {
    // Generar clases de Nexus
    // Importante primero el input, porque output necesita del input y output
    // this.nexusInputTypeDef = getNexusControllerInputType(this);
    this.nexusOutputTypeDef = getNexusControllerOutputType(this);
    this.nexusMutationTypeDef = getNexusControllerMutationType(this);
  }

  getNexusTypeDefs() {
    return [this.nexusOutputTypeDef, this.nexusMutationTypeDef];
  }
}
