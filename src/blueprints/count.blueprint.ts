import { arg, extendType } from "nexus";

import { Apicult, log } from "@/classes/Apicult";
import {
  ModelBlueprint,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
import { ModelCrudAction } from "@/classes/ModelCrud";
import { RestEndpoint } from "@/classes/RestEndpoint";

export interface CountBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "read";
  readonly blueprint: "count";
  readonly output: {
    total: number;
    filtered: number;
  };
}

const action = "read" as ModelCrudAction;
const blueprintType = "count" as ModelBlueprintType;

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model } = blueprint;

  const queryDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        type: ModelBlueprint.countOutputTypeName,
        description: `Count ${model.name} records`,
        args: {
          filters: arg({
            type: model.getNexusFilterInputTypeName(),
            description: `Result filtering criteria`,
          }),
        },
        async resolve(_, args, context) {
          return await context.db.$transaction(
            async (trx) => {
              const transactionContext = {
                ...context,
                db: trx,
              };

              const transformedArgs = await model
                .transformArgs(
                  {
                    action,
                    blueprint: blueprintType,
                    args: {
                      ...args,
                      filters: model.parsePrismaWhere(args?.filters),
                    },
                  },
                  transactionContext
                )
                .catch();

              /**
               * There are two different scenarios:
               * 1. No `allowRecord` is defined, so no row-level permissions are applied
               *    In this case, no records are filtered and Prisma `.count()` is used
               *    This is more performant
               * 2. Row-level permissions are applied
               *    In this case, it is mandatory to use a `.findMany()` and apply `allowRecord`
               *    This is waaay less performant
               */

              let output = {
                total: 0,
                filtered: 0,
              };

              const isAllowRecordNeeded = await model
                .isAllowRecordNeeded(
                  {
                    action,
                    blueprint: blueprintType,
                  },
                  transactionContext
                )
                .catch((error: any) => {
                  log.error(error);
                  return true;
                });

              if (isAllowRecordNeeded) {
                const allowRecordSelectFilter =
                  model.getAllowRecordSelectFilter();

                // Case 1. Row-level permissions are applied
                const allFetchedModels = await trx[model.prismaName]
                  .findMany({
                    select: allowRecordSelectFilter,
                  })
                  .catch((e: any) => {
                    throw e;
                  });

                const allowedRecords = await model.filterAllowedRecords(
                  {
                    action,
                    blueprint: blueprintType,
                    records: allFetchedModels,
                  },
                  transactionContext
                );

                const filteredFetchedRecords = await trx[model.prismaName]
                  .findMany({
                    where: transformedArgs?.filters,
                    select: allowRecordSelectFilter,
                  })
                  .catch((e: any) => {
                    throw e;
                  });

                const allowedFilteredRecords = await model.filterAllowedRecords(
                  {
                    action,
                    blueprint: blueprintType,
                    records: filteredFetchedRecords,
                  },
                  transactionContext
                );

                output = {
                  total: allowedRecords.length,
                  filtered: allowedFilteredRecords.length,
                };
              } else {
                // Case 2. No row-level permissions
                output = {
                  total: await trx[model.prismaName].count().catch((e: any) => {
                    throw e;
                  }),
                  filtered: await trx[model.prismaName]
                    .count({
                      where: transformedArgs?.filters,
                    })
                    .catch((e: any) => {
                      throw e;
                    }),
                };
              }

              return await model.transformOutput(
                {
                  output: output as any,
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

  return [queryDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
