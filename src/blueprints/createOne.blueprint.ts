import { each } from "lodash";
import { arg, extendType, inputObjectType, list, nonNull } from "nexus";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";

const action = "createOne" as ModelBlueprintType;

export default (blueprint: ModelBlueprint) => {
  const { model, inputTypeName } = blueprint;

  const inputTypeDef = inputObjectType({
    name: inputTypeName,
    description: `New ${model.name} record to create`,
    definition(t) {
      each(model.attributes, (attribute) => {
        if (attribute.noCreateInput) {
          return;
        }

        let type;

        if (attribute.type === "model") {
          type = attribute.foreignModelPrimaryKey.scalar.nexusInputTypeName;
        } else if (attribute.options) {
          type = attribute.nexusEnumTypeName;
        } else {
          type = attribute.scalar.nexusInputTypeName;
        }
        const tAttribute =
          attribute.required ||
          (attribute.options && !attribute.hasDefaultValue)
            ? t.nonNull
            : t.nullable;

        tAttribute.field(attribute.name, {
          type: attribute.isArray ? list(type) : type,
          description: attribute.description,
        });
      });
    },
  });

  const mutationTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        description: `Create a single ${model.name} record`,
        type: model.name,
        args: {
          data: arg({
            type: nonNull(inputTypeName),
            description: `New ${model.name} record to create`,
          }),
        },
        async resolve(_, args, context) {
          const transformedArgs = await model.transformArgs({
            context,
            action,
            args,
          });

          const data = model.parsePrismaModel(transformedArgs.data);

          const output = await context.db[model.singularName]
            .create({
              data,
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

  return [inputTypeDef, mutationTypeDef];
};
