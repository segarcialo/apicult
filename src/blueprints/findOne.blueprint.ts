import { arg, nonNull, queryField, objectType } from "nexus";

import { PersimonError, serverError } from "../classes/Error";
import { PersimonPolicy } from "../classes/Policy";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { name, model, policies, outputTypeName } = blueprint;
  const successTypeName = model.name;

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const queryTypeDef = queryField((t) => {
    t.nonNull.field(name, {
      description: `Fetch a single ${model.name} record`,
      type: outputTypeName,
      args: {
        [primaryKeyAttribute.name]: arg({
          type: nonNull(primaryKeyAttribute.scalar.nexusType),
          description: `${model.name} identifier (${primaryKeyAttribute.name})`,
        }),
      },
      async resolve(_, args, context) {
        let error = await PersimonPolicy.validate(context, policies);

        if (error) {
          return { error };
        }

        const fetchedRecord = await context.db[model.singularName]
          .findUnique({
            where: {
              [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
            },
          })
          .catch((e: any) => {
            console.error(e);
            error = serverError;
          });

        return error ? { error } : { success: fetchedRecord };
      },
    });
  });

  const outputTypeDef = objectType({
    name: outputTypeName,
    description: `Result for fetching a single ${model.name} record`,
    definition(t) {
      t.nullable.field({
        name: "success",
        description: `Successful result for fetching a single ${model.name} record. The fetched record is returned.`,
        type: successTypeName,
      });
      t.nullable.field({
        name: "error",
        description: `Error result for fetching a single ${model.name} record`,
        type: PersimonError.nexusType,
      });
    },
  });

  return [queryTypeDef, outputTypeDef];
};
