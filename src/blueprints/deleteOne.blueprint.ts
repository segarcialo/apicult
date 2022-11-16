import { arg, extendType, nonNull } from "nexus";

import { ModelCrudAction } from "@/classes/ModelCrud";
import {
  badRequestGraphQLResponse,
  forbiddenGraphQLResponse,
} from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { Apicult } from "@/main";

import type {
  ModelBlueprint,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
export interface DeleteOneBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "delete";
  readonly blueprint: "deleteOne";
  readonly output: T;
}

const action = "delete" as ModelCrudAction;
const blueprintType = "deleteOne" as ModelBlueprintType;

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model } = blueprint;
  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const mutationTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        description: `Delete a single ${model.name} record`,
        type: model.name,
        args: {
          [primaryKeyAttribute.name]: arg({
            type: nonNull(primaryKeyAttribute.scalar.nexusInputTypeName),
          }),
        },
        async resolve(_, args, context) {
          return await context.db.$transaction(
            async (trx) => {
              const transactionContext = {
                ...context,
                db: trx,
              };

              // Transform args to common filter format for `transformArgs`
              const filters = {
                [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
              };

              const transformedArgs = await model.transformArgs(
                {
                  action,
                  blueprint: blueprintType,
                  args: { filters },
                },
                transactionContext
              );

              const fetchedRecord = await trx[model.prismaName]
                .findFirst({
                  where: transformedArgs.filters,
                  select: model.getAllowRecordSelectFilter(),
                })
                .catch((e: any) => {
                  throw e;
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
                transactionContext
              );

              if (!isAllowed) {
                throw forbiddenGraphQLResponse();
              }

              const sanitizedRecord = await model.beforeDelete(
                {
                  record: model.toJSON(fetchedRecord),
                },
                transactionContext
              );

              const deletedRecord = await trx[model.prismaName]
                .delete({
                  where: {
                    [primaryKeyAttribute.name]:
                      sanitizedRecord[primaryKeyAttribute.name],
                  },
                })
                .catch((e: any) => {
                  throw e;
                });

              const sanitizedOutputRecord = await model.afterDelete(
                {
                  record: model.toJSON(deletedRecord),
                },
                transactionContext
              );

              const safeRecord = model.toPublicJson(sanitizedOutputRecord);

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

  return [mutationTypeDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
