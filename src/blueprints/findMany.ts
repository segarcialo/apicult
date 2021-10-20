import { isString, camelCase } from "lodash";
import { plural } from "pluralize";

import type { ObjectDefinitionBlock } from "nexus/dist/definitions/objectType";
import type Model from "../classes/Model";

export const registerFindManyQuery = (
  t: ObjectDefinitionBlock<"Query">,
  model: Model
): void => {
  const findMany = Boolean(model.blueprints?.findMany);

  if (!findMany) {
    return;
  }

  const queryName = isString(findMany)
    ? findMany
    : camelCase(plural(model.name));

  t.nonNull.list.field(queryName, {
    description: `Get many ${model.name} records`,
    type: model.name,
  });
};
