import { arg, extendType, list } from "nexus";

import { ModelCrudAction } from "../classes/ModelCrud";
import { RestEndpoint } from "../classes/RestEndpoint";
import { forbiddenGraphQLResponse } from "../main";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";
const blueprintType = "findFirst" as ModelBlueprintType;
const action = "read" as ModelCrudAction;

export function getNexusTypeDefs(blueprint: ModelBlueprint) {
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

          const fetchedRecord = await context.db[model.singularName]
            .findFirst({
              skip: transformedArgs.skip || 0,
              orderBy: model.parsePrismaOrderBy(transformedArgs.sort),
              where: transformedArgs.filters,
            })
            .catch((e: any) => {
              throw e;
            });

          const isAllowed = await model.allowRecord({
            context,
            action,
            blueprint: blueprintType,
            record: fetchedRecord,
          });

          if (!isAllowed) {
            throw forbiddenGraphQLResponse();
          }

          return model.transformOutput({
            context,
            output: fetchedRecord,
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
