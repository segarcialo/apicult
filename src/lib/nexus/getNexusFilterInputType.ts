import { inputObjectType } from "nexus";
import { each, isEmpty } from "lodash";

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

        if (attribute.type === "model") {
          const foreignScalar = attribute.foreignModelPrimaryKey.scalar;

          if (
            !isEmpty(foreignScalar.prismaFilters) &&
            foreignScalar.nexusFilterTypeName
          ) {
            t.nullable.field({
              name: attribute.name,
              description: `Filters records where ${attribute.foreignModel.name}.${attribute.foreignModelPrimaryKey.name} meets certain parameters`,
              type: foreignScalar.nexusFilterTypeName,
            });
          }

          return;
        }

        if (
          !isEmpty(attribute.scalar.prismaFilters) &&
          attribute.scalar.nexusFilterTypeName
        ) {
          t.nullable.field({
            name: attribute.name,
            description: `Filters records where ${model.name}.${attribute.name} meets certain parameters`,
            type: attribute.scalar.nexusFilterTypeName,
          });
        }
      });
    },
  });
