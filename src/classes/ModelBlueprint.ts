import { isFunction, camelCase, map } from "lodash";
import { objectType } from "nexus";
import { and, allow, deny } from "graphql-shield";

import { Persimon } from "./Persimon";
import { PersimonModel } from "./Model";
import {
  PersimonPolicy,
  PersimonPolicyList,
  PersimonPolicyNamesList,
} from "./Policy";

import type { NexusExtendTypeDef } from "nexus/dist/core";
import { getBlueprintResolver } from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";

/**
 * Available Persimon blueprints
 *
 * * `count` returns a simple record count that match given filters
 * * `createOne` creates a new model record
 * * `findMany` returns a subset of model records that match given filters
 * * `findOne` returns a single model record given a primary key value
 */
export type PersimonModelBlueprintType =
  | "count"
  | "createOne"
  | "findMany"
  | "findOne";

/**
 * Options for blueprints
 */

type PersimonModelBlueprintOperation = "Query" | "Mutation";

/**
 * Options for the PersimonModelBlueprint constructor
 */
interface PersimonModelBlueprintConstructorParams {
  type: PersimonModelBlueprintType;
  model: PersimonModel;
  policies: PersimonPolicyNamesList;
}

export class PersimonModelBlueprint {
  params: PersimonModelBlueprintConstructorParams;
  name: string;
  type: PersimonModelBlueprintType;
  model: PersimonModel;
  policies: PersimonPolicyList;
  inputTypeName: string;
  operation: PersimonModelBlueprintOperation;

  static countOutputTypeName = "Count";

  constructor(params: PersimonModelBlueprintConstructorParams) {
    this.type = params.type;
    this.model = params.model;
    this.params = params;

    this.name = {
      createOne: camelCase(`create_${this.model.singularName}`),
      count: camelCase(`${this.model.singularName}_count`),
      findMany: this.model.pluralName,
      findOne: this.model.singularName,
    }[this.type];

    this.operation = {
      createOne: "Mutation",
      count: "Query",
      findMany: "Query",
      findOne: "Query",
    }[this.type] as PersimonModelBlueprintOperation;

    this.inputTypeName = pascalCase(`${this.name}_input`);
  }

  hydrate(persimon: Persimon) {
    this.policies = PersimonPolicy.hydratePolicies(
      persimon,
      this.params.policies
    );

    const nexusTypesFn = getBlueprintResolver(
      [persimon.lib],
      this.type.toString()
    );

    if (isFunction(nexusTypesFn)) {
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
    const countOutputTypeDef = objectType({
      name: PersimonModelBlueprint.countOutputTypeName,
      description: "Result for counting records",
      definition(t) {
        t.nonNull.int("total", {
          description: "Total # of records (filtered and non filtered)",
        });
        t.nonNull.int("filtered", {
          description: "Filtered # of records (filtered and non filtered)",
        });
      },
    });

    return [countOutputTypeDef];
  }

  getShieldRules() {
    if (typeof this.policies === "boolean") {
      return {
        [this.operation]: {
          [this.name]: this.policies ? allow : deny,
        },
      };
    }

    const guardPolicies = map(this.policies, (p) => p.rule);

    return {
      [this.operation]: {
        [this.name]: and(...guardPolicies),
      },
    };
  }
}
