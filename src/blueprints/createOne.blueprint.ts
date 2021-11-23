import { reduce, each } from "lodash";
import { arg, mutationField, inputObjectType, objectType } from "nexus";

import { PersimonError, serverError } from "../classes/Error";
import { PersimonPolicy } from "../classes/Policy";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { name, model, policies, inputTypeName, outputTypeName } = blueprint;

  const successTypeName = model.name;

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
          type = attribute.foreignModelPrimaryKey.scalar.nexusType;
        } else if (attribute.options) {
          type = attribute.nexusEnumTypeName;
        } else {
          type = attribute.scalar.nexusType;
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

  const mutationTypeDef = mutationField((t) => {
    t.nonNull.field(name, {
      description: `Create a single ${model.name} record`,
      type: outputTypeName,
      args: {
        data: arg({
          type: inputTypeName,
          description: `New ${model.name} record to create`,
        }),
      },
      async resolve(_, args, context) {
        let error = await PersimonPolicy.validate(context, policies);

        if (error) {
          return { error };
        }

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

        const createdRecord = await context.db[model.singularName]
          .create({ data })
          .catch((e: any) => {
            console.error(e);
            error = serverError;
          });

        return error ? { error } : { success: createdRecord };
      },
    });
  });

  const outputTypeDef = objectType({
    name: outputTypeName,
    description: `Result for creating a new ${model.name} record`,
    definition(t) {
      t.nullable.field({
        name: "success",
        description: `Successful result for creating a new ${model.name} record. The new record is returned.`,
        type: successTypeName,
      });
      t.nullable.field({
        name: "error",
        description: `Error result for creating a new ${model.name} record`,
        type: PersimonError.nexusType,
      });
    },
  });

  return [inputTypeDef, outputTypeDef, mutationTypeDef];
};
