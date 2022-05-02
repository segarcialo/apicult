import { each } from "lodash";
import { arg, extendType, inputObjectType, list, nonNull } from "nexus";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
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
          const pk = args[primaryKeyAttribute.name];
          const data = model.parsePrismaModel(args?.data);

          const beforeUpdateRecord =
            (await model.beforeUpdate(pk, data, context)) ?? data;

          const updatedRecord = await context.db[model.singularName]
            .update({
              where: {
                [primaryKeyAttribute.name]: pk,
              },
              data: beforeUpdateRecord,
            })
            .catch((e: any) => {
              throw e;
            });

          const afterUpdatedRecord = await model
            .afterUpdate(
              updatedRecord[primaryKeyAttribute.name],
              updatedRecord,
              context
            )
            .catch((e: any) => {
              throw e;
            });

          return afterUpdatedRecord ?? updatedRecord;
        },
      });
    },
  });

  return [inputTypeDef, mutationTypeDef];
};
