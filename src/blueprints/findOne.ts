import { isString, camelCase } from "lodash";
import { singular } from "pluralize";

import type { ObjectDefinitionBlock } from "nexus/dist/definitions/objectType";
import type Model from "../classes/Model";

export const registerFindOneQuery = (
  t: ObjectDefinitionBlock<"Query">,
  model: Model
) => {
  const findOne = Boolean(model.blueprints?.findOne);

  if (!findOne) {
    return;
  }

  const queryName = isString(findOne)
    ? findOne
    : camelCase(singular(model.name));

  // Calcular filtros

  t.nonNull.list.field(queryName, {
    description: `Get a single ${model.name} record`,
    type: model.name,
  });
};

export const findOneGraphQLResolver = (model: Model) => {};
