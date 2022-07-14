import { camelCase, isFunction, reduce } from "lodash";
import { enumType, objectType } from "nexus";

import { getBlueprintResolver } from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";
import { Model } from "./Model";
import { Persimon } from "./Persimon";
import { Policy, PolicyList } from "./Policy";

import type { NexusExtendTypeDef } from "nexus/dist/core";
/**
 * Available Persimon blueprints
 *
 * * `count` returns a simple record count that match given filters
 * * `createOne` creates a new model record
 * * `createOne` creates a multiple model records
 * * `findMany` returns a subset of model records that match given filters
 * * `findOne` returns a single model record given a primary key value
 */

export type ModelBlueprintCreateType = "createOne" | "createMany";

export type ModelBlueprintReadType =
  | "findOne"
  | "findMany"
  | "count"
  | "distinct"
  | "findFirst";

export type ModelBlueprintUpdateType = "updateOne";

export type ModelBlueprintDeleteType = "deleteOne";

export type ModelBlueprintType =
  | ModelBlueprintCreateType
  | ModelBlueprintReadType
  | ModelBlueprintUpdateType
  | ModelBlueprintDeleteType;
/**
 * Options for blueprints
 */

type ModelBlueprintOperation = "Query" | "Mutation";

/**
 * Options for the ModelBlueprint constructor
 */
interface ModelBlueprintConstructorParams {
  type: ModelBlueprintType;
  model: Model;
  policies: PolicyList;
}

export class ModelBlueprint {
  params: ModelBlueprintConstructorParams;
  name: string;
  type: ModelBlueprintType;
  model: Model;
  policies: PolicyList;
  inputTypeName: string;
  operation: ModelBlueprintOperation;

  static countOutputTypeName = "Count";
  static sortDirectionEnumTypeName = "SortDirectionEnum";

  constructor(params: ModelBlueprintConstructorParams) {
    this.params = params;
    this.type = params.type;
    this.model = params.model;
    this.policies = params.policies;

    this.name = {
      createOne: camelCase(`create_${this.model.singularName}`),
      createMany: camelCase(`create_${this.model.pluralName}`),
      count: camelCase(`${this.model.singularName}_count`),
      // Distinct name is used as base, as it generates one query per attribute
      distinct: "distinct",
      findMany: this.model.pluralName,
      findOne: this.model.singularName,
      findFirst: camelCase(`first_${this.model.singularName}`),
      updateOne: camelCase(`update_${this.model.singularName}`),
      deleteOne: camelCase(`delete_${this.model.singularName}`),
    }[this.type];

    this.operation = {
      createOne: "Mutation",
      createMany: "Mutation",
      count: "Query",
      distinct: "Query",
      findMany: "Query",
      findOne: "Query",
      findFirst: "Query",
      updateOne: "Mutation",
      deleteOne: "Mutation",
    }[this.type] as ModelBlueprintOperation;

    this.inputTypeName = {
      createOne: pascalCase(`create_${this.model.singularName}_input`),
      createMany: pascalCase(`create_${this.model.singularName}_input`),
      count: null,
      distinct: null,
      findMany: null,
      findOne: null,
      findFirst: null,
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
      name: ModelBlueprint.countOutputTypeName,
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

    const sortEnumDef = enumType({
      name: ModelBlueprint.sortDirectionEnumTypeName,
      description: "Direction to sort results",
      members: [
        {
          name: "asc",
          description: "Ascending order",
        },
        {
          name: "desc",
          description: "Descending order",
        },
      ],
    });

    return [countOutputTypeDef, sortEnumDef];
  }

  getShieldRules() {
    if (this.type === "distinct") {
      return {
        [this.operation]: reduce(
          this.model.attributes,
          (memo, attribute) => {
            if (attribute.noDistinct) {
              return memo;
            }

            const queryName = camelCase(
              `${attribute.model.name}_distinct_${attribute.name}`
            );

            return {
              ...memo,
              [queryName]: Policy.toPolicyRules(
                Policy.mergePolicies(this.policies, attribute.policies)
              ),
            };
          },
          {}
        ),
      };
    }

    return {
      [this.operation]: {
        [this.name]: Policy.toPolicyRules(this.policies),
      },
    };
  }
}
