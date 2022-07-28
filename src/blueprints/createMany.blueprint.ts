import { has, map } from "lodash";
import { arg, extendType, list, nonNull } from "nexus";

import { ModelArgs } from "../classes/Model";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";

const action = "createMany" as ModelBlueprintType;

export default (blueprint: ModelBlueprint) => {
  const { model, inputTypeName } = blueprint;

  const mutationTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        description: `Create many ${model.name} records`,
        type: model.name,
        args: {
          data: arg({
            type: nonNull(list(nonNull(inputTypeName))),
            description: `New ${model.name} records to create`,
          }),
        },

        async resolve(_, args, context) {
          const transformedArgs: ModelArgs = await model.transformArgs({
            context,
            action,
            args,
          });
          const data = map(transformedArgs.data, (item) =>
            model.parsePrismaModel(item)
          );

          let output = [];

          // Use `create` because `createMany` does not return created rows
          for (let i = 0; i < data.length; i++) {
            const createdRecord = await context.db[model.singularName]
              .create({
                data: data[i],
              })
              .catch((e: any) => {
                throw e;
              });

            output.push(createdRecord);
          }

          return await model.transformOutput({
            context,
            action,
            args: transformedArgs,
            output,
          });
        },
      });
    },
  });

  return [mutationTypeDef];
};
