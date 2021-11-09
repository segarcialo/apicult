import { queryField, arg } from "nexus";
import { isString, camelCase } from "lodash";
import { plural } from "pluralize";

import type { PersimonModel } from "../classes/Model";

export default (model: PersimonModel) => {
  const count = Boolean(model.blueprints?.count);

  if (!count) {
    return;
  }

  const queryName = isString(count)
    ? count
    : camelCase(`count_${plural(model.name)}`);

  const queryDef = queryField((t) => {
    t.nonNull.int(queryName, {
      description: `Count ${model.name} records`,
      args: {
        filters: arg({
          type: model.nexusFilterInputTypeDef,
          description: `Result filtering criteria`,
        }),
      },
      resolve(_, args, context) {
        return context.db[model.singularName].count({
          where: model.parsePrismaWhere(args.filters),
        });
      },
    });
  });

  return [queryDef];
};
