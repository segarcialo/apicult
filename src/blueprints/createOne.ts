import { isString, camelCase, reduce, find } from "lodash";
import { singular } from "pluralize";
import { arg, nonNull, nullable, mutationField } from "nexus";

import type { Prisma } from "@prisma/client";
import type { Model } from "../classes/Model";
import type { Scalar } from "../classes/Scalar";

import { toGraphQLType } from "../graphQL/transformTypes";
import prismaErrorHandler from "../prisma/errorHandler";

export default (model: Model, models: Model[], scalars: Scalar[]) => {
  const createOne = Boolean(model.blueprints?.createOne);

  if (!createOne) {
    return;
  }

  const queryName = isString(createOne)
    ? createOne
    : camelCase(`create_${singular(model.name)}`);

  return mutationField((t) => {
    t.nonNull.field(queryName, {
      description: `Create a single ${model.name} record`,
      type: model.name,
      args: reduce(
        model.attributes,
        (memo, attribute) => {
          if (!attribute.asCreateOneArg) {
            return memo;
          }

          let type;

          if (attribute.type === "model") {
            const foreignModel = find(
              models,
              (m) => m.name === attribute.model
            );
            const foreignModelPkType =
              foreignModel.attributes[foreignModel.primaryKey].type;
            type = toGraphQLType(foreignModelPkType, scalars);
          } else {
            type = toGraphQLType(attribute.type, scalars);
          }
          const method = attribute.required ? nonNull : nullable;

          return {
            ...memo,
            [attribute.name]: arg({
              type: method(type),
              description: attribute.description,
            }),
          };
        },
        {}
      ),
      resolve(_, args, { db }) {
        const data = reduce(
          args,
          (memo, value, key) => {
            const attribute = model.attributes[key];

            if (!attribute) {
              return memo;
            }

            if (attribute.type === "model") {
              const foreignModel = find(
                models,
                (m) => m.name === attribute.model
              );

              return {
                ...memo,
                [`${key}_${foreignModel.primaryKey}`]: value,
              };
            }

            return {
              ...memo,
              [key]: value,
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
};
