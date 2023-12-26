import { plural, singular } from "pluralize";

import { Apicult, Context, log } from "@/classes/Apicult";
import { ModelAttribute, ModelAttributeParams } from "@/classes/ModelAttribute";
import {
  ModelBlueprintTransformParams,
  ModelBlueprintType,
} from "@/classes/ModelBlueprint";
import {
  ModelCrud,
  ModelCrudAction,
  ModelCrudPolicies,
} from "@/classes/ModelCrud";
import { PolicyNamesList } from "@/classes/Policy";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { Seed } from "@/classes/Seed";
import getNexusFilterInputType from "@/lib/nexus/getNexusFilterInputType";
import getNexusModelTypes from "@/lib/nexus/getNexusModelTypes";
import getNexusSortEnumType from "@/lib/nexus/getNexusSortEnumType";
import parsePrismaOrderBy from "@/lib/prisma/parsePrismaOrderBy";
import parsePrismaWhere from "@/lib/prisma/parsePrismaWhere";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import { getModelErrors } from "@/lib/utils/getModelErrors";
import {
  camelCase,
  compact,
  isEmpty,
  merge,
  omit,
  pascalCase,
  reduce,
  snakeCase,
} from "@/lib/utils/lodash";

import { View, ViewParams } from "./View";

import type {
  NexusEnumTypeDef,
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
} from "nexus/dist/core";
export type ModelRecord = Record<string, any>;

export type ModelDeleteMode = "restrict" | "cascade" | "soft";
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
   * Name for the database schema of the model. Defaults to `public`.
   */
  schemaName?: string;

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
  policies: ModelCrudPolicies;

  /**
   * Delete behaviour (defaults to `restrict`):
   * - `restrict`: Do not allow records to be deleted if they are foreign keys of another table
   * - `cascade`: Delete record and records in other tables that point to this record
   * - `soft`: Do not delete record from table, but add a new column `deletedAt` and update the date
   */
  deleteMode?: "restrict" | "cascade" | "soft";

  /**
   * If set to `true`, auto-generated blueprint mutations will have an arg called
   * `unsafeNonTransactionalMutation: Boolean` that will enable execution without a DB transaction.
   * This will auto-commit all changes written to database and will not rollback if the process
   * throws an error.
   *
   * Use at your own risk!
   */
  allowUnsafeNonTransactionalMutations?: boolean;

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
  transformArgs?(
    params: ModelTransformArgsParams,
    context: Context
  ): Promise<ModelArgs | void>;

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
  transformOutput?<K extends ModelBlueprintTransformParams<T>>(
    params: K,
    context: Context
  ): Promise<K["output"] | void>;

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
  allowRecord?(
    params: ModelAllowRecordParams<T>,
    context: Context
  ): Promise<boolean>;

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
    params: ModelIsAllowRecordNeededParams,
    context: Context
  ): Promise<boolean>;

  /**
   * Resolver function executed before a model is created by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Object to pass to Prisma `create` function
   * @param {params.Context} context Context in which the controller is being called
   */
  beforeCreate?(
    params: ModelBeforeCreateParams<T>,
    context: Context
  ): Promise<any>;

  /**
   * Resolver function executed after a model is created by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `create` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterCreate?(
    params: ModelAfterCreateParams<T>,
    context: Context
  ): Promise<any>;

  /**
   * Resolver function executed before a model is updated by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Object to pass to Prisma `update` function
   * @param {params.Context} context Context in which the controller is being called
   */
  beforeUpdate?(
    params: ModelBeforeUpdateParams<T>,
    context: Context
  ): Promise<any>;

  /**
   * Resolver function executed after a model is updated by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `update` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterUpdate?(
    params: ModelAfterUpdateParams<T>,
    context: Context
  ): Promise<any>;

  /**
   * Resolver function executed before a model is deleted by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Object to pass to Prisma `delete` function
   * @param {params.Context} context Context in which the controller is being called
   */
  beforeDelete?(
    params: ModelBeforeDeleteParams<T>,
    context: Context
  ): Promise<any>;

  /**
   * Resolver function executed after a model is deleted by a blueprint.
   *
   * @async
   * @param {params.ControllerAttributes} model Returned object by Prisma `delete` function without any populated relation
   * @param {params.Context} context Context in which the controller is being called
   */
  afterDelete?(
    params: ModelAfterDeleteParams<T>,
    context: Context
  ): Promise<any>;
}

export interface ModelBeforeCreateParams<T> {
  record: T;
}

export interface ModelAfterCreateParams<T> {
  record: T;
}
export interface ModelBeforeUpdateParams<T> {
  oldRecord: T;
  newRecord: T;
  changes: Partial<T>;
}

export interface ModelAfterUpdateParams<T> {
  newRecord: T;
  oldRecord: T;
  changes: Partial<T>;
}

export interface ModelBeforeDeleteParams<T> {
  record: T;
}

export interface ModelAfterDeleteParams<T> {
  record: T;
}

export interface ModelTransformArgsParams {
  readonly args: ModelArgs;
  readonly action: ModelCrudAction;
  readonly blueprint: ModelBlueprintType;
}

export interface ModelAllowRecordParams<T> {
  action: ModelCrudAction;
  blueprint: ModelBlueprintType;
  record: T;
}

export interface ModelAllowRecordsParams<T> {
  action: ModelCrudAction;
  blueprint: ModelBlueprintType;
  records: T[];
}

export interface ModelIsAllowRecordNeededParams {
  action: ModelCrudAction;
  blueprint: ModelBlueprintType;
}

/**
 * Database and API model
 */
export class Model<T extends ModelRecord> {
  params: ModelParams<T>;

  name: string;
  prismaName: string;
  tableName: string;
  schemaName: string;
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
  nexusFilterInputTypeDef: NexusInputObjectTypeDef<string>;
  nexusModelTypeName: string;
  nexusModelTypeDefs: (
    | NexusObjectTypeDef<string>
    | NexusInputObjectTypeDef<string>
    | NexusEnumTypeDef<string>
  )[];
  foreignReverseAttributes: ModelAttribute[] = [];
  seed: Seed;
  deleteMode: ModelDeleteMode;
  allowRecordAttributes: string[];
  allowUnsafeNonTransactionalMutations: boolean;

  // View attributes
  viewSqlDefinition?: string;
  isView: boolean;
  viewDependencyNames: string[];

  constructor(params: ModelParams<T>, viewParams?: ViewParams<T>) {
    this.params = params;
    this.name = pascalCase(params.name.trim());
    this.tableName = params.tableName || snakeCase(this.name);

    this.isView = Boolean(viewParams?.sql);
    this.viewDependencyNames = viewParams?.viewDependencies || [];
    this.viewSqlDefinition = this.getSqlViewDefinition(viewParams?.sql);

    this.description = (params.description || params.name).trim();
    this.primaryKey = camelCase(params.primaryKey).trim();
    this.deleteMode = params?.deleteMode || ("restrict" as ModelDeleteMode);
    this.allowUnsafeNonTransactionalMutations =
      params?.allowUnsafeNonTransactionalMutations ?? false;

    this.prismaName = camelCase(this.name);

    this.schemaName = params.schemaName || "public";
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
    if (this.deleteMode === "soft") {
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
      Array.isArray(params.policies) || typeof params.policies === "boolean"
        ? {
            create: this.isView ? false : (params.policies as PolicyNamesList),
            read: params.policies as PolicyNamesList,
            update: this.isView ? false : (params.policies as PolicyNamesList),
            delete: this.isView ? false : (params.policies as PolicyNamesList),
          }
        : params.policies;

    this.crud = reduce(
      sanitizedCrudParam,
      (memo, policies, type) => {
        memo[type] = new ModelCrud(
          {
            type: type as ModelCrudAction,
            policies,
          },
          this
        );
        return memo;
      },
      {} as Record<ModelCrudAction, ModelCrud>
    );

    // TODO Check if `this.viewSql` is safe
  }

  static getModels(apicult: Apicult) {
    const models = [
      // Client models
      ...getFilesOfType<Model<any>>({
        dirs: [apicult.distDir],
        types: ["model", "view"],
        serializeName(object) {
          return object.name;
        },
      }),
      // Scalar models (i.e. __File)
      ...compact(apicult.scalars.map((s) => s.model)),
    ];

    // First, all model attributes need hydration to check foreign relationships
    models.forEach((model) => {
      Object.values(model.attributes).forEach((attribute) => {
        attribute.hydrate(apicult, models as Model<any>[]);
      });
    });

    // Once every model attribute is hydrated, check for errors in every model
    models.forEach((model) => {
      model.errors = getModelErrors(model, models);
    });

    // If an error is encountered in a model, models are returned as is
    if (Model.getErrors(models, true)) {
      return models;
    }

    // If no errors are found, models are hydrated before returned
    models.forEach((model) => {
      model.hydrate(apicult);
    });

    return models;
  }

  hydrate(apicult: Apicult) {
    this.nexusModelTypeName = this.name;
    this.nexusSortEnumTypeName = pascalCase(`${this.name}_sort_enum`);
    this.nexusModelTypeDefs = getNexusModelTypes(this, apicult);
    this.nexusSortEnumTypeDef = getNexusSortEnumType(this);
    this.nexusFilterInputTypeDef = getNexusFilterInputType(this);

    Object.values(this.crud).forEach((crud) => {
      crud.hydrate(apicult);
    });

    const allAttributeNames = Object.values(this.attributes).map((a) =>
      a.getPrismaAttributeName()
    );

    if (isEmpty(this.params.allowRecordAttributes)) {
      this.allowRecordAttributes = allAttributeNames;
    } else {
      this.allowRecordAttributes = this.params.allowRecordAttributes.reduce(
        (memo, name) => {
          if (allAttributeNames.includes(name) && !memo.includes(name)) {
            return [...memo, name];
          }

          return memo;
        },
        [this.primaryKey] as string[]
      );
    }
  }

  getNexusFilterInputTypeName(ignoredAttributes: ModelAttribute[] = []) {
    const attributeNames = ignoredAttributes.map((item) => item.name);
    return pascalCase(
      ignoredAttributes.length
        ? `${this.name}_without_${attributeNames.join("_")}_filter_input`
        : `${this.name}_filter_input`
    );
  }

  getNexusFilterAttributeInputTypeName(
    ignoredAttributes: ModelAttribute[] = []
  ) {
    const attributeNames = ignoredAttributes.map((item) => item.name);

    return pascalCase(
      ignoredAttributes.length
        ? `${this.name}_without_${attributeNames.join(
            "_"
          )}_attribute_filter_input`
        : `${this.name}_attribute_filter_input`
    );
  }

  getNexusTypeDefs() {
    return compact([
      this.nexusSortEnumTypeDef,
      this.nexusFilterInputTypeDef,
      ...Object.values(this.attributes).map((attribute) =>
        attribute.getNexusTypeDefs()
      ),
      ...Object.values(this.crud).map((crud) => crud.getNexusTypeDefs()),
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
      (memo, value: any, key) => {
        /**
         * Attribute can be in the type of attribute.name or attribute.foreignAttributeName
         * in case of a model or model[]
         */
        const attribute = Object.values(this.attributes).find(
          (a) =>
            a.name === key ||
            a.foreignAttributeName === key ||
            a.columnName === key
        );

        if (!attribute) {
          return memo;
        }

        if (attribute.type === "model" && attribute.isArray) {
          return {
            ...memo,
            [attribute.foreignAttributeName]: value.map((item) =>
              attribute.foreignModelPrimaryKey.serialize(item)
            ),
          };
        }

        if (attribute.type === "model" && !attribute.isArray) {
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
    models.forEach((model) => {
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

        model.errors.forEach((error) => log.error(`\t ${error}`));

        log.error();
      }
    });

    return hasErrors;
  }

  static getShieldRules(apicult: Apicult) {
    // Merge rules from all sources
    // Models as is are always true. Policy control is applied on queries/mutations

    const rules = apicult.models.map((model) => {
      const modelRules = reduce(
        model.attributes,
        (memo, attribute) => merge(memo, attribute.getShieldRules()),
        {}
      );

      const blueprintRules = reduce(
        model.crud,
        (memo, crud) => merge(memo, crud.getShieldRules()),
        {}
      );

      return merge(modelRules, blueprintRules);
    });

    return rules.reduce((memo, rule) => merge(memo, rule), {});
  }

  async transformArgs(params: ModelTransformArgsParams, context: Context) {
    if (this.params.transformArgs) {
      return (
        (await this.params
          .transformArgs(params, context)
          .catch((error: any) => {
            log.error(error);
            throw error;
          })) || params.args
      );
    }
    return params.args;
  }

  async transformOutput(params, context: Context) {
    if (this.params.transformOutput) {
      return (
        (await this.params
          .transformOutput(params, context)
          .catch((error: any) => {
            log.error(error);
            throw error;
          })) || params.output
      );
    }
    return params.output;
  }

  async allowRecord(params: ModelAllowRecordParams<T>, context: Context) {
    const isAllowRecordNeeded = await this.isAllowRecordNeeded(params, context);

    if (!isAllowRecordNeeded) {
      return true;
    }

    return this.params.allowRecord
      ? this.params.allowRecord(params, context).catch((error: any) => {
          log.error(error);
          return false;
        })
      : true;
  }

  async isAllowRecordNeeded(
    params: ModelIsAllowRecordNeededParams,
    context: Context
  ) {
    //
    // then just return true. If no allowRecord, return false.

    /**
     * - If it has a custom allowRecord callback but no isAllowRecordNeeded callback defined return true
     * - If it has no allowRecord, return false
     * - If it has allowRecord and isAllowedRecordNeeded, execute isAllowRecordNeeded
     */
    if (this.params.allowRecord) {
      return this.params.isAllowRecordNeeded
        ? this.params
            .isAllowRecordNeeded(params, context)
            .catch((error: any) => {
              log.error(error);
              return true;
            })
        : true;
    }

    return false;
  }

  async filterAllowedRecords(
    params: ModelAllowRecordsParams<T>,
    context: Context
  ) {
    const isAllowRecordNeeded = await this.isAllowRecordNeeded(
      {
        action: params.action,
        blueprint: params.blueprint,
      },
      context
    );

    if (!isAllowRecordNeeded) {
      return params.records;
    }

    const allowedRecords = compact(
      await Promise.all(
        params.records.map(async (item) => {
          const isAllowed = await this.allowRecord(
            {
              ...omit(params, "records"),
              record: item,
            },
            context
          );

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
    return this.allowRecordAttributes.reduce(
      (memo, name) => ({
        ...memo,
        [name]: true,
      }),
      {} as Record<string, boolean>
    );
  }

  static getRestEndpoints(apicult: Apicult) {
    return apicult.models.reduce((memo, model) => {
      const restEndpoints = [
        ...(model.crud.create?.getRestEndpoints() || []),
        ...(model.crud.read?.getRestEndpoints() || []),
        ...(model.crud.update?.getRestEndpoints() || []),
        ...(model.crud.delete?.getRestEndpoints() || []),
      ];

      restEndpoints.forEach((endpoint) => {
        endpoint.hydrate(apicult);
      });

      return [...memo, ...restEndpoints];
    }, [] as RestEndpoint<any, any>[]);
  }

  /**
   * Filters private model attributes
   */
  toJSON(record: Record<string, any>, ignorePrivateAttributes = false) {
    return reduce(
      this.attributes,
      (memo, attribute) => {
        if (ignorePrivateAttributes && attribute.private) {
          return memo;
        }

        if (attribute.type === "model") {
          memo[attribute.foreignAttributeName] =
            record[attribute.foreignAttributeName];

          if (Object.keys(record).includes(attribute.name)) {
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

  toPublicJson(record: Record<string, any>) {
    return this.toJSON(record, true);
  }

  /**
   * Gets a collection of all ModelAttributes from every Model in the app
   * that point to this model
   */
  getReverseAttributes(apicult: Apicult) {
    const foundAttributes = [] as ModelAttribute[];

    apicult.models.forEach((model) => {
      Object.values(model.attributes).forEach((attribute) => {
        if (
          attribute.type === "model" &&
          attribute.foreignModel?.name === this.name
        ) {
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
      ...Object.values(this.attributes).map((a) => a.name),
      ...reverseAttributes.map((a) => a.foreignReverseAttributeName),
    ];

    const computedRawInclude = attributeNames.reduce((memo, attributeName) => {
      const matchedPopulates = populate.filter(
        (p) => p === attributeName || p.startsWith(`${attributeName}.`)
      );

      if (isEmpty(matchedPopulates)) {
        return memo;
      }

      const reducedMatchedPopulates = matchedPopulates.reduce(
        (memo2, item2) => {
          const hasMoreExtendedPopulate = Boolean(
            matchedPopulates.find(
              (p) => p != item2 && p.startsWith(`${item2}.`)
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
    }, {});

    return isEmpty(computedRawInclude) ? undefined : computedRawInclude;
  }

  async beforeCreate(params: ModelBeforeCreateParams<T>, context: Context) {
    if (this.params.beforeCreate) {
      return (
        (await this.params.beforeCreate(params, context).catch((error: any) => {
          log.error(error);
          throw error;
        })) || params.record
      );
    }
    return params.record;
  }

  async afterCreate(params: ModelAfterCreateParams<T>, context: Context) {
    if (this.params.afterCreate) {
      return (
        (await this.params.afterCreate(params, context).catch((error: any) => {
          log.error(error);
          throw error;
        })) || params.record
      );
    }
    return params.record;
  }

  async beforeUpdate(params: ModelBeforeUpdateParams<T>, context: Context) {
    if (this.params.beforeUpdate) {
      return (
        (await this.params.beforeUpdate(params, context).catch((error: any) => {
          log.error(error);
          throw error;
        })) || params.changes
      );
    }
    return params.changes;
  }

  async afterUpdate(params: ModelAfterUpdateParams<T>, context: Context) {
    if (this.params.afterUpdate) {
      return (
        (await this.params.afterUpdate(params, context).catch((error: any) => {
          log.error(error);
          throw error;
        })) || params.newRecord
      );
    }

    return params.newRecord;
  }

  async beforeDelete(params: ModelBeforeDeleteParams<T>, context: Context) {
    if (this.params.beforeDelete) {
      return (
        (await this.params.beforeDelete(params, context).catch((error: any) => {
          log.error(error);
          throw error;
        })) || params.record
      );
    }

    return params.record;
  }

  async afterDelete(params: ModelAfterDeleteParams<T>, context: Context) {
    if (this.params.afterDelete) {
      return (
        (await this.params.afterDelete(params, context).catch((error: any) => {
          log.error(error);
          throw error;
        })) || params.record
      );
    }
    return params.record;
  }

  getSqlViewDefinition(rawSql = "") {
    if (!this.isView) {
      return undefined;
    }

    let sql = rawSql
      .split("\n")
      .map((item) => item.trim())
      .filter((item) => Boolean(item))
      .join("\n");

    if (!sql) {
      return undefined;
    }

    if (sql.endsWith(";")) {
      sql = sql.slice(0, -1);
    }

    // TODO Validate SQL and Attributes
    const dependencies = isEmpty(this.viewDependencyNames)
      ? "none"
      : this.viewDependencyNames.join(", ");

    return [
      `-- ${this.name} view definition`,
      `-- Dependencies: ${dependencies}`,
      `create or replace view ${this.tableName} as (`,
      ...sql.split("\n").map((item) => `   ${item}`),
      `);`,
    ].join("\n");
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
