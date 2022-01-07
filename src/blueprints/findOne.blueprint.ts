import { arg, nonNull, extendType } from "nexus";
import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { model } = blueprint;

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const queryTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nullable.field(blueprint.name, {
        description: `Fetch a single ${model.name} record`,
        type: model.name,
        args: {
          [primaryKeyAttribute.name]: arg({
            type: nonNull(primaryKeyAttribute.scalar.nexusInputTypeName),
            description: `${model.name} identifier (${primaryKeyAttribute.name})`,
          }),
        },
        async resolve(_, args, context) {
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
    },
  });

  return [queryTypeDef];
};
