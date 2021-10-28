import { isString, camelCase } from "lodash";
import { singular } from "pluralize";
import { arg, nonNull, queryField } from "nexus";

import type { Model } from "../classes/Model";
import type { Scalar } from "../classes/Scalar";

import { toGraphQLType } from "../graphQL/transformTypes";

export default (model: Model, models: Model[], scalars: Scalar[]) => {
  const findOne = Boolean(model.blueprints?.findOne);

  if (!findOne) {
    return;
  }

  const queryName = isString(findOne)
    ? findOne
    : camelCase(singular(model.name));

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  return queryField((t) => {
    t.nullable.field(queryName, {
      description: `Get a single ${model.name} record`,
      type: model.name,
      args: {
        [primaryKeyAttribute.name]: arg({
          type: nonNull(toGraphQLType(primaryKeyAttribute.type, scalars)),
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
};
