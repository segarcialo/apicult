import { map } from "lodash";
import { arg, extendType, list, nonNull } from "nexus";
import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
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
          const data = map(args.data, (item) => model.parsePrismaModel(item));

          context.db[model.singularName]
            .createMany({ data })
            .catch((e: any) => {
              throw e;
            });
          
          
        },
      });
    },
  });

  return [mutationTypeDef];
};
