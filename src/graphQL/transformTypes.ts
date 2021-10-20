// dependencies
import { objectType } from "nexus";
import { chain, find, each } from "lodash";

// blueprints
import { getFindManyDef } from "../blueprints/findMany";
import { getFindOneDef } from "../blueprints/findOne";

// types
import type Model from "../classes/Model";

export const toGraphQLType = (type: string) =>
  ({
    string: "String",
    number: "Int",
    boolean: "Boolean",
  }[type] || null);

export const modelsToGraphQL = (models: Model[]) =>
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

            if (attribute.type === "number") {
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
      const findManyDef = getFindManyDef(model);
      const findOneDef = getFindOneDef(model);

      return [typeDef, findManyDef, findOneDef];
    })
    .flatten()
    .compact()
    .value();
