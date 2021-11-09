import { inputObjectType } from "nexus";
import { each, isEmpty, reduce, startsWith, merge } from "lodash";
import pascalCase from "../utils/pascalCase";

import type { PersimonModel } from "../classes/Model";

// Definitions set in ./staticTypes.ts
const filterInputTypes: Record<string, string> = {
  string: "StringFilterInput",
  integer: "NumberFilterInput",
  datetime: "DateTimeFilterInput",
};

export const getFilterInputType = (model: PersimonModel) =>
  inputObjectType({
    name: pascalCase(`${model.name}_filter_input`),
    description: `Possible filters for filtering ${model.name} results`,
    definition(t) {
      // TODO
      // Mapear cada atributo para devolver filtros para String, Number, Boolean y DateTime
      // Para foreignModels, mirar el primaryKey

      each(model.attributes, (attribute) => {
        if (attribute.type === "boolean") {
          t.nullable.boolean(attribute.name, {
            description: `Filters records where ${attribute.name} equals a given boolean`,
          });
          return;
        }

        let filterAttributeInputType =
          filterInputTypes[attribute.type.toLowerCase()];

        if (filterAttributeInputType) {
          t.nullable.field({
            name: attribute.name,
            description: `Filters records where ${attribute.name} meets certain parameters`,
            type: filterAttributeInputType,
          });

          return;
        }

        if (attribute.type === "model") {
          filterAttributeInputType =
            filterInputTypes[
              attribute.foreignModelPrimaryKey.type.toLowerCase()
            ];

          if (filterAttributeInputType) {
            t.nullable.field({
              name: attribute.name,
              description: `Filters records where ${attribute.foreignModel.name}.${attribute.foreignModelPrimaryKey.name} meets certain parameters`,
              type: filterAttributeInputType,
            });
          }
        }
      });
    },
  });

export const toPrismaWhere = (
  model: PersimonModel,
  filters: any,
  insensitive: boolean = true
) => {
  if (isEmpty(filters)) {
    return undefined;
  }

  return reduce(
    filters,
    (memo, filter, attributeName) => {
      const attribute = model.attributes[attributeName];

      let fieldName = attribute.name;
      let fieldType = attribute.type;

      if (attribute.type === "boolean") {
        return {
          ...memo,
          [fieldName]: filter,
        };
      }

      if (attribute.type === "model") {
        fieldName = attribute.foreignFieldName;
        fieldType = attribute.foreignModelPrimaryKey.type;
      }

      if (!attribute.scalar.prismaFilters) {
        return memo;
      }

      return reduce(
        filter,
        (memoItem: any, value, criteria) => {
          const serializedValue = attribute.scalar.nexusTypeDef
            ? attribute.scalar.nexusTypeDef.value.serialize(value)
            : value;

          const prismaFilter = {
            [fieldName]: {
              ...(memoItem[fieldName] || {}),
              ...(insensitive && fieldType === "string"
                ? { mode: "insensitive" }
                : {}),
              [attribute.scalar.prismaFilters[criteria]]: serializedValue,
            },
          };

          return startsWith(criteria, "not")
            ? merge(memoItem, {
                NOT: prismaFilter,
              })
            : merge(memoItem, prismaFilter);
        },
        memo
      );
    },
    {}
  );
};
