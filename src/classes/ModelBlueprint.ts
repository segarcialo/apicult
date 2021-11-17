import { objectType, unionType } from "nexus";
import { isFunction, camelCase } from "lodash";
import { plural, singular } from "pluralize";

import { Persimon } from "./Persimon";
import { PersimonModel } from "./Model";
import { PersimonPolicy } from "./Policy";
import { PersimonError } from "./Error";

import type { NexusExtendTypeDef } from "nexus/dist/core";
import { getBlueprintResolver } from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";

export type PersimonModelBlueprintType =
  | "count"
  | "createOne"
  | "findMany"
  | "findOne";

export interface PersimonModelBlueprintParams {
  name?: string;
  enabled: boolean;
  policies: boolean | string[];
}

interface PersimonModelBlueprintConstructorParams
  extends PersimonModelBlueprintParams {
  type: PersimonModelBlueprintType;
  model: PersimonModel;
}

export class PersimonModelBlueprint {
  enabled: boolean;
  type: PersimonModelBlueprintType;
  model: PersimonModel;

  policyNames: boolean | string[];
  policies: PersimonPolicy[] = [];

  name: string;
  outputTypeName: string;
  inputTypeName: string;

  static countOutputTypeName = "CountOutput";
  static countSuccessTypeName = "CountSuccess";

  constructor(params: PersimonModelBlueprintConstructorParams) {
    this.type = params.type;
    this.model = params.model;
    this.enabled = params.enabled;
    this.policyNames = params.policies;

    this.name =
      params.name ||
      {
        count: camelCase(`count_${plural(this.model.name)}`),
        createOne: camelCase(`create_${singular(this.model.name)}`),
        findMany: camelCase(plural(this.model.name)),
        findOne: camelCase(singular(this.model.name)),
      }[this.type];

    this.inputTypeName = pascalCase(`${this.name}_input`);
    this.outputTypeName = pascalCase(`${this.name}_output`);
  }

  hydrate(persimon: Persimon) {
    this.policies = PersimonPolicy.hydratePolicies(persimon, this.policyNames);

    const nexusTypesFn = getBlueprintResolver(
      [persimon.lib],
      this.type.toString()
    );

    if (isFunction(nexusTypesFn) && this.enabled) {
      this.getNexusTypeDefs = (): NexusExtendTypeDef<string> => {
        try {
          return nexusTypesFn(this);
        } catch (e) {
          console.error(
            `Could not resolve blueprint ${this.type} for model ${this.model.name}`
          );
          console.error(e);
          return null;
        }
      };
    }
  }

  getNexusTypeDefs(): NexusExtendTypeDef<string> {
    // May be overriden if this.enabled = true
    return null;
  }

  static getStaticNexusTypeDefs() {
    const countSuccessTypeDef = objectType({
      name: PersimonModelBlueprint.countSuccessTypeName,
      description: "Successful result for counting records",
      definition(t) {
        t.nonNull.int("total", {
          description: "Number of existing results",
        });
      },
    });

    const countOutputTypeDef = objectType({
      name: PersimonModelBlueprint.countOutputTypeName,
      description: "Result for counting records",
      definition(t) {
        t.nullable.field({
          name: "success",
          description: "Successful result for counting records",
          type: PersimonModelBlueprint.countSuccessTypeName,
        });
        t.nullable.field({
          name: "error",
          description: "Error result for counting records",
          type: PersimonError.nexusType,
        });
      },
    });

    return [countSuccessTypeDef, countOutputTypeDef];
  }
}
