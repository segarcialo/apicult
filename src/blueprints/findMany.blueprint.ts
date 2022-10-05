import { arg, extendType, list } from "nexus";

import { ModelCrudAction } from "../classes/ModelCrud";
import { RestEndpoint } from "../classes/RestEndpoint";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";

const blueprintType = "findMany" as ModelBlueprintType;
const action = "read" as ModelCrudAction;

export function getNexusTypeDefs(blueprint: ModelBlueprint) {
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
            type: model.nexusFilterInputTypeName,
            description: `Result filtering criteria`,
          }),
        },

        async resolve(_, args, context) {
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
              skip: transformedArgs.skip || 0,
              take: transformedArgs.take || 15,
              orderBy: model.parsePrismaOrderBy(transformedArgs.sort),
              where: transformedArgs.filters,
            })
            .catch((e: any) => {
              throw e;
            });

          const allowedRecords = await model.filterAllowedRecords({
            context,
            action,
            blueprint: blueprintType,
            records: fetchedRecords,
          });

          return model.transformOutput({
            context,
            output: allowedRecords,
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
