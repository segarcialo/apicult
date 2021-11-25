import { arg, nonNull, queryField, objectType } from "nexus";

import { PersimonError } from "../classes/Error";
import { PersimonPolicy } from "../classes/Policy";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { name, model, policies } = blueprint;

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const queryTypeDef = queryField((t) => {
    t.nonNull.field(name, {
      description: `Fetch a single ${model.name} record`,
      type: model.name,
      args: {
        [primaryKeyAttribute.name]: arg({
          type: nonNull(primaryKeyAttribute.scalar.nexusTypeName),
          description: `${model.name} identifier (${primaryKeyAttribute.name})`,
        }),
      },
      async resolve(_, args, context) {
        const policyError = await PersimonPolicy.validate(context, policies);

        if (policyError) {
          throw policyError;
        }

        return context.db[model.singularName]
          .findUnique({
            where: {
              [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
            },
          })
          .catch((e: any) => {
            throw e;
          });
      },
    });
  });

  return [queryTypeDef];
};
