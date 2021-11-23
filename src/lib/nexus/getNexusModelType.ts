// dependencies
import { objectType, arg, list } from "nexus";
import { each } from "lodash";

// types
import type { PersimonModel } from "../../classes/Model";

export default (model: PersimonModel) =>
  objectType({
    name: model.nexusModelTypeName,
    description: model.description || model.name,
    definition(t) {
      // Iterate over every attribute to call Nexus `t` function
      each(model.attributes, (attribute) => {
        if (attribute.private) {
          return;
        }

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
            type: attribute.foreignModel.name,
            resolve(parent, _, context) {
              return context.db[attribute.foreignModel.singularName].findUnique(
                {
                  where: {
                    [attribute.foreignModelPrimaryKey.name]:
                      parent[attribute.foreignColumnName],
                  },
                }
              );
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
