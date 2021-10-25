// dependencies
import { objectType, enumType } from "nexus";
import { chain, find, each, reduce, map } from "lodash";
import getEnumName from "../utils/getEnumName";

// blueprints
import getFindManyDef from "../blueprints/findMany";
import getFindOneDef from "../blueprints/findOne";
import getCreateOneDef from "../blueprints/createOne";

// types
import type Model from "../classes/Model";
import type Scalar from "../classes/Scalar";
import ModelAttribute from "../classes/ModelAttribute";

export const toGraphQLType = (type: string, scalars: Scalar[]) =>
  ({
    string: "String",
    integer: "Int",
    float: "Float",
    boolean: "Boolean",
    ...reduce(
      scalars,
      (memo, scalar) => ({
        ...memo,
        [scalar.name.toLowerCase()]: scalar.name,
      }),
      {}
    ),
  }[type.toLowerCase()] || "String");

export const modelsToGraphQL = (models: Model[], scalars: Scalar[]) =>
  chain(models)
    .map((model) => {
      let enumDefs = map(model.attributes, (attribute) =>
        attribute.options
          ? enumType({
              name: getEnumName(model, attribute),
              description:
                attribute.description ||
                `Possible values for ${model.name}.${attribute.name}`,
              members: map(attribute.options, (option) => ({
                name: option.value,
                value: option.value,
                description: option.description,
              })),
            })
          : null
      );

      // Primero se calcula el tipo del atributo
      const typeDef = objectType({
        name: model.name,
        description: model.description || model.name,
        definition(t) {
          each(model.attributes, (attribute) => {
            const attributeOptions = {
              description: attribute.description,
              deprecation: attribute.deprecation,
            };

            let tAttribute =
              attribute.allowNull && !attribute.required
                ? t.nullable
                : t.nonNull;

            if (attribute.type === "model") {
              const foreignModel = find(
                models,
                (m) => m.name === attribute.model
              );

              if (!foreignModel) {
                // TODO: ERROR!! Modelo no existe
                return;
              }

              tAttribute.field(attribute.name, {
                ...attributeOptions,
                type: attribute.model,
                resolve(parent, _, context) {
                  return context.db[foreignModel.singularName].findUnique({
                    where: {
                      [foreignModel.primaryKey]:
                        parent[`${attribute.name}_${foreignModel.primaryKey}`],
                    },
                  });
                },
              });

              return;
            }

            if (attribute.isArray) {
              tAttribute = tAttribute.list;
            }

            if (attribute.type === "string") {
              if (attribute.options) {
                tAttribute.field(attribute.name, {
                  ...attributeOptions,
                  type: getEnumName(model, attribute),
                });
                return;
              }

              tAttribute.string(attribute.name, attributeOptions);
              return;
            }

            if (attribute.type === "integer") {
              tAttribute.int(attribute.name, attributeOptions);
              return;
            }
          });
        },
      });
      // Después se calculan los blueprints
      const findManyDefs = getFindManyDef(model, models, scalars);
      const findOneDefs = getFindOneDef(model, models, scalars);
      const createOneDefs = getCreateOneDef(model, models, scalars);

      return [typeDef, enumDefs, findManyDefs, findOneDefs, createOneDefs];
    })
    .flatten()
    .compact()
    .value();
