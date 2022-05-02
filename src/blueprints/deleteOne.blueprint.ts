import { arg, extendType, nonNull } from "nexus";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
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
          const pk = args[primaryKeyAttribute.name];

          await model.beforeDelete(pk, context);

          const deletedRecord = await context.db[model.singularName]
            .delete({
              where: {
                [primaryKeyAttribute.name]: pk,
              },
            })
            .catch((e: any) => {
              throw e;
            });

          const afterDeletedRecord = await model
            .afterDelete(
              deletedRecord[primaryKeyAttribute.name],
              deletedRecord,
              context
            )
            .catch((e: any) => {
              throw e;
            });

          return afterDeletedRecord ?? deletedRecord;
        },
      });
    },
  });

  return [mutationTypeDef];
};
