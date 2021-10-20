import { isString, camelCase } from "lodash";
import { plural } from "pluralize";
import { arg, queryField } from "nexus";

import type Model from "../classes/Model";

export const getFindManyDef = (model: Model) => {
  const findMany = Boolean(model.blueprints?.findMany);

  if (!findMany) {
    return;
  }

  const queryName = isString(findMany)
    ? findMany
    : camelCase(plural(model.name));

  return queryField((t) => {
    t.nonNull.list.field(queryName, {
      type: model.name,
      description: `Get many ${model.name} records`,
      args: {
        skip: arg({
          type: "Int",
          description: `# of entries to skip`,
        }),
        take: arg({
          type: "Int",
          description: "Max # of entries to retrieve",
        }),
        // TODO sort asc/desc con ENUM
      },
      resolve(_, params, context) {
        return context.db[model.singularName].findMany({
          skip: params.skip || 0,
          take: params.take || 15,
          orderBy: {
            [model.primaryKey]: "asc",
          },
        });
      },
    });
  });
};
