import { arg, extendType, nonNull } from "nexus";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";

const action = "deleteOne" as ModelBlueprintType;

export default (blueprint: ModelBlueprint) => {
  const { model } = blueprint;
  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const mutationTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        description: `Delete a single ${model.name} record`,
        type: model.name,
        args: {
          [primaryKeyAttribute.name]: arg({
            type: nonNull(primaryKeyAttribute.scalar.nexusInputTypeName),
          }),
        },
        async resolve(_, args, context) {
          const transformedArgs = await model.transformArgs({
            context,
            action,
            args,
          });
          const pk = transformedArgs[primaryKeyAttribute.name];

          const output = await context.db[model.singularName]
            .delete({
              where: {
                [primaryKeyAttribute.name]: pk,
              },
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

  return [mutationTypeDef];
};
