import { arg, extendType, list } from "nexus";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";

const action = "findFirst" as ModelBlueprintType;

export default (blueprint: ModelBlueprint) => {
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
            args: {
              ...args,
              filters: model.parsePrismaWhere(args?.filters),
            },
          });

          const output = await context.db[model.singularName]
            .findFirst({
              skip: transformedArgs.skip || 0,
              orderBy: model.parsePrismaOrderBy(transformedArgs.sort),
              where: transformedArgs.filters,
            })
            .catch((e: any) => {
              throw e;
            });

          return model.transformOutput({
            context,
            output,
            action,
            args: transformedArgs,
          });
        },
      });
    },
  });

  return [queryDef];
};
