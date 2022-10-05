import { camelCase, map, reduce } from "lodash";
import { arg, extendType, nullable } from "nexus";

import { ModelBlueprint, ModelBlueprintType } from "../classes/ModelBlueprint";
import { ModelCrudAction } from "../classes/ModelCrud";
import { RestEndpoint } from "../classes/RestEndpoint";

const blueprintType = "distinct" as ModelBlueprintType;
const action = "read" as ModelCrudAction;

export function getNexusTypeDefs(blueprint: ModelBlueprint) {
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
                  type: model.nexusFilterInputTypeName,
                  description: `Result filtering criteria`,
                })
              ),
              sort: arg({
                type: ModelBlueprint.sortDirectionEnumTypeName,
                description: "Sort direction",
              }),
            },
            async resolve(parent, args, context) {
              const transformedArgs = await model.transformArgs({
                context,
                action,
                blueprint: blueprintType,
                args: {
                  ...args,
                  filters: model.parsePrismaWhere(args?.filters),
                },
              });

              const fetchedRecords = await context.db[model.singularName]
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

              return model.transformOutput({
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

      return [...memo, blueprintDef];
    },
    []
  );

  return typeDefs;
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
