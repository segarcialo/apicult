import { GraphQLError } from "graphql";
import { enumType, objectType } from "nexus";
import { basename } from "node:path";

import { CountBlueprintTransformParams } from "@/blueprints/count.blueprint";
import { CreateOneBlueprintTransformParams } from "@/blueprints/createOne.blueprint";
import { DeleteOneBlueprintTransformParams } from "@/blueprints/deleteOne.blueprint";
import { DistinctBlueprintTransformParams } from "@/blueprints/distinct.blueprint";
import { FindFirstBlueprintTransformParams } from "@/blueprints/findFirst.blueprint";
import { FindManyBlueprintTransformParams } from "@/blueprints/findMany.blueprint";
import { FindOneBlueprintTransformParams } from "@/blueprints/findOne.blueprint";
import { UpdateOneBlueprintTransformParams } from "@/blueprints/updateOne.blueprint";
import { Apicult, Context, log } from "@/classes/Apicult";
import { Model, ModelArgs } from "@/classes/Model";
import { Policy, PolicyList } from "@/classes/Policy";
import { RestResponse } from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import { camelCase, pascalCase } from "@/lib/utils/lodash";

import type { NexusExtendTypeDef } from "nexus/dist/core";
/**
 * Available Apicult blueprints
 *
 * * `count` returns a simple record count that match given filters
 * * `createOne` creates a new model record
 * * `createOne` creates a multiple model records
 * * `findMany` returns a subset of model records that match given filters
 * * `findOne` returns a single model record given a primary key value
 */

export type ModelBlueprintCreateType = "createOne";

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

export type ModelBlueprintOperation = "Query" | "Mutation";

export interface ModelBlueprintResolveFnParams {
  args: Record<string, any>;
  context: Context;
  blueprint: ModelBlueprint;
  forbiddenError: RestResponse | GraphQLError;
  notFoundError: RestResponse | GraphQLError;
  populate: string[];
}
interface ModelBlueprintResolverType {
  getNexusTypeDefs(
    blueprint: ModelBlueprint,
    apicult: Apicult
  ): NexusExtendTypeDef<string>[];
  getRestEndpoints(
    blueprint: ModelBlueprint,
    apicult: Apicult
  ): RestEndpoint<any, any>[];
}

export type ModelBrlueprintTransformBaseParams = {
  readonly args: ModelArgs;
};

export type ModelBlueprintTransformParams<T> =
  | CountBlueprintTransformParams
  | CreateOneBlueprintTransformParams<T>
  | DeleteOneBlueprintTransformParams<T>
  | DistinctBlueprintTransformParams<T>
  | FindFirstBlueprintTransformParams<T>
  | FindOneBlueprintTransformParams<T>
  | FindManyBlueprintTransformParams<T>
  | UpdateOneBlueprintTransformParams<T>;

/**
 * Options for the ModelBlueprint constructor
 */
interface ModelBlueprintConstructorParams {
  type: ModelBlueprintType;
  model: Model<any>;
  policies: PolicyList;
}

/**
 * Save cached files from filesystem
 */
const cachedBlueprintFilesHashMap: Record<
  ModelBlueprintType,
  ModelBlueprintResolverType
> = {
  count: undefined,
  createOne: undefined,
  deleteOne: undefined,
  distinct: undefined,
  findFirst: undefined,
  findMany: undefined,
  findOne: undefined,
  updateOne: undefined,
};

export class ModelBlueprint {
  params: ModelBlueprintConstructorParams;
  name: string;
  type: ModelBlueprintType;
  model: Model<any>;
  policies: PolicyList;
  inputTypeName: string;
  operation: ModelBlueprintOperation;
  endpointUrl: string;

  static countOutputTypeName = "Count";
  static sortDirectionEnumTypeName = "SortDirectionEnum";
  static openApiPaginateObjectName = "PaginateParams";

  constructor(params: ModelBlueprintConstructorParams) {
    this.params = params;

    this.type = params.type;
    this.model = params.model;
    this.policies = params.policies;

    this.name = {
      createOne: camelCase(`create_${this.model.singularName}`),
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
      count: null,
      distinct: null,
      findMany: null,
      findOne: null,
      findFirst: null,
      updateOne: pascalCase(`update_${this.model.singularName}_input`),
      deleteOne: pascalCase(`delete_${this.model.singularName}_input`),
    }[this.type];

    this.endpointUrl = {
      createOne: `/${this.model.pluralName}`,
      count: `/${this.model.pluralName}/-/count`,
      distinct: `/${this.model.pluralName}/-/distinct`,
      findMany: `/${this.model.pluralName}`,
      findOne: `/${this.model.pluralName}/{${this.model.primaryKey}}`,
      findFirst: `/${this.model.pluralName}`,
      updateOne: `/${this.model.pluralName}/{${this.model.primaryKey}}`,
      deleteOne: `/${this.model.pluralName}/{${this.model.primaryKey}}`,
    }[this.type];
  }

  hydrate(apicult: Apicult) {
    const cachedFile = cachedBlueprintFilesHashMap[this.type];

    const importedBlueprint =
      cachedFile ||
      getFilesOfType<ModelBlueprintResolverType>({
        dirs: [apicult.apicultDir],
        types: ["blueprint"],
        filenames: [this.type.toString()],
        serializeName(object) {
          const baseName = basename(object.__filePath);
          const fileName = baseName.split(".");
          return fileName ? fileName[0] : baseName;
        },
      })[0];

    if (!cachedFile) {
      cachedBlueprintFilesHashMap[this.type] = importedBlueprint;
    }

    if (typeof importedBlueprint.getNexusTypeDefs === "function") {
      this.getNexusTypeDefs = () => {
        try {
          return importedBlueprint.getNexusTypeDefs(this, apicult);
        } catch (e) {
          log.error(
            `Could not resolve GraphQL blueprint ${this.type} for model ${this.model.name}`
          );
          log.error(e);
          return null;
        }
      };
    }

    if (typeof importedBlueprint.getRestEndpoints === "function") {
      this.getRestEndpoints = () => {
        try {
          return importedBlueprint.getRestEndpoints(this, apicult);
        } catch (e) {
          log.error(
            `Could not resolve Rest Endpoint blueprint ${this.type} for model ${this.model.name}`
          );
          log.error(e);
          return null;
        }
      };
    }
  }

  getNexusTypeDefs(): NexusExtendTypeDef<string>[] {
    // May be overriden if this.enabled = true
    return [];
  }

  getRestEndpoints(): RestEndpoint<any, any>[] {
    // May be overriden if this.enabled = true
    return [];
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
        [this.operation]: Object.values(this.model.attributes).reduce(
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

  static getOpenApiStaticSchemas() {
    return {
      [ModelBlueprint.openApiPaginateObjectName]: {
        type: "object",
        properties: {
          skip: {
            type: "integer",
            format: "int32",
            description: "Number of results to skip",
            example: 0,
          },
          take: {
            type: "integer",
            format: "int32",
            description: "Number of results to take",
            example: 10,
          },
        },
      },
    };
  }
}
