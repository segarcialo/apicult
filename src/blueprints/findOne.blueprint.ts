import { arg, extendType, nonNull } from "nexus";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";

const action = "findOne" as ModelBlueprintType;

export default (blueprint: ModelBlueprint) => {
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
          // Transform args to common filter format for `transformArgs`
          const filters = {
            [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
          };

          const transformedArgs = await model.transformArgs({
            context,
            action,
            args: { filters },
          });

          const output = await context.db[model.singularName]
            .findFirst({
              where: model.parsePrismaWhere(transformedArgs.filters),
            })
            .catch((e: any) => {
              throw e;
            });

          return model.transformOutput({
            context,
            output,
            action,
            args: transformedArgs,
          });
        },
      });
    },
  });

  return [queryTypeDef];
};
