import { objectType } from "nexus";
import type { Model } from "./models";
import { plural } from "pluralize";

import keys from "lodash/keys";
import each from "lodash/each";
import camelCase from "lodash/camelCase";

export const toType = (model: Model) =>
  objectType({
    name: model.name,
    description: model.description || model.name,
    definition(t) {
      each(keys(model.attributes), (attributeName) => {
        const attribute = model.attributes[attributeName];
        const safeAttributeName = camelCase(attributeName);

        const tAttribute =
          attribute.allowNull && !attribute.required ? t.nullable : t.nonNull;

        const attributeOptions = {
          description: attribute.description || safeAttributeName,
          deprecation: attribute.deprecated,
        };

        if (attribute.type === "string") {
          tAttribute.string(safeAttributeName, attributeOptions);
          return;
        }

        if (attribute.type === "number") {
          tAttribute.int(safeAttributeName, attributeOptions);
          return;
        }

        tAttribute.field(safeAttributeName, {
          ...attributeOptions,
          type: attribute.type,
        });
      });
    },
  });

export const toRootQuery = (models: Model[]) =>
  objectType({
    name: "Query",
    description: "Root queries",
    definition(t) {
      each(models, (model) => {
        const safeAttributeName = camelCase(plural(model.name));

        t.nonNull.list.field(safeAttributeName, {
          description: model.description || model.name,
          type: model.name,
        });
      });
    },
  });
