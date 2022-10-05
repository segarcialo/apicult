import { each } from "lodash";
import { arg, extendType, inputObjectType, list, nonNull } from "nexus";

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
const blueprintType = "updateOne" as ModelBlueprintType;
const action = "update" as ModelCrudAction;

export function getNexusTypeDefs(blueprint: ModelBlueprint) {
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
            blueprint: blueprintType,
            args: {
              filters,
              data: args.data,
            },
          });

          const data = model.parsePrismaModel(transformedArgs?.data);

          const fetchedRecord = await context.db[model.singularName].findFirst({
            where: transformedArgs.filters,
            select: model.getAllowRecordSelectFilter(),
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

          const updatedRecord = await context.db[model.singularName]
            .update({
              where: {
                [primaryKeyAttribute.name]:
                  fetchedRecord[primaryKeyAttribute.name],
              },
              data,
            })
            .catch((e: any) => {
              throw e;
            });

          return model.transformOutput({
            context,
            output: updatedRecord,
            action,
            blueprint: blueprintType,
            args: transformedArgs,
          });
        },
      });
    },
  });

  return [inputTypeDef, mutationTypeDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  return [] as RestEndpoint<any, any>[];
}
