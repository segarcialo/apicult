import { arg, extendType, nonNull } from "nexus";

import { ModelCrudAction } from "@/classes/ModelCrud";
import {
  badRequestGraphQLResponse,
  forbiddenGraphQLResponse,
} from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "@/classes/ModelBlueprint";
const blueprintType = "deleteOne" as ModelBlueprintType;
const action = "delete" as ModelCrudAction;

export function getNexusTypeDefs(blueprint: ModelBlueprint) {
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
              select: model.getAllowRecordSelectFilter(),
            })
            .catch((e: any) => {
              throw e;
            });

          if (!fetchedRecord) {
            return badRequestGraphQLResponse();
          }

          const isAllowed = await model.allowRecord({
            context,
            action,
            blueprint: blueprintType,
            record: fetchedRecord,
          });

          if (!isAllowed) {
            throw forbiddenGraphQLResponse();
          }

          const output = await context.db[model.singularName]
            .delete({
              where: {
                [primaryKeyAttribute.name]:
                  fetchedRecord[primaryKeyAttribute.name],
              },
            })
            .catch((e: any) => {
              throw e;
            });

          return model.transformOutput({
            context,
            output,
            action,
            blueprint: blueprintType,
            args: transformedArgs,
          });
        },
      });
    },
  });

  return [mutationTypeDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
