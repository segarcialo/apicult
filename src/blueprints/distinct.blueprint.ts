import { camelCase, map, reduce } from "lodash";
import { arg, extendType, nullable } from "nexus";

import {
  ModelBlueprint,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
import { ModelCrudAction } from "@/classes/ModelCrud";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { Apicult } from "@/main";

export interface DistinctBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "read";
  readonly blueprint: "distinct";
  readonly output: any[];
}

const action = "read" as ModelCrudAction;
const blueprintType = "distinct" as ModelBlueprintType;

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model } = blueprint;

  const typeDefs = reduce(
    model.attributes,
    (memo, attribute) => {
      // Only process scalar attributes
      if (attribute.noDistinct) {
        return memo;
      }

      const blueprintName = camelCase(
        `${model.name}_distinct_${attribute.name}`
      );

      const blueprintDef = extendType({
        type: blueprint.operation,
        definition(t) {
          t.nonNull.list.field(blueprintName, {
            type: attribute.scalar.nexusOutputTypeName,
            // type: onlyAttributeResultName,
            description: `Distinct ${attribute.name} values from ${model.name}`,
            args: {
              filters: nullable(
                arg({
                  type: model.getNexusFilterInputTypeName(),
                  description: `Result filtering criteria`,
                })
              ),
              sort: arg({
                type: ModelBlueprint.sortDirectionEnumTypeName,
                description: "Sort direction",
              }),
            },
            async resolve(parent, args, context) {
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
                      where: transformedArgs.filters,
                      orderBy: {
                        [attribute.name]: transformedArgs.sort || "asc",
                      },
                      distinct: [attribute.name],
                      select: {
                        [attribute.name]: true,
                      },
                    })
                    .catch((e: any) => {
                      throw e;
                    });

                  // Convert fetched records into an array of values
                  const output = map(
                    fetchedRecords,
                    (item) => item[attribute.name]
                  );

                  return model.transformOutput(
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

      return [...memo, blueprintDef];
    },
    []
  );

  return typeDefs;
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
