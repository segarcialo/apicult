import { isString, camelCase } from "lodash";
import { plural } from "pluralize";
import { arg, queryField } from "nexus";

import type { Model } from "../classes/Model";
import type { Scalar } from "../classes/Scalar";

export default (model: Model, models?: Model[], scalars?: Scalar[]) => {
  const findMany = Boolean(model.blueprints?.findMany);

  if (!findMany) {
    return;
  }

  const queryName = isString(findMany)
    ? findMany
    : camelCase(plural(model.name));

  return [
    queryField((t) => {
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
            type: "SortDirectionEnum",
            description: "Direction for sorting results",
          }),
        },
        resolve(_, params, context) {
          return context.db[model.singularName].findMany({
            skip: params.skip || 0,
            take: params.take || 15,
            orderBy: {
              [model.primaryKey]: (params.sort || "ASC").toLowerCase(),
            },
          });
        },
      });
    }),
  ];
};
