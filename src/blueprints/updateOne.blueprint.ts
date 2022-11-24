import { each } from "lodash";
import { arg, extendType, inputObjectType, list, nonNull } from "nexus";

import { ModelCrudAction } from "@/classes/ModelCrud";
import {
  badRequestGraphQLResponse,
  forbiddenGraphQLResponse,
} from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { checkModelArgConsistency } from "@/lib/nexus/checkModelArgConsistency";
import { Apicult } from "@/main";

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
      each(model.attributes, (attribute) => {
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
        },
        async resolve(_, args, context) {
          return await context.db.$transaction(
            async (trx) => {
              const transactionContext = {
                ...context,
                db: trx,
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

              const fetchedRecord = await trx[model.prismaName].findFirst({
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

              const sanitizedData = await model.beforeUpdate(
                {
                  changes: data,
                  record: model.toJSON(fetchedRecord),
                },
                transactionContext
              );

              const updatedRecord = await trx[model.prismaName]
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
