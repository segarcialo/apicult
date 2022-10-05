import { each } from "lodash";
import { arg, extendType, inputObjectType, list, nonNull } from "nexus";

import { ModelCrudAction } from "../classes/ModelCrud";
import { forbiddenGraphQLResponse } from "../classes/Responses";
import { RestEndpoint } from "../classes/RestEndpoint";

import type {
  ModelBlueprint,
  ModelBlueprintType,
} from "../classes/ModelBlueprint";
const blueprintType = "createOne" as ModelBlueprintType;
const action = "create" as ModelCrudAction;

export function getNexusTypeDefs(blueprint: ModelBlueprint) {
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
            blueprint: blueprintType,
            args,
          });

          const data = model.parsePrismaModel(transformedArgs.data);

          let isAllowed = await model.allowRecord({
            context,
            action,
            blueprint: blueprintType,
            record: data,
          });

          if (!isAllowed) {
            throw forbiddenGraphQLResponse();
          }

          const createdRecord = await context.db[model.singularName]
            .create({
              data,
            })
            .catch((e: any) => {
              throw e;
            });

          // Check again if the created record is allowed
          // Otherwise, delete it like if nothing happened
          isAllowed = await model.allowRecord({
            context,
            action,
            blueprint: blueprintType,
            record: createdRecord,
          });

          if (!isAllowed) {
            await context.db[model.singularName]
              .delete({
                where: {
                  [model.primaryKey]: createdRecord[model.primaryKey],
                },
              })
              .catch((e: any) => {
                throw e;
              });

            throw forbiddenGraphQLResponse();
          }

          return model.transformOutput({
            context,
            output: createdRecord,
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
