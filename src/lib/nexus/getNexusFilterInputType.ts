import { inputObjectType } from "nexus";
import { each } from "lodash";

import pascalCase from "../utils/pascalCase";

import type { PersimonModel } from "../../classes/Model";

export default (model: PersimonModel, ignoredAttribute?: string) =>
  inputObjectType({
    name: ignoredAttribute
      ? pascalCase(`${model.name}_without_${ignoredAttribute}_filter_input`)
      : model.nexusFilterInputTypeName,
    description: ignoredAttribute
      ? `Possible filters for ${model.name} without ${model.name}.${ignoredAttribute}`
      : `Possible filters for ${model.name}`,
    definition(t) {
      each(model.attributes, (attribute) => {
        if (attribute.private || attribute.name === ignoredAttribute) {
          return;
        }

        let filterAttributeInputType = attribute.scalar.nexusInputType;

        if (attribute.type === "model") {
          filterAttributeInputType =
            attribute.foreignModelPrimaryKey.scalar.nexusInputType;

          if (filterAttributeInputType) {
            t.nullable.field({
              name: attribute.name,
              description: `Filters records where ${attribute.foreignModel.name}.${attribute.foreignModelPrimaryKey.name} meets certain parameters`,
              type: filterAttributeInputType,
            });
          }

          return;
        }

        if (filterAttributeInputType) {
          t.nullable.field({
            name: attribute.name,
            description: `Filters records where ${model.name}.${attribute.name} meets certain parameters`,
            type: filterAttributeInputType,
          });
        }
      });
    },
  });
