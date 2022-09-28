import { arg, extendType, nonNull } from "nexus";

import { ModelCrudAction } from "../classes/ModelCrud";
import { unauthorizedGraphQLResponse } from "../main";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";
const blueprintType = "findOne" as ModelBlueprintType;
const action = "read" as ModelCrudAction;

export default function findOne(blueprint: ModelBlueprint) {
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
            blueprint: blueprintType,
            args: { filters },
          });

          const fetchedRecord = await context.db[model.singularName]
            .findFirst({
              where: transformedArgs.filters,
            })
            .catch((e: any) => {
              throw e;
            });

          const isAllowed = await model.allowRecord({
            context,
            action,
            blueprint: blueprintType,
            record: fetchedRecord,
          });

          if (!isAllowed) {
            return unauthorizedGraphQLResponse();
          }

          return model.transformOutput({
            context,
            output: fetchedRecord,
            action,
            blueprint: blueprintType,
            args: transformedArgs,
          });
        },
      });
    },
  });

  return [queryTypeDef];
}
