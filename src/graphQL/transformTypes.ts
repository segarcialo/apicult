// dependencies
import { objectType } from "nexus";
import { chain, find, each, reduce } from "lodash";

// blueprints
import { getFindManyDef } from "../blueprints/findMany";
import { getFindOneDef } from "../blueprints/findOne";

// types
import type Model from "../classes/Model";
import type Scalar from "../classes/Scalar";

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

            if (attribute.model) {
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
              tAttribute.string(attribute.name, attributeOptions);
              return;
            }

            if (attribute.type === "integer") {
              tAttribute.int(attribute.name, attributeOptions);
              return;
            }

            if (attribute.type === "model") {
              tAttribute.field(attribute.model, {
                ...attributeOptions,
                type: attribute.type,
              });
            }
          });
        },
      });
      // Después se calculan los blueprints
      const findManyDef = getFindManyDef(model, scalars);
      const findOneDef = getFindOneDef(model, scalars);

      return [typeDef, findManyDef, findOneDef];
    })
    .flatten()
    .compact()
    .value();
