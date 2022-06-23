import { arg, extendType, list } from "nexus";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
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
          return context.db[model.singularName]
            .findMany({
              skip: args.skip || 0,
              take: args.take || 15,
              orderBy: model.parsePrismaOrderBy(args.sort),
              where: model.parsePrismaWhere(args.filters),
            })
            .catch((e: any) => {
              throw e;
            });
        },
      });
    },
  });

  return [queryDef];
};
