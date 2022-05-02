import { arg, extendType } from "nexus";

import { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { model } = blueprint;

  const queryDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        type: PersimonModelBlueprint.countOutputTypeName,
        description: `Count ${model.name} records`,
        args: {
          filters: arg({
            type: model.nexusFilterInputTypeName,
            description: `Result filtering criteria`,
          }),
        },
        async resolve(_, args, context) {
          return {
            total: await context.db[model.singularName]
              .count()
              .catch((e: any) => {
                throw e;
              }),
            filtered: await context.db[model.singularName]
              .count({
                where: model.parsePrismaWhere(args.filters),
              })
              .catch((e: any) => {
                throw e;
              }),
          };
        },
      });
    },
  });

  return [queryDef];
};
