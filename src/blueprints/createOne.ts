import { isString, camelCase, reduce, each } from "lodash";
import { singular } from "pluralize";
import { arg, mutationField, inputObjectType } from "nexus";
import pascalCase from "../lib/utils/pascalCase";

import type { PersimonModel } from "../classes/Model";

import prismaErrorHandler from "../lib/prisma/handlePrismaError";

export default (model: PersimonModel) => {
  const createOne = Boolean(model.blueprints?.createOne);

  if (!createOne) {
    return;
  }

  const queryName = isString(createOne)
    ? createOne
    : camelCase(`create_${singular(model.name)}`);

  const inputTypeName = pascalCase(`create_${singular(model.name)}_input`);

  const inputType = inputObjectType({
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
          type = attribute.nexusEnumType;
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

  const mutationType = mutationField((t) => {
    t.nonNull.field(queryName, {
      description: `Creates a single ${model.name} record`,
      type: model.name,
      args: {
        data: arg({
          type: inputTypeName,
          description: `New ${model.name} record to create`,
        }),
      },
      resolve(_, args, { db }) {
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
                [attribute.foreignFieldName]:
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

        return db[model.singularName]
          .create({ data })
          .catch(prismaErrorHandler(`Error while creating ${model.name}`));
      },
    });
  });

  return [inputType, mutationType];
};
