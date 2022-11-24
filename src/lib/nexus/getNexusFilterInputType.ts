import { each, isEmpty } from "lodash";
import { inputObjectType } from "nexus";

import pascalCase from "@/lib/utils/pascalCase";

import type { Model } from "@/classes/Model";

export default (model: Model<any>, ignoredAttribute?: string) =>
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

        /**
         * If related attribute is a model, provide filters for the foreign model
         *
         * Apply the filter names with underscores in the form `${modelName}_${attribute_name}`. I.e.:
         *
         * input TicketFilterInput {
         *     id: IntegerFilterInput
         *     subject: StringFilterInput
         *     user: StringFilterInput   <--- Same as user_${pk}
         *     user_name: StringFilterInput
         *     user_email: StringFilterInput
         * }
         */
        if (attribute.type === "model") {
          if (attribute.isArray) {
            return;
          }

          const foreignScalar = attribute.foreignModelPrimaryKey.scalar;

          // First, provide a filter for the foreign model's PK
          if (
            !isEmpty(foreignScalar.prismaFilters) &&
            foreignScalar.nexusFilterTypeName
          ) {
            t.nullable.field({
              name: attribute.name,
              description: `Filters records where ${attribute.foreignModel.name}.${attribute.foreignModelPrimaryKey.name} (meaning ${model.name}.${attribute.name}) meets certain parameters`,
              type: foreignScalar.nexusFilterTypeName,
            });
          }

          // Then, iterate over the whole foreign model to provide further filters
          each(attribute.foreignModel.attributes, (foreignAttribute) => {
            // Ignore private attributes
            if (foreignAttribute.private) {
              return;
            }

            // Only allow depth = 1 attributes and ID for a pseudo-depth 2 level
            if (foreignAttribute.type === "model") {
              const foreignDepth2Pk = foreignAttribute.foreignModelPrimaryKey;

              if (
                !isEmpty(foreignDepth2Pk.scalar.prismaFilters) &&
                foreignDepth2Pk.scalar.nexusFilterTypeName
              ) {
                // Register the filter twice with different name: with and without _${pk} suffix
                t.nullable.field({
                  name: `${attribute.name}_${foreignAttribute.name}`,
                  description: `Filters records where ${attribute.foreignModel.name}.${foreignAttribute.name}.${foreignDepth2Pk.name} (meaning ${model.name}.${attribute.name}.${foreignAttribute.name}) meets certain parameters`,
                  type: foreignAttribute.scalar.nexusFilterTypeName,
                });

                t.nullable.field({
                  name: `${attribute.name}_${foreignAttribute.name}_${foreignDepth2Pk.name}`,
                  description: `Filters records where ${attribute.foreignModel.name}.${foreignAttribute.name}.${foreignDepth2Pk.name} (meaning ${model.name}.${attribute.name}.${foreignAttribute.name}) meets certain parameters`,
                  type: foreignAttribute.scalar.nexusFilterTypeName,
                });
              }
              return;
            }

            if (
              !isEmpty(foreignAttribute.scalar.prismaFilters) &&
              foreignAttribute.scalar.nexusFilterTypeName
            ) {
              t.nullable.field({
                name: `${attribute.name}_${foreignAttribute.name}`,
                description: `Filters records where ${attribute.foreignModel.name}.${foreignAttribute.name} (meaning ${model.name}.${attribute.name}) meets certain parameters`,
                type: foreignAttribute.scalar.nexusFilterTypeName,
              });
            }
          });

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
