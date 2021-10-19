import { objectType } from "nexus";
import type { Model } from "./models";

import keys from "lodash/keys";
import each from "lodash/each";

export default (model: Model) =>
  objectType({
    name: model.name,
    description: model.description || model.name,
    definition(t) {
      each(keys(model.attributes), (attributeName) => {
        const attribute = model.attributes[attributeName];

        const tAttribute =
          attribute.allowNull && !attribute.required ? t.nullable : t.nonNull;

        const attributeOptions = {
          description: attribute.description || attributeName,
          deprecation: attribute.deprecated,
        };

        if (attribute.type === "string") {
          tAttribute.string(attributeName, attributeOptions);
          return;
        }

        if (attribute.type === "number") {
          tAttribute.int(attributeName, attributeOptions);
          return;
        }

        tAttribute.field(attributeName, {
          ...attributeOptions,
          type: attribute.type,
        });
      });
    },
  });
