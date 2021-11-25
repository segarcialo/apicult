import { reduce, each } from "lodash";
import { arg, extendType, inputObjectType } from "nexus";
import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { model, inputTypeName } = blueprint;

  const inputTypeDef = inputObjectType({
    name: inputTypeName,
    description: `New ${model.name} record to create`,
    definition(t) {
      each(model.attributes, (attribute) => {
        if (!attribute.asCreateOneArg) {
          return;
        }

        let type;

        if (attribute.type === "model") {
          type = attribute.foreignModelPrimaryKey.scalar.nexusTypeName;
        } else if (attribute.options) {
          type = attribute.nexusEnumTypeName;
        } else {
          type = attribute.scalar.nexusTypeName;
        }
        const tAttribute =
          attribute.required || (attribute.options && !attribute.defaultsTo)
            ? t.nonNull
            : t.nullable;

        tAttribute.field(attribute.name, {
          type,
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
            type: inputTypeName,
            description: `New ${model.name} record to create`,
          }),
        },
        async resolve(_, args, context) {
          const data = reduce(
            args?.data,
            (memo, value, key) => {
              const attribute = model.attributes[key];

              if (!attribute) {
                return memo;
              }

              if (attribute.type === "model") {
                return {
                  ...memo,
                  [attribute.foreignAttributeName]:
                    attribute.foreignModelPrimaryKey.serialize(value),
                };
              }

              return {
                ...memo,
                [key]: attribute.serialize(value),
              };
            },
            {}
          );

          return context.db[model.singularName]
            .create({ data })
            .catch((e: any) => {
              throw e;
            });
        },
      });
    },
  });

  return [inputTypeDef, mutationTypeDef];
};
