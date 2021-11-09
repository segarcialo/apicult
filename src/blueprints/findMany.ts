import { isString, camelCase } from "lodash";
import { plural } from "pluralize";
import { arg, queryField, list } from "nexus";

import type { PersimonModel } from "../classes/Model";

export default (model: PersimonModel) => {
  const findMany = Boolean(model.blueprints?.findMany);

  if (!findMany) {
    return;
  }

  const queryName = isString(findMany)
    ? findMany
    : camelCase(plural(model.name));

  const queryDef = queryField((t) => {
    t.nonNull.list.field(queryName, {
      type: model.name,
      description: `Get many ${model.name} records`,
      args: {
        skip: arg({
          type: "Int",
          description: `# of results to skip`,
        }),
        take: arg({
          type: "Int",
          description: "Max # of results to retrieve",
        }),
        sort: arg({
          type: list(model.nexusSortEnumTypeDef),
          description: `Result sorting criteria. Defaults to "${model.primaryKey}_asc"`,
        }),
        filters: arg({
          type: model.nexusFilterInputTypeDef,
          description: `Result filtering criteria`,
        }),
      },

      resolve(_, args, context) {
        return context.db[model.singularName].findMany({
          skip: args.skip || 0,
          take: args.take || 15,
          orderBy: model.parsePrismaOrderBy(args.sort),
          where: model.parsePrismaWhere(args.filters),
        });
      },
    });
  });

  return [queryDef];
};
