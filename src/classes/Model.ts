import {
    camelCase, compact, each, filter, isArray, isBoolean, isEmpty, map, mapValues, merge, reduce,
    snakeCase, some, uniq
} from "lodash";
// dependencies
import { plural, singular } from "pluralize";

import getNexusFilterInputType from "../lib/nexus/getNexusFilterInputType";
import getNexusModelTypes from "../lib/nexus/getNexusModelTypes";
import getNexusSortEnumType from "../lib/nexus/getNexusSortEnumType";
import parsePrismaOrderBy from "../lib/prisma/parsePrismaOrderBy";
import parsePrismaWhere from "../lib/prisma/parsePrismaWhere";
import getFilesOfType from "../lib/utils/getFilesOfType";
import { getModelErrors } from "../lib/utils/getModelErrors";
// lib
import pascalCase from "../lib/utils/pascalCase";
// models
import { ModelAttribute, ModelAttributeParams } from "./ModelAttribute";
import { ModelBlueprintType } from "./ModelBlueprint";
import { ModelCrud, ModelCrudAction } from "./ModelCrud";
import { PolicyNamesList } from "./Policy";
import { Seed } from "./Seed";

import type {
  NexusEnumTypeDef,
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
} from "nexus/dist/core";

import type { Persimon, Context } from "./Persimon";

export type ModelRecord = Record<string, any>;
export type ModelChanges = Record<string, any>;

// export type ModelArgs = Record<string, any>;

export interface ModelArgs {
  filters?: Record<string, any>;
  data?: any;
  skip?: number;
  sort?: string;
  take?: number;
}

/**
 * Parameters for Model constructor
 */
export interface ModelParams {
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
  attributes: Record<string, ModelAttributeParams>;

  /**
   * Configuration for the automated Persimon CRUD blueprints
   */
  policies: Record<ModelCrudAction, PolicyNamesList> | PolicyNamesList;

  /**
   * If set to `true`, delete actions such as `context.db.delete` and `context.db.deleteMany`
   * will not delete the record in database, but to update a `deletedAt` attribute
   *
   * Defaults to `true`
   */
  softDelete?: boolean;

  /**
   * Resolver function executed before a model is created by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Object to pass to Prisma `create` function
   * @param {params.Context} context Context in which the controller is being called
   */
  beforeCreate?(params: ModelBeforeCreateParams): Promise<any>;

  /**
   * Resolver function executed after a model is created by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `create` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterCreate?(params: ModelAfterCreateParams): Promise<any>;

  /**
   * Resolver function executed before a model is updated by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Object to pass to Prisma `update` function
   * @param {params.Context} context Context in which the controller is being called
   */
  beforeUpdate?(params: ModelBeforeUpdateParams): Promise<any>;

  /**
   * Resolver function executed after a model is updated by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `update` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterUpdate?(params: ModelAfterUpdateParams): Promise<any>;

  /**
   * Resolver function executed before a model is deleted by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Object to pass to Prisma `delete` function
   * @param {params.Context} context Context in which the controller is being called
   */
  beforeDelete?(params: ModelBeforeDeleteParams): Promise<any>;

  /**
   * Resolver function executed after a model is deleted by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `delete` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterDelete?(params: ModelAfterDeleteParams): Promise<any>;

  /**
   * Function to transform inputs of blueprints to apply row-level permissions.
   * Returned object will be forwarded to blueprint as `args`
   *
   * @async
   * @param {params.ModelArgs} args Object containing all args passed by the user
   * @param {params.ModelBlueprintType} action Blueprint type
   * @param {params.Context} context Persimon context with user data
   */
  transformArgs?(params: ModelTransformArgsParams): Promise<ModelArgs>;

  /**
   * Function to transform output of blueprints to apply row-level permissions.
   * Returned object will be forwarded to client
   *
   * @async
   * @param {params.ModelArgs} args Object containing all args passed by the user
   * @param {params.ModelBlueprintType} action Blueprint type
   * @param {params.Context} context Persimon context with user data
   */
  transformOutput?(params: ModelTransformOutputParams): Promise<ModelArgs>;
}

export interface ModelBeforeCreateParams {
  record: ModelRecord;
  context: Context;
}

export interface ModelAfterCreateParams {
  record: ModelRecord;
  context: Context;
}

export interface ModelBeforeUpdateParams {
  record: ModelRecord;
  changes: ModelChanges;
  context: Context;
}

export interface ModelAfterUpdateParams {
  newRecord: ModelRecord;
  oldRecord: ModelRecord;
  context: Context;
}

export interface ModelBeforeDeleteParams {
  record: ModelRecord;
  criteria: ModelRecord;
  context: Context;
}

export interface ModelAfterDeleteParams {
  record: ModelRecord;
  context: Context;
}

export interface ModelTransformArgsParams {
  args: ModelArgs;
  action: ModelBlueprintType;
  context: Context;
}

export interface ModelTransformOutputParams {
  args: ModelArgs;
  output: any;
  action: ModelBlueprintType;
  context: Context;
}

/**
 * Database and API model
 */
export class Model {
  params: ModelParams;
  name: string;
  tableName: string;
  pluralName: string;
  singularName: string;
  reverseAttributeName: string;
  description: string;
  primaryKey: string;
  attributes: Record<string, ModelAttribute>;
  errors: string[] = [];
  crud: Record<ModelCrudAction, ModelCrud>;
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
  foreignReverseAttributes: ModelAttribute[] = [];
  seed: Seed;
  softDelete: boolean;

  hasBeforeCreate = false;
  hasAfterCreate = false;
  hasBeforeUpdate = false;
  hasAfterUpdate = false;
  hasBeforeDelete = false;
  hasAfterDelete = false;

  constructor(params: ModelParams) {
    this.params = params;
    this.description = (params.description || params.name).trim();
    this.primaryKey = camelCase(params.primaryKey).trim();
    this.softDelete = params.softDelete ?? false;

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
        const modelAttribute = new ModelAttribute(
          {
            ...attribute,
            name: attributeName,
          },
          this
        );

        return {
          ...memo,
          [modelAttribute.name]: modelAttribute,
        };
      },
      {}
    );

    // If model has `softDelete` enabled, create also private `deletedAt` attribute
    if (this.softDelete) {
      this.attributes = {
        ...this.attributes,
        deletedAt: new ModelAttribute(
          {
            name: "deletedAt",
            type: "datetime",
            required: false,
            private: true,
          },
          this
        ),
      };
    }

    let sanitizedCrudParam: Record<ModelCrudAction, PolicyNamesList> =
      isArray(params.policies) || isBoolean(params.policies)
        ? {
            create: params.policies as PolicyNamesList,
            read: params.policies as PolicyNamesList,
            update: params.policies as PolicyNamesList,
            delete: params.policies as PolicyNamesList,
          }
        : params.policies;

    this.crud = mapValues(
      sanitizedCrudParam,
      (policies, type: ModelCrudAction) =>
        new ModelCrud(
          {
            type,
            policies,
          },
          this
        )
    );

    if (params.beforeCreate) {
      this.beforeCreate = params.beforeCreate;
      this.hasBeforeCreate = true;
    }

    if (params.afterCreate) {
      this.afterCreate = params.afterCreate;
      this.hasAfterCreate = true;
    }

    if (params.beforeUpdate) {
      this.beforeUpdate = params.beforeUpdate;
      this.hasBeforeUpdate = true;
    }

    if (params.afterUpdate) {
      this.afterUpdate = params.afterUpdate;
      this.hasAfterUpdate = true;
    }

    if (params.beforeDelete) {
      this.beforeDelete = params.beforeDelete;
      this.hasBeforeDelete = true;
    }

    if (params.afterDelete) {
      this.afterDelete = params.afterDelete;
      this.hasAfterDelete = true;
    }

    if (params.transformArgs) {
      this.transformArgs = params.transformArgs;
    }

    if (params.transformOutput) {
      this.transformOutput = params.transformOutput;
    }
  }

  static getModels(persimon: Persimon) {
    const models = [
      // Client models
      ...(getFilesOfType([persimon.src], ["model"]) as Model[]),
      // Scalar models (i.e. __File)
      ...compact(map(persimon.scalars, (s) => s.model)),
    ];

    // First, all model attributes need hydration to check foreign relationships
    each(models, (model) => {
      each(model.attributes, (attribute) => {
        attribute.hydrate(persimon, models as Model[]);
      });
    });

    // Once every model attribute is hydrated, check for errors in every model
    each(models, (model) => {
      model.errors = getModelErrors(model, models);
    });

    // If an error is encountered in a model, models are returned as is
    if (Model.getErrors(models, true)) {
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

  parsePrismaWhere(
    filters: Record<string, any> = {},
    insensitive: boolean = true
  ) {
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

  static getErrors(models: Model[], silent: boolean) {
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
            "⚠ Oops! It looks like some Models might have inconsistencies."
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

  static getShieldRules(persimon: Persimon) {
    // Merge rules from all sources
    // There is a special edge-case where models can be denied but an associated model
    // with a type: model attribute can point to the denied model.
    // In this case, the model is allowed with an OR clause

    const rules = map(persimon.models, (model) => {
      // Check if current model is referenced by another model
      const foreignRefModels = filter(
        persimon.models,
        (m) =>
          m.name !== model.name &&
          some(
            m.attributes,
            (a) => a.type === "model" && a.foreignModel.name === model.name
          )
      );

      // Check if current model is referenced by another controller
      const foreignRefControllers = filter(persimon.controllers, (c) =>
        some(c.output, (o) => o.type === "model" && o.model.name === model.name)
      );

      // Get policies for referenced models/controllers to pass down to model attribute getShield method
      const additionalOrPolicies = uniq([
        ...map(foreignRefModels, (m) => m.crud.read.policies),
        ...map(foreignRefControllers, (c) => c.policies),
      ]);

      if (persimon.debug) {
        console.log();
        console.log(`===> Policies for model ${model.name}`);
        console.log(`Found foreignRefModels=${foreignRefModels.length}`);
        console.log(
          `Found foreignRefControllers=${foreignRefControllers.length}`
        );
        console.log(`AdditionalOrPolicies: ${additionalOrPolicies.length}`);
        console.log(additionalOrPolicies);
      }

      const modelRules = reduce(
        model.attributes,
        (memo, attribute) =>
          merge(memo, attribute.getShieldRules(additionalOrPolicies)),
        {}
      );

      const crudRules = reduce(
        model.crud,
        (memo, crud) => merge(memo, crud.getShieldRules()),
        {}
      );

      return merge(modelRules, crudRules);
    });

    return reduce(rules, (memo, rule) => merge(memo, rule), {});
  }

  async beforeCreate(params: ModelBeforeCreateParams): Promise<ModelRecord> {
    return params.record;
  }

  async afterCreate(params: ModelAfterCreateParams): Promise<void> {}

  async beforeUpdate(params: ModelBeforeUpdateParams): Promise<ModelRecord> {
    return params.record;
  }

  async afterUpdate(params: ModelAfterUpdateParams): Promise<void> {}

  async beforeDelete(params: ModelBeforeDeleteParams): Promise<void> {}

  async afterDelete(params: ModelAfterDeleteParams): Promise<void> {}

  async transformArgs(params: ModelTransformArgsParams): Promise<ModelArgs> {
    return params.args;
  }

  async transformOutput(params: ModelTransformOutputParams): Promise<any> {
    return params.output;
  }
}
