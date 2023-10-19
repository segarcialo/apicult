import {
  has,
  isEmpty,
  last,
  map,
  merge,
  omit,
  reduce,
  startsWith,
} from "lodash";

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

      let isLastAttributeFound = false;
      // Find the `real` attribute to filter. It can be a deep nested attribute
      const attributes = attributeNames.reduce(
        (attributeList, attributeName) => {
          if (isLastAttributeFound) {
            return attributeList;
          }

          const nextModel = last(attributeList)?.foreignModel || model;
          const nextAttribute = nextModel.attributes[attributeName];

          if (nextAttribute.type === "model" && nextAttribute.isArray) {
            isLastAttributeFound = true;
          }

          return [...attributeList, nextAttribute];
        },
        [] as ModelAttribute[]
      );

      const lastAttribute = last(attributes);

      const prismaFilters = lastAttribute?.scalar?.prismaFilters;

      if (!prismaFilters) {
        return memo;
      }

      return reduce(
        filter,
        (memoItem: any, value, criteria) => {
          if (!prismaFilters[criteria]) {
            return;
          }

          const prismaAttributeName =
            lastAttribute.type === "model" && lastAttribute.isArray
              ? lastAttribute.foreignAttributeName
              : lastAttribute.name;

          // Core filter criteria
          let prismaFilter = {
            [prismaAttributeName]: {
              ...(memoItem[lastAttribute.name] || {}),
              ...(insensitive &&
              lastAttribute.type === "string" &&
              isEmpty(lastAttribute.options)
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
          attributes
            .slice(0, -1)
            .reverse()
            .forEach((attribute) => {
              prismaFilter = {
                [attribute.name]: prismaFilter,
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
