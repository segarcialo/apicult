import {
  camelCase,
  compact,
  each,
  filter,
  find,
  has,
  includes,
  isArray,
  isBoolean,
  isEmpty,
  map,
  mapValues,
  merge,
  omit,
  reduce,
  snakeCase,
  some,
  startsWith,
  uniq,
} from "lodash";
// dependencies
import { plural, singular } from "pluralize";

import getNexusFilterInputType from "@/lib/nexus/getNexusFilterInputType";
import getNexusModelTypes from "@/lib/nexus/getNexusModelTypes";
import getNexusSortEnumType from "@/lib/nexus/getNexusSortEnumType";
import parsePrismaOrderBy from "@/lib/prisma/parsePrismaOrderBy";
import parsePrismaWhere from "@/lib/prisma/parsePrismaWhere";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import { getModelErrors } from "@/lib/utils/getModelErrors";
// lib
import pascalCase from "@/lib/utils/pascalCase";

import { Apicult, Context, log } from "./Apicult";
// models
import { ModelAttribute, ModelAttributeParams } from "./ModelAttribute";
import { ModelBlueprintType } from "./ModelBlueprint";
import { ModelCrud, ModelCrudAction } from "./ModelCrud";
import { PolicyNamesList } from "./Policy";
import { RestEndpoint } from "./RestEndpoint";
import { Seed } from "./Seed";

import type {
  NexusEnumTypeDef,
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
} from "nexus/dist/core";

export type ModelRecord = Record<string, any>;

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
export interface ModelParams<T> {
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
   * Configuration for the automated Apicult CRUD blueprints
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
  beforeCreate?(params: ModelBeforeCreateParams<T>): Promise<any>;

  /**
   * Resolver function executed after a model is created by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `create` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterCreate?(params: ModelAfterCreateParams<T>): Promise<any>;

  /**
   * Resolver function executed before a model is updated by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Object to pass to Prisma `update` function
   * @param {params.Context} context Context in which the controller is being called
   */
  beforeUpdate?(params: ModelBeforeUpdateParams<T>): Promise<any>;

  /**
   * Resolver function executed after a model is updated by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `update` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterUpdate?(params: ModelAfterUpdateParams<T>): Promise<any>;

  /**
   * Resolver function executed before a model is deleted by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Object to pass to Prisma `delete` function
   * @param {params.Context} context Context in which the controller is being called
   */
  beforeDelete?(params: ModelBeforeDeleteParams<T>): Promise<any>;

  /**
   * Resolver function executed after a model is deleted by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `delete` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterDelete?(params: ModelAfterDeleteParams<T>): Promise<any>;

  /**
   * Function to transform inputs of blueprints.
   * Useful for applying row-level permissions.
   * Returned object will be forwarded to blueprint as `args`
   *
   * @async
   * @param {ModelArgs} params.args Object containing all args passed by the user
   * @param {ModelCrudAction} params.action CRUD action type
   * @param {ModelBlueprintType} params.blueprint Blueprint type
   * @param {Context} params.context Apicult context with user data
   */
  transformArgs?(params: ModelTransformArgsParams): Promise<ModelArgs>;

  /**
   * Function to transform output of blueprints.
   * Useful for applying row-level permissions.
   * Returned object will be forwarded to client
   *
   * @async
   * @param {ModelArgs} params.args Object containing all args passed by the user
   * @param {ModelCrudAction} params.action CRUD action type
   * @param {ModelBlueprintType} params.blueprint Blueprint type
   * @param {Context} params.context Apicult context with user data
   * @param {any} params.output Output of the blueprint
   */
  transformOutput?(params: ModelTransformOutputParams): Promise<ModelArgs>;

  /**
   * Function to check if a record is allowed to be returned.
   * `allowRecordAttributes` must be defined if `allowRecord` needs more than the record's primary key
   * Called before any write blueprint (create, update, delete) is performed
   * and after every read blueprint is performed
   * Called after `transformArgs` and before `transformOutput`
   *
   * @async
   * @param {ModelCrudAction} params.action CRUD action type
   * @param {ModelBlueprintType} params.blueprint Blueprint type
   * @param {Context} params.context Apicult context with user data
   * @param {any} params.record Model record
   */
  allowRecord?(params: ModelAllowRecordParams<T>): Promise<boolean>;

  /**
   * Attribute names required for `allowRecord` to work.
   * Used to reduce database workload when fetching models to only execute `allowRecord`
   * Defaults to only primary key
   */
  allowRecordAttributes?: string[];

  /**
   * Function to define if `allowRecord` needs to be applied for the current transaction.
   * This can prevent slow queries where records have to be checked one by one for user
   * which do not have row-level restrictions (ie. administrators)
   * Defaults to `false` if no custom `allowRecord` function is defined or `true` if it is.
   */
  isAllowRecordNeeded?(
    params: ModelIsAllowRecordNeededParams
  ): Promise<boolean>;
}

export interface ModelBeforeCreateParams<T> {
  record: T;
  context: Context;
}

export interface ModelAfterCreateParams<T> {
  record: T;
  context: Context;
}

export interface ModelBeforeUpdateParams<T> {
  record: T;
  changes: Partial<T>;
  context: Context;
}

export interface ModelAfterUpdateParams<T> {
  newRecord: T;
  oldRecord: T;
  context: Context;
}

export interface ModelBeforeDeleteParams<T> {
  record: T;
  criteria: ModelRecord;
  context: Context;
}

export interface ModelAfterDeleteParams<T> {
  record: T;
  context: Context;
}

export interface ModelTransformArgsParams {
  args: ModelArgs;
  action: ModelCrudAction;
  blueprint: ModelBlueprintType;
  context: Context;
}

export interface ModelTransformOutputParams {
  args: ModelArgs;
  output: any;
  action: ModelCrudAction;
  blueprint: ModelBlueprintType;
  context: Context;
}

export interface ModelAllowRecordParams<T> {
  action: ModelCrudAction;
  blueprint: ModelBlueprintType;
  context: Context;
  record: T;
}

export interface ModelAllowRecordsParams<T> {
  action: ModelCrudAction;
  blueprint: ModelBlueprintType;
  context: Context;
  records: T[];
}

export interface ModelIsAllowRecordNeededParams {
  action: ModelCrudAction;
  blueprint: ModelBlueprintType;
  context: Context;
}

/**
 * Database and API model
 */
export class Model<T extends ModelRecord> {
  params: ModelParams<T>;

  name: string;
  prismaName: string;
  openApiName: string;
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
  allowRecordAttributes: string[];

  hasBeforeCreate = false;
  hasAfterCreate = false;
  hasBeforeUpdate = false;
  hasAfterUpdate = false;
  hasBeforeDelete = false;
  hasAfterDelete = false;

  constructor(params: ModelParams<T>) {
    this.params = params;
    this.description = (params.description || params.name).trim();
    this.primaryKey = camelCase(params.primaryKey).trim();
    this.softDelete = params.softDelete ?? false;

    this.name = pascalCase(params.name.trim());
    this.prismaName = camelCase(this.name);

    this.openApiName = `${this.name}Model`;
    this.tableName = params.tableName || snakeCase(this.name);
    this.singularName = camelCase(
      params.singularName || singular(this.name)
    ).trim();
    this.pluralName = camelCase(params.pluralName || plural(this.name)).trim();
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

    const sanitizedCrudParam: Record<ModelCrudAction, PolicyNamesList> =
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

    this.hasBeforeCreate = Boolean(params.beforeCreate);
    this.hasAfterCreate = Boolean(params.afterCreate);
    this.hasBeforeUpdate = Boolean(params.beforeUpdate);
    this.hasAfterUpdate = Boolean(params.afterUpdate);
    this.hasBeforeDelete = Boolean(params.beforeDelete);
    this.hasAfterDelete = Boolean(params.afterDelete);
  }

  static getModels(apicult: Apicult) {
    const models = [
      // Client models
      ...getFilesOfType<Model<any>>([apicult.distDir], ["model"]),
      // Scalar models (i.e. __File)
      ...compact(map(apicult.scalars, (s) => s.model)),
    ];

    // First, all model attributes need hydration to check foreign relationships
    each(models, (model) => {
      each(model.attributes, (attribute) => {
        attribute.hydrate(apicult, models as Model<any>[]);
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
      model.hydrate(apicult);
    });

    return models;
  }

  hydrate(apicult: Apicult) {
    this.nexusModelTypeName = this.name;
    this.nexusSortEnumTypeName = pascalCase(`${this.name}_sort_enum`);
    this.nexusFilterInputTypeName = pascalCase(`${this.name}_filter_input`);

    this.nexusModelTypeDefs = getNexusModelTypes(this);
    this.nexusSortEnumTypeDef = getNexusSortEnumType(this);
    this.nexusFilterInputTypeDef = getNexusFilterInputType(this);

    each(this.crud, (crud) => {
      crud.hydrate(apicult);
    });

    const allAttributeNames = map(this.attributes, (a) =>
      a.getPrismaAttributeName()
    );

    if (isEmpty(this.params.allowRecordAttributes)) {
      this.allowRecordAttributes = allAttributeNames;
    } else {
      this.allowRecordAttributes = reduce(
        this.params.allowRecordAttributes,
        (memo, name) => {
          if (includes(allAttributeNames, name) && !includes(memo, name)) {
            return [...memo, name];
          }

          return memo;
        },
        [this.primaryKey] as string[]
      );
    }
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

  parsePrismaWhere(filters: Record<string, any> = {}, insensitive = true) {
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

  static getErrors(models: Model<any>[], silent: boolean) {
    let hasErrors = false;

    // Model errors
    each(models, (model) => {
      if (!isEmpty(model.errors)) {
        if (silent) {
          hasErrors = true;
          return;
        }

        if (!hasErrors) {
          log.warn();
          log.warn(
            "⚠ Oops! It looks like some Models might have inconsistencies."
          );
        }

        hasErrors = true;

        log.error();
        log.error(`Errors in model \`${model.name}\`:`);

        each(model.errors, (error) => log.error(`\t ${error}`));

        log.error();
      }
    });

    return hasErrors;
  }

  static getShieldRules(apicult: Apicult) {
    // Merge rules from all sources
    // There is a special edge-case where models can be denied but an associated model
    // with a type: model attribute can point to the denied model.
    // In this case, the model is allowed with an OR clause

    const rules = map(apicult.models, (model) => {
      // Check if current model is referenced by another model
      const foreignRefModels = filter(
        apicult.models,
        (m) =>
          m.name !== model.name &&
          some(
            m.attributes,
            (a) => a.type === "model" && a.foreignModel.name === model.name
          )
      );

      // Check if current model is referenced by another controller
      const foreignRefControllers = filter(apicult.controllers, (c) =>
        some(c.output, (o) => o.type === "model" && o.model.name === model.name)
      );

      // Get policies for referenced models/controllers to pass down to model attribute getShield method
      const additionalOrPolicies = uniq([
        ...map(foreignRefModels, (m) => m.crud.read.policies),
        ...map(foreignRefControllers, (c) => c.policies),
      ]);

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

  async beforeCreate(params: ModelBeforeCreateParams<T>) {
    if (this.params.beforeCreate) {
      return this.params.beforeCreate(params).catch((error: any) => {
        log.error(error);
        throw error;
      });
    }
    return params.record;
  }

  async afterCreate(params: ModelAfterCreateParams<T>) {
    if (this.params.beforeCreate) {
      return this.params.beforeCreate(params).catch((error: any) => {
        log.error(error);
        throw error;
      });
    }
    return params.record;
  }

  async beforeUpdate(params: ModelBeforeUpdateParams<T>) {
    if (this.params.beforeUpdate) {
      return this.params.beforeUpdate(params).catch((error: any) => {
        log.error(error);
        throw error;
      });
    }
    return params.record;
  }

  async afterUpdate(params: ModelAfterUpdateParams<T>) {
    if (this.params.afterUpdate) {
      return this.params.afterUpdate(params).catch((error: any) => {
        log.error(error);
        throw error;
      });
    }

    return params.newRecord;
  }

  async beforeDelete(params: ModelBeforeDeleteParams<T>) {
    if (this.params.beforeDelete) {
      return this.params.beforeDelete(params).catch((error: any) => {
        log.error(error);
        throw error;
      });
    }

    return params.record;
  }

  async afterDelete(params: ModelAfterDeleteParams<T>) {
    if (this.params.afterDelete) {
      return this.params.afterDelete(params).catch((error: any) => {
        log.error(error);
        throw error;
      });
    }
    return params.record;
  }

  async transformArgs(params: ModelTransformArgsParams) {
    if (this.params.transformArgs) {
      return this.params.transformArgs(params).catch((error: any) => {
        log.error(error);
        throw error;
      });
    }
    return params.args;
  }

  async transformOutput(params: ModelTransformOutputParams) {
    if (this.params.transformOutput) {
      return this.params.transformOutput(params).catch((error: any) => {
        log.error(error);
        throw error;
      });
    }
    return params.output;
  }

  async allowRecord(params: ModelAllowRecordParams<T>) {
    const isAllowRecordNeeded = await this.isAllowRecordNeeded(params);

    if (!isAllowRecordNeeded) {
      return true;
    }

    return this.params.allowRecord
      ? this.params.allowRecord(params).catch((error: any) => {
          log.error(error);
          return false;
        })
      : true;
  }

  async isAllowRecordNeeded(params: ModelIsAllowRecordNeededParams) {
    //
    // then just return true. If no allowRecord, return false.

    /**
     * - If it has a custom allowRecord callback but no isAllowRecordNeeded callback defined return true
     * - If it has no allowRecord, return false
     * - If it has allowRecord and isAllowedRecordNeeded, execute isAllowRecordNeeded
     */
    if (this.params.allowRecord) {
      return this.params.isAllowRecordNeeded
        ? this.params.isAllowRecordNeeded(params).catch((error: any) => {
            log.error(error);
            return true;
          })
        : true;
    }

    return false;
  }

  async filterAllowedRecords(params: ModelAllowRecordsParams<T>) {
    const isAllowRecordNeeded = await this.isAllowRecordNeeded({
      action: params.action,
      blueprint: params.blueprint,
      context: params.context,
    });

    if (!isAllowRecordNeeded) {
      return params.records;
    }

    const allowedRecords = compact(
      await Promise.all(
        map(params.records, async (item) => {
          const isAllowed = await this.allowRecord({
            ...omit(params, "records"),
            record: item,
          });

          if (!isAllowed) {
            return undefined;
          }

          return item;
        })
      )
    );

    return allowedRecords;
  }

  getAllowRecordSelectFilter() {
    return reduce(
      this.allowRecordAttributes,
      (memo, name) => ({
        ...memo,
        [name]: true,
      }),
      {} as Record<string, boolean>
    );
  }

  static getRestEndpoints(apicult: Apicult) {
    return reduce(
      apicult.models,
      (memo, model) => {
        const restEndpoints = [
          ...(model.crud.create?.getRestEndpoints() || []),
          ...(model.crud.read?.getRestEndpoints() || []),
          ...(model.crud.update?.getRestEndpoints() || []),
          ...(model.crud.delete?.getRestEndpoints() || []),
        ];

        each(restEndpoints, (endpoint) => {
          endpoint.hydrate(apicult);
        });

        return [...memo, ...restEndpoints];
      },
      [] as RestEndpoint<any, any>[]
    );
  }

  /**
   * Filters private model attributes
   */
  toPublicJson(record: Record<string, any>) {
    return reduce(
      this.attributes,
      (memo, attribute) => {
        if (attribute.private) {
          return memo;
        }

        if (attribute.type === "model") {
          memo[attribute.foreignAttributeName] =
            record[attribute.foreignAttributeName];

          if (has(record, attribute.name)) {
            memo[attribute.name] = attribute.foreignModel.toPublicJson(
              record[attribute.name]
            );
          }

          return memo;
        }

        memo[attribute.name] = record[attribute.name];
        return memo;
      },
      {} as typeof record
    );
  }

  getOpenApiModelSchema() {
    const requiredAttributes = reduce(
      this.attributes,
      (memo, attribute) => {
        if (attribute.private) {
          return memo;
        }

        if (attribute.model.primaryKey === attribute.name) {
          memo.push(attribute.name);
        } else if (attribute.type === "model" && attribute.required) {
          memo.push(attribute.foreignAttributeName);
        } else if (attribute.required) {
          memo.push(attribute.name);
        }

        return memo;
      },
      [] as string[]
    );

    const openApiSchemaAttributes = reduce(
      this.attributes,
      (memo, attribute) => {
        return merge(memo, attribute.getOpenApiAttributeSchema());
      },
      {} as Record<string, any>
    );

    return {
      [this.openApiName]: {
        description: this.description,
        type: "object",
        required: requiredAttributes,
        properties: openApiSchemaAttributes,
        xml: {
          name: this.singularName,
        },
      },
    };
  }

  /**
   * Gets a collection of all ModelAttributes from every Model in the app
   * that point to this model
   */
  getReverseAttributes(apicult: Apicult) {
    const foundAttributes = [] as ModelAttribute[];

    each(apicult.models, (model) => {
      each(model.attributes, (attribute) => {
        if (attribute.type === "model" && attribute.model?.name === this.name) {
          foundAttributes.push(attribute);
        }
      });
    });

    return foundAttributes;
  }

  getRawPrismaInclude(populate: string[], apicult: Apicult) {
    if (isEmpty(populate)) {
      return undefined;
    }

    const reverseAttributes = this.getReverseAttributes(apicult);

    const attributeNames = [
      ...map(this.attributes, (a) => a.name),
      ...map(reverseAttributes, (a) => a.foreignReverseAttributeName),
    ];

    const computedRawInclude = reduce(
      attributeNames,
      (memo, attributeName) => {
        const matchedPopulates = filter(
          populate,
          (p) => p === attributeName || startsWith(p, `${attributeName}.`)
        );

        if (isEmpty(matchedPopulates)) {
          return memo;
        }

        const reducedMatchedPopulates = reduce(
          matchedPopulates,
          (memo2, item2) => {
            const hasMoreExtendedPopulate = Boolean(
              find(
                matchedPopulates,
                (p) => p != item2 && startsWith(p, `${item2}.`)
              )
            );

            return hasMoreExtendedPopulate
              ? memo2
              : merge(memo2, dotSeparatedStringToObject(item2));
          },
          {} as Record<string, any>
        );

        if (isEmpty(reducedMatchedPopulates)) {
          return memo;
        }

        return {
          ...memo,
          ...reducedMatchedPopulates,
        };
      },
      {}
    );

    return isEmpty(computedRawInclude) ? undefined : computedRawInclude;
  }
}

function dotSeparatedStringToObject(text: string) {
  const [firstItem, ...restItems] = text.split(".");

  if (isEmpty(restItems)) {
    return { [firstItem]: true };
  }

  return {
    [firstItem]: {
      include: dotSeparatedStringToObject(restItems.join(".")),
    },
  };
}
