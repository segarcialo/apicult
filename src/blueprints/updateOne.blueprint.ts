import {
  arg,
  booleanArg,
  extendType,
  inputObjectType,
  list,
  nonNull,
  nullable,
} from "nexus";

import { Apicult, log } from "@/classes/Apicult";
import { ModelCrudAction } from "@/classes/ModelCrud";
import {
  badRequestGraphQLResponse,
  forbiddenGraphQLResponse,
} from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { checkModelArgConsistency } from "@/lib/nexus/checkModelArgConsistency";
import { isEmpty, isEqual, reduce } from "@/lib/utils/lodash";

import type {
  ModelBlueprint,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
export interface UpdateOneBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "update";
  readonly blueprint: "updateOne";
  readonly output: T;
}

const action = "update" as ModelCrudAction;
const blueprintType = "updateOne" as ModelBlueprintType;

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model, inputTypeName } = blueprint;

  const inputTypeDef = inputObjectType({
    name: inputTypeName,
    description: `${model.name} record to update`,
    definition(t) {
      Object.values(model.attributes).forEach((attribute) => {
        if (attribute.noUpdateInput || attribute.name === model.primaryKey) {
          return;
        }

        let type;

        if (attribute.type === "model") {
          type = attribute.foreignModelPrimaryKey.scalar.nexusInputTypeName;
        } else if (attribute.options) {
          type = attribute.nexusEnumTypeName;
        } else {
          type = attribute.scalar.nexusInputTypeName;
        }

        t.nullable.field(attribute.name, {
          type: attribute.isArray ? list(type) : type,
          description: attribute.description,
        });
      });
    },
  });

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const mutationTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        description: `Update a single ${model.name} record`,
        type: model.name,
        args: {
          [primaryKeyAttribute.name]: arg({
            type: nonNull(primaryKeyAttribute.scalar.nexusInputTypeName),
          }),
          data: arg({
            type: nonNull(inputTypeName),
            description: `${model.name} record to update`,
          }),
          ...(model.allowUnsafeNonTransactionalMutations
            ? {
                unsafeNonTransactionalMutation: nullable(
                  booleanArg({
                    description:
                      "If set to `true`, auto-generated blueprint mutations will have an arg called `unsafeNonTransactionalMutation: Boolean` that will enable execution without a DB transaction. This will auto-commit all changes written to database and will not rollback if the process throws an error.\nUse at your own risk!",
                  })
                ),
              }
            : {}),
        },
        async resolve(_, args, context) {
          return await context.db.$transaction(
            async (trx) => {
              const db = args.unsafeNonTransactionalMutation ? context.db : trx;

              const transactionContext = {
                ...context,
                db,
              };

              await checkModelArgConsistency({
                args: args.data,
                context: transactionContext,
                model,
              });

              const filters = {
                [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
              };

              const transformedArgs = await model.transformArgs(
                {
                  action,
                  blueprint: blueprintType,
                  args: {
                    filters,
                    data: args.data,
                  },
                },
                transactionContext as any
              );

              const data = model.parsePrismaModel(transformedArgs?.data);

              const fetchedRecord = await db[model.prismaName].findFirst({
                where: transformedArgs.filters,
                select: model.getAllowRecordSelectFilter(),
              });

              if (!fetchedRecord) {
                throw badRequestGraphQLResponse();
              }

              const isAllowed = await model.allowRecord(
                {
                  action,
                  blueprint: blueprintType,
                  record: fetchedRecord,
                },
                transactionContext as any
              );

              if (!isAllowed) {
                throw forbiddenGraphQLResponse();
              }

              /**
               * Check which changes are different from the actual record value.
               * If there are no real changes, do not perform mutation and return the
               * old record as is.
               */
              const sanitizedChanges = reduce(
                data,
                (memo, val, key) => {
                  if (!isEqual(val, fetchedRecord[key])) {
                    memo[key] = val;
                  }

                  return memo;
                },
                {} as typeof data
              );

              if (isEmpty(sanitizedChanges)) {
                log.trace(
                  `Requested updateOne mutation for model ${model.name} has no real changes and no action on database will be performed.`
                );
                const safeRecord = model.toPublicJson(fetchedRecord);

                return model.transformOutput(
                  {
                    output: safeRecord as any,
                    action,
                    blueprint: blueprintType,
                    args: transformedArgs,
                  },
                  transactionContext
                );
              }

              const oldRecord = model.toJSON(fetchedRecord);
              const virtualNewRecord = model.toJSON({
                ...oldRecord,
                ...sanitizedChanges,
              });

              const sanitizedData = await model.beforeUpdate(
                {
                  changes: sanitizedChanges,
                  oldRecord: oldRecord,
                  newRecord: virtualNewRecord,
                },
                transactionContext
              );

              const updatedRecord = await db[model.prismaName]
                .update({
                  where: {
                    [primaryKeyAttribute.name]:
                      fetchedRecord[primaryKeyAttribute.name],
                  },
                  data: sanitizedData,
                })
                .catch((e: any) => {
                  throw e;
                });

              const sanitizedRecord = await model.afterUpdate(
                {
                  newRecord: model.toJSON(updatedRecord),
                  oldRecord: model.toJSON(fetchedRecord),
                  changes: sanitizedChanges,
                },
                transactionContext
              );

              const safeRecord = model.toPublicJson(sanitizedRecord);

              return model.transformOutput(
                {
                  output: safeRecord as any,
                  action,
                  blueprint: blueprintType,
                  args: transformedArgs,
                },
                transactionContext
              );
            },
            {
              maxWait: apicult.prismaTransactionMaxWait,
              timeout: apicult.prismaTransactionTimeout,
            }
          );
        },
      });
    },
  });

  return [inputTypeDef, mutationTypeDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
