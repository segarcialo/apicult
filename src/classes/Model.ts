// dependencies
import { singular, plural } from "pluralize";
import _, {
  camelCase,
  reduce,
  map,
  each,
  compact,
  isEmpty,
  snakeCase,
  merge,
  mapValues,
  defaults,
  isBoolean,
  isArray,
} from "lodash";

// lib
import pascalCase from "../lib/utils/pascalCase";
import getFilesOfType from "../lib/utils/getFilesOfType";
import getNexusModelTypes from "../lib/nexus/getNexusModelTypes";
import getNexusSortEnumType from "../lib/nexus/getNexusSortEnumType";
import getNexusFilterInputType from "../lib/nexus/getNexusFilterInputType";

import parsePrismaWhere from "../lib/prisma/parsePrismaWhere";
import parsePrismaOrderBy from "../lib/prisma/parsePrismaOrderBy";

import { getModelErrors } from "../lib/utils/getModelErrors";

// models
import {
  PersimonModelAttribute,
  PersimonModelAttributeParams,
} from "./ModelAttribute";
import { PersimonPolicyNamesList } from "./Policy";
import { PersimonModelCrudAction, PersimonModelCrud } from "./ModelCrud";

import type {
  NexusEnumTypeDef,
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
} from "nexus/dist/core";

import type { Persimon, PersimonContext } from "./Persimon";
import seedPrismaData from "../lib/prisma/seedPrismaData";

/**
 * Parameters for PersimonModel constructor
 */
export interface PersimonModelParams {
  /**
   * Name for the model. It will be PascalCased.
   *
   * It will be the name given to associated GraphQL API class
   * and to Prisma database table
   */
  name: string;

  /**
   * Name for the database table of the model. Defaults to model name in snake_case.
   */
  tableName?: string;

  /**
   * Custom singular name for the model.
   *
   * This will be used by `createOne` and `findOne` blueprints and
   * to name the entity in `context.db`.
   *
   * If none is provided, a singular version for the `name` value will be used.
   */
  singularName?: string;

  /**
   * Custom plural name for the model.
   *
   * This will be used by `findMany` blueprint.
   *
   * If none is provided, a plural version for the `name` value will be used.
   */
  pluralName?: string;

  /**
   * Default name of the attribute for the associated foreign model reverse relation.
   * Defaults to a pluralized camelCased version of the model if not provided.
   * If a model attribute has a `reverseAttributeName` value, it is overridden.
   *
   * Ignored if `type` is not set to `model`.
   */
  reverseAttributeName?: string;

  /**
   * Custom description for the model
   */
  description?: string;

  /**
   * Name of the attribute defined in `attributes` that acts as primary key
   */
  primaryKey: string;

  /**
   * List of model attributes.
   *
   * Each one refers to a column in the database and a value returnable by the API
   */
  attributes: Record<string, PersimonModelAttributeParams>;

  /**
   * Configuration for the automated Persimon CRUD blueprints
   */
  crud?:
    | Record<PersimonModelCrudAction, PersimonPolicyNamesList>
    | PersimonPolicyNamesList;

  /**
   * Seed data for the model.
   * Model data will be dropped and reset to this seed data when app is started as `--seed`.
   */
  seeds?: any;

  seedOptions?: PersimonModelSeedOptions;

  /**
   * Resolver function executed before a model is created by a blueprint.
   *
   * @async
   * @param {PersimonControllerAttributes} model Object to pass to Prisma `create` function
   * @param {PersimonContext} context Context in which the controller is being called
   */
  beforeCreate?(
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any>;

  /**
   * Resolver function executed after a model is created by a blueprint.
   *
   * @async
   * @param {PersimonControllerAttributes} model Returned object by Prisma `create` function without any populated relation
   * @param {PersimonContext} context Context in which the controller is being called
   */
  afterCreate?(
    id: any,
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any>;

  /**
   * Resolver function executed before a model is updated by a blueprint.
   *
   * @async
   * @param {PersimonControllerAttributes} model Object to pass to Prisma `update` function
   * @param {PersimonContext} context Context in which the controller is being called
   */
  beforeUpdate?(
    id: any,
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any>;

  /**
   * Resolver function executed after a model is updated by a blueprint.
   *
   * @async
   * @param {PersimonControllerAttributes} model Returned object by Prisma `update` function without any populated relation
   * @param {PersimonContext} context Context in which the controller is being called
   */
  afterUpdate?(
    id: any,
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any>;

  /**
   * Resolver function executed before a model is deleted by a blueprint.
   *
   * @async
   * @param {PersimonControllerAttributes} model Object to pass to Prisma `delete` function
   * @param {PersimonContext} context Context in which the controller is being called
   */
  beforeDelete?(id: any, context: PersimonContext): Promise<any>;

  /**
   * Resolver function executed after a model is deleted by a blueprint.
   *
   * @async
   * @param {PersimonControllerAttributes} model Returned object by Prisma `delete` function without any populated relation
   * @param {PersimonContext} context Context in which the controller is being called
   */
  afterDelete?(
    id: any,
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any>;
}

export interface PersimonModelSeed {
  model: PersimonModel;
  options: PersimonModelSeedOptions;
  after: string[];
  data: any[];
}

export interface PersimonModelSeedOptions {
  drop?: boolean;
  skipDuplicates?: boolean;
}

/**
 * Database and API model
 */
export class PersimonModel {
  name: string;
  tableName: string;
  pluralName: string;
  singularName: string;
  reverseAttributeName: string;
  description: string;
  primaryKey: string;
  attributes: Record<string, PersimonModelAttribute>;
  errors: string[] = [];
  crud: Record<PersimonModelCrudAction, PersimonModelCrud>;
  nexusSortEnumTypeName: string;
  nexusSortEnumTypeDef: NexusEnumTypeDef<string>;
  nexusFilterInputTypeName: string;
  nexusFilterInputTypeDef: NexusInputObjectTypeDef<string>;
  nexusModelTypeName: string;
  nexusModelTypeDefs: (
    | NexusObjectTypeDef<string>
    | NexusInputObjectTypeDef<string>
    | NexusEnumTypeDef<string>
  )[];
  seeds: any;
  seedOptions: PersimonModelSeedOptions;

  foreignReverseAttributes: PersimonModelAttribute[] = [];

  constructor(params: PersimonModelParams) {
    this.description = (params.description || params.name).trim();
    this.primaryKey = camelCase(params.primaryKey).trim();

    this.name = pascalCase(params.name.trim());
    this.tableName = params.tableName || snakeCase(this.name);
    this.singularName = camelCase(
      this.singularName || singular(this.name)
    ).trim();
    this.pluralName = camelCase(this.pluralName || plural(this.name)).trim();
    this.reverseAttributeName = params.reverseAttributeName || this.pluralName;

    this.attributes = reduce(
      params.attributes,
      (memo, attribute, attributeName) => {
        const modelAttribute = new PersimonModelAttribute({
          ...attribute,
          name: attributeName,
          _model: this,
        });

        return {
          ...memo,
          [modelAttribute.name]: modelAttribute,
        };
      },
      {}
    );

    let sanitizedCrudParam: Record<
      PersimonModelCrudAction,
      PersimonPolicyNamesList
    > =
      isArray(params.crud) || isBoolean(params.crud)
        ? {
            create: params.crud as any,
            read: params.crud as any,
            update: params.crud as any,
            delete: params.crud as any,
          }
        : (params.crud as any);

    this.crud = mapValues(
      sanitizedCrudParam,
      (policies, type: PersimonModelCrudAction) =>
        new PersimonModelCrud({
          model: this,
          type,
          policies,
        })
    );

    this.seeds = params.seeds;

    this.seedOptions = defaults(params.seedOptions, {
      drop: false,
      skipDuplicates: true,
    });

    this.beforeCreate = params.beforeCreate || this.beforeCreate;
    this.afterCreate = params.afterCreate || this.afterCreate;

    this.beforeUpdate = params.beforeUpdate || this.beforeUpdate;
    this.afterUpdate = params.afterUpdate || this.afterUpdate;

    this.beforeDelete = params.beforeDelete || this.beforeDelete;
    this.afterDelete = params.afterDelete || this.afterDelete;
  }

  static getModels(persimon: Persimon) {
    const models = [
      // Client models
      ...(getFilesOfType([persimon.src], "model") as PersimonModel[]),
      // Scalar models (i.e. __File)
      ...compact(map(persimon.scalars, (s) => s.model)),
    ];

    // First, all model attributes need hydration to check foreign relationships
    each(models, (model) => {
      each(model.attributes, (attribute) => {
        attribute.hydrate(persimon, models as PersimonModel[]);
      });
    });

    // Once every model attribute is hydrated, check for errors in every model
    each(models, (model) => {
      model.errors = getModelErrors(model, models);
    });

    // If an error is encountered in a model, models are returned as is
    if (PersimonModel.getErrors(models, true)) {
      return models;
    }

    // If no errors are found, models are hydrated before returned
    each(models, (model) => {
      model.hydrate(persimon);
    });

    return models;
  }

  hydrate(persimon: Persimon) {
    this.nexusModelTypeName = this.name;
    this.nexusSortEnumTypeName = pascalCase(`${this.name}_sort_enum`);
    this.nexusFilterInputTypeName = pascalCase(`${this.name}_filter_input`);

    this.nexusModelTypeDefs = getNexusModelTypes(this);
    this.nexusSortEnumTypeDef = getNexusSortEnumType(this);
    this.nexusFilterInputTypeDef = getNexusFilterInputType(this);

    each(this.crud, (crud) => {
      crud.hydrate(persimon);
    });
  }

  getNexusTypeDefs() {
    return compact([
      this.nexusSortEnumTypeDef,
      this.nexusFilterInputTypeDef,
      ...map(this.attributes, (a) => a.getNexusTypeDefs()),
      ...map(this.crud, (b) => b.getNexusTypeDefs()),
      ...this.nexusModelTypeDefs,
    ]);
  }

  parsePrismaWhere(filters: any, insensitive: boolean = true) {
    return parsePrismaWhere(this, filters, insensitive);
  }

  parsePrismaOrderBy(sort: string) {
    return parsePrismaOrderBy(this, sort);
  }

  parsePrismaModel(data: any = {}) {
    return reduce(
      data,
      (memo, value, key) => {
        const attribute = this.attributes[key];

        if (!attribute) {
          return memo;
        }

        if (attribute.type === "model") {
          return {
            ...memo,
            [attribute.foreignAttributeName]:
              attribute.foreignModelPrimaryKey.serialize(value),
          };
        }

        return {
          ...memo,
          [key]: attribute.serialize(value),
        };
      },
      {}
    );
  }

  static getErrors(models: PersimonModel[], silent: boolean) {
    let hasErrors = false;

    // Model errors
    each(models, (model) => {
      if (!isEmpty(model.errors)) {
        if (silent) {
          hasErrors = true;
          return;
        }

        if (!hasErrors) {
          console.log();
          console.log(
            "⚠ Oops! It looks like some PersimonModels might have inconsistencies."
          );
        }

        hasErrors = true;

        console.log();
        console.log(`Errors in model \`${model.name}\`:`);
        console.log(map(model.errors, (error) => `\t* ${error}`).join("\n"));
        console.log();
      }
    });

    return hasErrors;
  }

  getShieldRules() {
    const modelRules = reduce(
      this.attributes,
      (memo, attribute) => merge(memo, attribute.getShieldRules()),
      {}
    );

    const crudRules = reduce(
      this.crud,
      (memo, crud) => merge(memo, crud.getShieldRules()),
      {}
    );

    return merge(modelRules, crudRules);
  }

  static async seedData(persimon: Persimon) {
    return seedPrismaData(persimon);
  }

  async beforeCreate(
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any> {
    // Possibly overridden
    return model;
  }

  async afterCreate(
    id: any,
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any> {
    // Possibly overridden
    return model;
  }

  async beforeUpdate(
    id: any,
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any> {
    // Possibly overridden
    return model;
  }

  async afterUpdate(
    id: any,
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any> {
    // Possibly overridden
    return model;
  }

  async beforeDelete(id: any, context: PersimonContext): Promise<any> {
    // Possibly overridden
    return;
  }

  async afterDelete(
    id: any,
    model: Record<string, any>,
    context: PersimonContext
  ): Promise<any> {
    // Possibly overridden
    return model;
  }
}
