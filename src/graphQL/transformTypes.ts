// dependencies
import { objectType } from "nexus";
import { keys, each, endsWith } from "lodash";

// blueprints
import { registerFindManyQuery } from "../blueprints/findMany";
import { registerFindOneQuery } from "../blueprints/findOne";

// types
import type Model from "../classes/Model";

export const toType = (model: Model) =>
  objectType({
    name: model.name,
    description: model.description || model.name,
    definition(t) {
      each(keys(model.attributes), (attributeName) => {
        const attribute = model.attributes[attributeName];

        const attributeOptions = {
          description: attribute.description,
          deprecation: attribute.deprecation,
        };

        let tAttribute =
          attribute.allowNull && !attribute.required ? t.nullable : t.nonNull;

        if (attribute.model) {
          // TODO Comprobar si modelo existe
          tAttribute.field(attributeName, {
            ...attributeOptions,
            type: attribute.model,
          });

          return;
        }

        if (attribute.isArray) {
          tAttribute = tAttribute.list;
        }

        if (attribute.type === "string") {
          tAttribute.string(attributeName, attributeOptions);
          return;
        }

        if (attribute.type === "number") {
          tAttribute.int(attributeName, attributeOptions);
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

export const toRootQuery = (models: Model[]) =>
  objectType({
    name: "Query",
    description: "Root queries",
    definition(t) {
      each(models, (model) => {
        registerFindManyQuery(t, model);
        registerFindOneQuery(t, model);
      });
    },
  });
