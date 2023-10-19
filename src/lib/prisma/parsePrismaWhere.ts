import { has, isEmpty, map, merge, omit, reduce, startsWith } from "lodash";

import { ModelAttribute } from "@/classes/ModelAttribute";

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
      const attributeNames = displayAttributeName.split("_");

      // Find the `real` attribute to filter. It can be a deep nested attribute
      const endAttribute = attributeNames.reduce(
        (lastAttribute, attributeName) => {
          const nextModel = lastAttribute?.foreignModel || model;
          const nextAttribute = nextModel.attributes[attributeName];
          return nextAttribute;
        },
        undefined as ModelAttribute
      );

      const prismaFilters = endAttribute.scalar.prismaFilters;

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
            [endAttribute.name]: {
              ...(memoItem[endAttribute.name] || {}),
              ...(insensitive &&
              endAttribute.type === "string" &&
              isEmpty(endAttribute.options)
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

          // Wrapper for nested criteria
          attributeNames
            .slice(0, -1)
            .reverse()
            .forEach((attributeName) => {
              prismaFilter = {
                [attributeName]: prismaFilter,
              };
            });

          return merge(memoItem, prismaFilter);
        },
        memo
      );
    },
    {}
  );
}
