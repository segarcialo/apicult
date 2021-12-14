import { isFunction, camelCase } from "lodash";
import { objectType } from "nexus";

import { Persimon } from "./Persimon";
import { PersimonModel } from "./Model";
import { PersimonPolicy, PersimonPolicyList } from "./Policy";

import type { NexusExtendTypeDef } from "nexus/dist/core";
import { getBlueprintResolver } from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";

/**
 * Available Persimon blueprints
 *
 * * `count` returns a simple record count that match given filters
 * * `createOne` creates a new model record
 * * `createOne` creates a multiple model records
 * * `findMany` returns a subset of model records that match given filters
 * * `findOne` returns a single model record given a primary key value
 */

export type PersimonModelBlueprintCreateType = "createOne" | "createMany";

export type PersimonModelBlueprintReadType = "findOne" | "findMany" | "count";

export type PersimonModelBlueprintUpdateType = "updateOne";

export type PersimonModelBlueprintDeleteType = "deleteOne";

export type PersimonModelBlueprintType =
  | PersimonModelBlueprintCreateType
  | PersimonModelBlueprintReadType
  | PersimonModelBlueprintUpdateType
  | PersimonModelBlueprintDeleteType;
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
  policies: PersimonPolicyList;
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
    this.params = params;
    this.type = params.type;
    this.model = params.model;
    this.policies = params.policies;

    this.name = {
      createOne: camelCase(`create_${this.model.singularName}`),
      createMany: camelCase(`create_${this.model.pluralName}`),
      count: camelCase(`${this.model.singularName}_count`),
      findMany: this.model.pluralName,
      findOne: this.model.singularName,
      updateOne: camelCase(`update_${this.model.singularName}`),
      deleteOne: camelCase(`delete_${this.model.singularName}`),
    }[this.type];

    this.operation = {
      createOne: "Mutation",
      createMany: "Mutation",
      count: "Query",
      findMany: "Query",
      findOne: "Query",
      updateOne: "Mutation",
      deleteOne: "Mutation",
    }[this.type] as PersimonModelBlueprintOperation;

    this.inputTypeName = {
      createOne: pascalCase(`create_${this.model.singularName}_input`),
      createMany: pascalCase(`create_${this.model.singularName}_input`),
      count: null,
      findMany: null,
      findOne: null,
      updateOne: pascalCase(`update_${this.model.singularName}_input`),
      deleteOne: pascalCase(`delete_${this.model.singularName}_input`),
    }[this.type];
  }

  hydrate(persimon: Persimon) {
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
        t.nonNull.field({
          name: "total",
          type: "BigInt",
          description: "Total # of records (filtered and non filtered)",
        });
        t.nonNull.field({
          name: "filtered",
          type: "BigInt",
          description: "Filtered # of records (filtered and non filtered)",
        });
      },
    });

    return [countOutputTypeDef];
  }

  getShieldRules() {
    return {
      [this.operation]: {
        [this.name]: PersimonPolicy.toPolicyRules(this.policies),
      },
    };
  }
}
