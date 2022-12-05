import { arg, extendType, list } from "nexus";

import { ModelCrudAction } from "@/classes/ModelCrud";
import { forbiddenGraphQLResponse } from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { Apicult } from "@/main";

import type {
  ModelBlueprint,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
export interface FindFirstBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "read";
  readonly blueprint: "findFirst";
  readonly output: T;
}

const action = "read" as ModelCrudAction;
const blueprintType = "findFirst" as ModelBlueprintType;

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model } = blueprint;

  const queryDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nullable.field(blueprint.name, {
        type: model.name,
        description: `Fetch the first ${model.name} record that matches criteria`,
        args: {
          skip: arg({
            type: "Int",
            description: `# of results to skip`,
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

              const fetchedRecord = await trx[model.prismaName]
                .findFirst({
                  skip: transformedArgs.skip || 0,
                  orderBy: model.parsePrismaOrderBy(transformedArgs.sort),
                  where: transformedArgs.filters,
                })
                .catch((e: any) => {
                  throw e;
                });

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
