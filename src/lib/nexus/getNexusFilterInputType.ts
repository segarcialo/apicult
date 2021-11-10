import { inputObjectType } from "nexus";
import { each } from "lodash";
import pascalCase from "../utils/pascalCase";

import type { PersimonModel } from "../../classes/Model";

export default (model: PersimonModel) =>
  inputObjectType({
    name: pascalCase(`${model.name}_filter_input`),
    description: `Possible filters for filtering ${model.name} results`,
    definition(t) {
      each(model.attributes, (attribute) => {
        if (attribute.private) {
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
