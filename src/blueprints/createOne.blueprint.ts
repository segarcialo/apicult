import { each } from "lodash";
import {
  arg,
  booleanArg,
  extendType,
  inputObjectType,
  list,
  nonNull,
  nullable,
} from "nexus";

import { ModelCrudAction } from "@/classes/ModelCrud";
import { forbiddenGraphQLResponse } from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { checkModelArgConsistency } from "@/lib/nexus/checkModelArgConsistency";
import { Apicult } from "@/main";

import type {
  ModelBlueprint,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
export interface CreateOneBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "read";
  readonly blueprint: "count";
  readonly output: T;
}

const action = "create" as ModelCrudAction;
const blueprintType = "createOne" as ModelBlueprintType;

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model, inputTypeName } = blueprint;

  const inputTypeDef = inputObjectType({
    name: inputTypeName,
    description: `New ${model.name} record to create`,
    definition(t) {
      each(model.attributes, (attribute) => {
        if (attribute.noCreateInput) {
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
        const tAttribute =
          attribute.required ||
          (attribute.options && !attribute.hasDefaultValue)
            ? t.nonNull
            : t.nullable;

        tAttribute.field(attribute.name, {
          type: attribute.isArray ? list(type) : type,
          description: attribute.description,
        });
      });
    },
  });

  const mutationTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        description: `Create a single ${model.name} record`,
        type: model.name,
        args: {
          data: arg({
            type: nonNull(inputTypeName),
            description: `New ${model.name} record to create`,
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

              const transformedArgs = await model.transformArgs(
                {
                  action,
                  blueprint: blueprintType,
                  args,
                },
                transactionContext
              );

              const data = model.parsePrismaModel(transformedArgs.data);

              let isAllowed = await model.allowRecord(
                {
                  action,
                  blueprint: blueprintType,
                  record: data,
                },
                transactionContext
              );

              if (!isAllowed) {
                throw forbiddenGraphQLResponse();
              }

              const sanitizedData = await model.beforeCreate(
                {
                  record: data,
                },
                transactionContext
              );

              const createdRecord = await db[model.prismaName]
                .create({
                  data: sanitizedData,
                })
                .catch((e: any) => {
                  throw e;
                });

              // Check again if the created record is allowed
              // Otherwise, delete it like if nothing happened
              isAllowed = await model.allowRecord(
                {
                  action,
                  blueprint: blueprintType,
                  record: createdRecord,
                },
                transactionContext
              );

              if (!isAllowed) {
                await db[model.prismaName]
                  .delete({
                    where: {
                      [model.primaryKey]: createdRecord[model.primaryKey],
                    },
                  })
                  .catch((e: any) => {
                    throw e;
                  });

                throw forbiddenGraphQLResponse();
              }

              const sanitizedOutputRecord = await model.afterCreate(
                {
                  record: model.toJSON(createdRecord),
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

  return [inputTypeDef, mutationTypeDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
