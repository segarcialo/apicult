import { isString, camelCase } from "lodash";
import { singular } from "pluralize";
import { arg, nonNull, queryField } from "nexus";

import type { PersimonModel } from "../classes/Model";

export default (model: PersimonModel) => {
  const findOne = Boolean(model.blueprints?.findOne);

  if (!findOne) {
    return;
  }

  const queryName = isString(findOne)
    ? findOne
    : camelCase(singular(model.name));

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const queryType = queryField((t) => {
    t.nullable.field(queryName, {
      description: `Get a single ${model.name} record`,
      type: model.name,
      args: {
        [primaryKeyAttribute.name]: arg({
          type: nonNull(primaryKeyAttribute.scalar.nexusType),
          description: `${model.name} identifier (${primaryKeyAttribute.name})`,
        }),
      },
      resolve(_, args, { db }) {
        return db[model.singularName].findUnique({
          where: {
            [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
          },
        });
      },
    });
  });

  return [queryType];
};
