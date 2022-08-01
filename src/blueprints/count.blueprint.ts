import { arg, extendType } from "nexus";

import { ModelBlueprint, ModelBlueprintType } from "../classes/ModelBlueprint";
import parsePrismaWhere from "../lib/prisma/parsePrismaWhere";

const action = "count" as ModelBlueprintType;

export default (blueprint: ModelBlueprint) => {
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
          const transformedArgs = await model.transformArgs({
            context,
            action,
            args: {
              ...args,
              filters: model.parsePrismaWhere(args?.filters),
            },
          });

          const output = {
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

          return await model.transformOutput({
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
