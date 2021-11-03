import { isString, camelCase, reduce, find, each } from "lodash";
import { singular } from "pluralize";
import { arg, mutationField, inputObjectType } from "nexus";
import pascalCase from "../utils/pascalCase";

import type { NexusExtendTypeDef } from "nexus/dist/definitions/extendType";
import type { Model } from "../classes/Model";
import type { Scalar } from "../classes/Scalar";

import { toGraphQLType } from "../graphQL/transformTypes";
import prismaErrorHandler from "../prisma/errorHandler";

import getEnumName from "../utils/getEnumName";

export default (model: Model, models: Model[], scalars: Scalar[]) => {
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
          const foreignModel = find(models, (m) => m.name === attribute.model);
          const foreignModelPkType =
            foreignModel.attributes[foreignModel.primaryKey].type;
          type = toGraphQLType(foreignModelPkType, scalars);
        } else if (attribute.options) {
          type = getEnumName(model, attribute);
        } else {
          type = toGraphQLType(attribute.type, scalars);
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

  const mutationType: NexusExtendTypeDef<"Mutation"> = mutationField((t) => {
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

  return [inputType, mutationType];
};
