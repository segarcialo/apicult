import { each } from "lodash";
import { arg, extendType, inputObjectType, list, nonNull } from "nexus";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { model, inputTypeName } = blueprint;
  const primaryKeyAttribute = model.attributes[model.primaryKey];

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
          attribute.required || (attribute.options && !attribute.defaultsTo)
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
          const data = model.parsePrismaModel(args?.data);

          const beforeCreatedRecord =
            (await model.beforeCreate(data, context)).catch((e: any) => {
              throw e;
            }) ?? data;

          const createdRecord = await context.db[model.singularName]
            .create({
              data: beforeCreatedRecord,
            })
            .catch((e: any) => {
              throw e;
            });

          const afterCreatedRecord = await model
            .afterCreate(
              createdRecord[primaryKeyAttribute.name],
              createdRecord,
              context
            )
            .catch((e: any) => {
              throw e;
            });

          return afterCreatedRecord ?? createdRecord;
        },
      });
    },
  });

  return [inputTypeDef, mutationTypeDef];
};
