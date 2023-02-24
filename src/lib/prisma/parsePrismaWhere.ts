import { has, isEmpty, map, merge, omit, reduce, startsWith } from "lodash";

import type { Model } from "@/classes/Model";

export default function parsePrismaWhere(
  model: Model<any>,
  filters: Record<string, any> = {},
  insensitive: boolean
) {
  if (isEmpty(filters)) {
    return {};
  }

  /**
   * Filter object can come with an OR clause, being an array of filters
   */
  if (has(filters, "OR")) {
    return {
      ...reduceFilters(model, omit(filters, "OR"), insensitive),
      OR: map(filters.OR || [], (filter) =>
        reduceFilters(model, filter, insensitive)
      ),
    };
  }

  return reduceFilters(model, filters, insensitive);
}

function reduceFilters(
  model: Model<any>,
  filters: Record<string, any>,
  insensitive: boolean
) {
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
      let options = attribute.options;

      /**
       * If attribute is a model, three case-scenarios can occur:
       * 1. Filter is just a plain ${attributeName} filter where it filters by PK
       * 2. Filter is a depth 1 nested filter with ${attributeName}_${foreignAttribute}
       * 3. Filter is a pseudo-depth 2 nested filter with ${attributeName}_${foreignAttributeName}(_${foreignAttribute2Name})
       *
       * Nested filters are detected by the use of underscores (`_`) in the name
       */

      // Case 2
      if (
        attribute.type === "model" &&
        (attribute.isArray || !foreignNestedAttributeName)
      ) {
        fieldName = attribute.foreignAttributeName;
        fieldType = attribute.foreignModelPrimaryKey.type;
        prismaFilters = attribute.foreignModelPrimaryKey.scalar.prismaFilters;
        options = attribute.foreignModel[fieldName]?.options;
      }

      // Case 3 + 4
      else if (attribute.type === "model" && foreignNestedAttributeName) {
        const foreignAttribute =
          attribute.foreignModel.attributes[foreignNestedAttributeName];

        foreignFieldName = attribute.name;
        fieldType = foreignAttribute.type;
        prismaFilters = foreignAttribute.scalar.prismaFilters;
        fieldName = foreignAttribute.name;
        options = foreignAttribute.options;

        // case 4
        if (foreignAttribute.type === "model") {
          const foreignDepth2Attribute =
            foreignAttribute.foreignModelPrimaryKey;

          fieldType = foreignDepth2Attribute.type;
          prismaFilters = foreignDepth2Attribute.scalar.prismaFilters;
          fieldName = `${foreignAttribute.name}_${foreignDepth2Attribute.name}`;
          options = foreignDepth2Attribute.options;
        }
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
              ...(insensitive && fieldType === "string" && isEmpty(options)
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
