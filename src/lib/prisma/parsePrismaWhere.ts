import { isEmpty, reduce, merge, startsWith, camelCase } from "lodash";

import type { PersimonModel } from "../../classes/Model";

export default function parsePrismaWhere(
  model: PersimonModel,
  filters: any = {},
  insensitive: boolean
) {
  if (isEmpty(filters)) {
    return {};
  }

  return reduce(
    filters,
    (memo, filter, displayAttributeName) => {
      const [attributeName, foreignNestedAttributeName] =
        displayAttributeName.split("_");
      const attribute = model.attributes[attributeName];

      let fieldName = attribute.name;
      let fieldType = attribute.type;
      let prismaFilters = attribute.scalar.prismaFilters;
      let foreignFieldName: string = null;

      /**
       * If attribute is a model, two case-scenarios can occur:
       * 1. Filter is just a plain ${attributeName} filter where it filters by PK
       * 2. Filter is a nested filter with ${attributeName}_${foreignAttribute}
       *
       * Nested filters are detected by the use of underscores (`_`) in the name
       */

      // Case 1:
      if (attribute.type === "model" && !foreignNestedAttributeName) {
        fieldName = attribute.foreignAttributeName;
        fieldType = attribute.foreignModelPrimaryKey.type;
        prismaFilters = attribute.foreignModelPrimaryKey.scalar.prismaFilters;
      }

      // Case 2:
      if (attribute.type === "model" && foreignNestedAttributeName) {
        const foreignAttribute =
          attribute.foreignModel.attributes[foreignNestedAttributeName];

        foreignFieldName = attribute.name;
        fieldType = foreignAttribute.type;
        prismaFilters = foreignAttribute.scalar.prismaFilters;
        fieldName = foreignAttribute.name;
      }

      if (!prismaFilters) {
        return memo;
      }

      return reduce(
        filter,
        (memoItem: any, value, criteria) => {
          if (!prismaFilters[criteria]) {
            return;
          }

          // Core filter criteria
          let prismaFilter = {
            [fieldName]: {
              ...(memoItem[fieldName] || {}),
              ...(insensitive && fieldType === "string" && !attribute.options
                ? { mode: "insensitive" }
                : {}),
              [prismaFilters[criteria]]: value,
            },
          };

          // Wrapper for NOT criteria
          prismaFilter = startsWith(criteria, "not")
            ? {
                NOT: prismaFilter,
              }
            : prismaFilter;

          // Wrapper for foreign nested criteria
          prismaFilter = foreignFieldName
            ? {
                [foreignFieldName]: prismaFilter,
              }
            : prismaFilter;

          return merge(memoItem, prismaFilter);
        },
        memo
      );
    },
    {}
  );
}
