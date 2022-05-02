import { map } from "lodash";
import { arg, extendType, list, nonNull } from "nexus";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { model, inputTypeName } = blueprint;
  const primaryKeyAttribute = model.attributes[model.primaryKey];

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

          let createdRecords = [];

          // Use `create` because `createMany` does not return created rows
          for (let i = 0; i < data.length; i++) {
            const beforeCreatedRecord =
              (await model.beforeCreate(data[i], context)) ?? data[i];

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

            createdRecords.push(afterCreatedRecord ?? createdRecord);
          }

          return createdRecords;
        },
      });
    },
  });

  return [mutationTypeDef];
};
