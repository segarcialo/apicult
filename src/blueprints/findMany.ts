import { isString, camelCase } from "lodash";
import { plural } from "pluralize";
import { arg, queryField, list } from "nexus";

import { getFilterInputType, toPrismaWhere } from "../graphQL/filterInputType";
import { getSortEnumType, toPrismaOrderBy } from "../graphQL/sortEnumType";

import type { Model } from "../classes/Model";
import type { Scalar } from "../classes/Scalar";

export default (model: Model, scalars?: Scalar[]) => {
  const findMany = Boolean(model.blueprints?.findMany);

  if (!findMany) {
    return;
  }

  const queryName = isString(findMany)
    ? findMany
    : camelCase(plural(model.name));

  const enumSortType = getSortEnumType(model);
  const filterInputType = getFilterInputType(model);

  const queryType = queryField((t) => {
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
          type: list(enumSortType),
          description: `Result sorting criteria. Defaults to "${model.primaryKey}_asc"`,
        }),
        filters: arg({
          type: filterInputType,
          description: `Result filtering criteria`,
        }),
      },
      resolve(_, args, context) {
        console.log(args);

        console.log(toPrismaWhere(model, args.filters));

        return context.db[model.singularName].findMany({
          skip: args.skip || 0,
          take: args.take || 15,
          orderBy: toPrismaOrderBy(model, args.sort),
          where: toPrismaWhere(model, args.filters),
        });
      },
    });
  });

  return [enumSortType, filterInputType, queryType];
};
