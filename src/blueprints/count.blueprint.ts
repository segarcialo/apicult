import { arg, extendType } from "nexus";

import { ModelBlueprint, ModelBlueprintType } from "@/classes/ModelBlueprint";
import { ModelCrudAction } from "@/classes/ModelCrud";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { Persimon } from "@/main";

const blueprintType = "count" as ModelBlueprintType;
const action = "read" as ModelCrudAction;

export function getNexusTypeDefs(blueprint: ModelBlueprint) {
  const { model } = blueprint;

  const queryDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        type: ModelBlueprint.countOutputTypeName,
        description: `Count ${model.name} records`,
        args: {
          filters: arg({
            type: model.nexusFilterInputTypeName,
            description: `Result filtering criteria`,
          }),
        },
        async resolve(_, args, context) {
          const transformedArgs = await model
            .transformArgs({
              context,
              action,
              blueprint: blueprintType,
              args: {
                ...args,
                filters: model.parsePrismaWhere(args?.filters),
              },
            })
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
            .isAllowRecordNeeded({
              context,
              action,
              blueprint: blueprintType,
            })
            .catch((error: any) => {
              Persimon.log.error(error);
              return true;
            });

          if (isAllowRecordNeeded) {
            const allowRecordSelectFilter = model.getAllowRecordSelectFilter();

            // Case 1. Row-level permissions are applied
            const allFetchedModels = await context.db[model.singularName]
              .findMany({
                select: allowRecordSelectFilter,
              })
              .catch((e: any) => {
                throw e;
              });

            const allowedRecords = await model.filterAllowedRecords({
              context,
              action,
              blueprint: blueprintType,
              records: allFetchedModels,
            });

            const filteredFetchedRecords = await context.db[model.singularName]
              .findMany({
                where: transformedArgs?.filters,
                select: allowRecordSelectFilter,
              })
              .catch((e: any) => {
                throw e;
              });

            const allowedFilteredRecords = await model.filterAllowedRecords({
              context,
              action,
              blueprint: blueprintType,
              records: filteredFetchedRecords,
            });

            output = {
              total: allowedRecords.length,
              filtered: allowedFilteredRecords.length,
            };
          } else {
            // Case 2. No row-level permissions
            output = {
              total: await context.db[model.singularName]
                .count()
                .catch((e: any) => {
                  throw e;
                }),
              filtered: await context.db[model.singularName]
                .count({
                  where: transformedArgs?.filters,
                })
                .catch((e: any) => {
                  throw e;
                }),
            };
          }

          return await model.transformOutput({
            context,
            output,
            action,
            blueprint: blueprintType,
            args: transformedArgs,
          });
        },
      });
    },
  });

  return [queryDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
