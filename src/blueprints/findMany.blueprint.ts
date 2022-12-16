import { map } from "lodash";
import { arg, extendType, list } from "nexus";

import { ModelCrudAction } from "@/classes/ModelCrud";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { Apicult } from "@/main";

import type {
  ModelBlueprint,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
export interface FindManyBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "read";
  readonly blueprint: "findMany";
  readonly output: T[];
}

const blueprintType = "findMany" as ModelBlueprintType;
const action = "read" as ModelCrudAction;

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model } = blueprint;

  const queryDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.list.nullable.field(blueprint.name, {
        type: model.name,
        description: `Fetch many ${model.name} records`,
        args: {
          skip: arg({
            type: "Int",
            description: `# of results to skip`,
          }),
          take: arg({
            type: "Int",
            description: "Max # of results to fetch",
          }),
          sort: arg({
            type: list(model.nexusSortEnumTypeName),
            description: `Result sorting criteria. Defaults to "${model.primaryKey}_asc"`,
          }),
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

              const transformedArgs = await model.transformArgs(
                {
                  action,
                  blueprint: blueprintType,
                  args: {
                    ...args,
                    filters: model.parsePrismaWhere(args?.filters),
                  },
                },
                transactionContext
              );

              const fetchedRecords = await trx[model.prismaName]
                .findMany({
                  skip: transformedArgs.skip || 0,
                  take: transformedArgs.take || 100,
                  orderBy: model.parsePrismaOrderBy(transformedArgs.sort),
                  where: transformedArgs.filters,
                })
                .catch((e: any) => {
                  throw e;
                });

              const allowedRecords = await model.filterAllowedRecords(
                {
                  action,
                  blueprint: blueprintType,
                  records: fetchedRecords,
                },
                transactionContext
              );

              const safeRecords = map(allowedRecords, (item) =>
                model.toPublicJson(item)
              );

              return model.transformOutput(
                {
                  output: safeRecords as any,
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
