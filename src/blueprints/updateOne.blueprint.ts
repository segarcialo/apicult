import { each } from "lodash";
import { arg, extendType, inputObjectType, list, nonNull } from "nexus";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";

const action = "updateOne" as ModelBlueprintType;

export default (blueprint: ModelBlueprint) => {
  const { model, inputTypeName } = blueprint;

  const inputTypeDef = inputObjectType({
    name: inputTypeName,
    description: `${model.name} record to update`,
    definition(t) {
      each(model.attributes, (attribute) => {
        if (attribute.noUpdateInput || attribute.name === model.primaryKey) {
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

        t.nullable.field(attribute.name, {
          type: attribute.isArray ? list(type) : type,
          description: attribute.description,
        });
      });
    },
  });

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const mutationTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        description: `Update a single ${model.name} record`,
        type: model.name,
        args: {
          [primaryKeyAttribute.name]: arg({
            type: nonNull(primaryKeyAttribute.scalar.nexusInputTypeName),
          }),
          data: arg({
            type: nonNull(inputTypeName),
            description: `${model.name} record to update`,
          }),
        },
        async resolve(_, args, context) {
          const filters = {
            [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
          };

          const transformedArgs = await model.transformArgs({
            context,
            action,
            args: { filters },
          });

          const data = model.parsePrismaModel(transformedArgs?.data);

          const output = await context.db[model.singularName]
            .update({
              where: model.parsePrismaWhere(transformedArgs.filters),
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
