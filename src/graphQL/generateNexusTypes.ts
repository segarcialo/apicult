// dependencies
import { objectType, enumType } from "nexus";
import { chain, each, map } from "lodash";
import getEnumName from "../utils/getEnumName";

// blueprints
import getFindManyDef from "../blueprints/findMany";
import getFindOneDef from "../blueprints/findOne";
import getCreateOneDef from "../blueprints/createOne";

// types
import type { Model } from "../classes/Model";

export default (models: Model[]) =>
  // Iterates over every model
  chain(models)
    .map((model) => {
      // Check if attribute has `options` and needs to define an additional enum
      // before defining the main model type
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

      // Define model type
      const typeDef = objectType({
        name: model.name,
        description: model.description || model.name,
        definition(t) {
          // Iterate over every attribute to call Nexus `t` function
          each(model.attributes, (attribute) => {
            const attributeOptions = {
              description: attribute.description,
              deprecation: attribute.deprecation,
            };

            // Check if attribute is null or required
            let tAttribute =
              attribute.allowNull && !attribute.required && !attribute.isArray
                ? t.nullable
                : t.nonNull;

            // Check if attribute is an array
            if (attribute.isArray) {
              tAttribute = tAttribute.list;
            }

            // Define attribute based on foreign model if type === 'model'
            if (attribute.type === "model") {
              tAttribute.field(attribute.name, {
                ...attributeOptions,
                type: attribute.model,
                resolve(parent, _, context) {
                  return context.db[
                    attribute.foreignModel.singularName
                  ].findUnique({
                    where: {
                      [attribute.foreignModelPrimaryKey.name]:
                        parent[attribute.foreignFieldName],
                    },
                  });
                },
              });

              return;
            }

            tAttribute.field(attribute.name, {
              ...attributeOptions,
              type: attribute.scalar.nexusType,
            });
          });
        },
      });

      // Define every configured blueprint
      // If a particular blueprint is disabled, it returns null
      const findManyDefs = getFindManyDef(model);
      const findOneDefs = getFindOneDef(model);
      const createOneDefs = getCreateOneDef(model);

      // Return an array of all definition types
      // If any type is undefined, it's remove from the array with `compact` afterwards
      return [typeDef, enumDefs, findManyDefs, findOneDefs, createOneDefs];
    })
    .flatten()
    .compact()
    .value();
