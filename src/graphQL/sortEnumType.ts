import { enumType } from "nexus";
import { reduce, includes, map, last, initial, isEmpty } from "lodash";
import pascalCase from "../utils/pascalCase";

import type { PersimonModel } from "../classes/Model";

const directionMap: Record<string, string> = {
  asc: "ascending",
  desc: "descending",
};

export const getSortEnumType = (model: PersimonModel) => {
  const getEnumSortItem = (
    attribute: string,
    direction: string,
    foreignAttribute?: string
  ) => {
    const displayedAttribute = foreignAttribute
      ? `${attribute}.${foreignAttribute}`
      : attribute;

    const extendedDirection = directionMap[direction];

    return {
      name: `${attribute}_${direction}`,
      description: `Sort ${model.name} results by ${displayedAttribute} in ${extendedDirection} order`,
    };
  };

  return enumType({
    name: pascalCase(`${model.name}_sort_enum`),
    description: `Possible values for sorting ${model.name} results`,
    members: [
      {
        name: "asc",
        description: getEnumSortItem(model.primaryKey, "asc").description,
      },
      {
        name: "desc",
        description: getEnumSortItem(model.primaryKey, "desc").description,
      },
      ...reduce(
        model.attributes,
        (memo, attribute) => [
          ...memo,
          getEnumSortItem(
            attribute.name,
            "asc",
            attribute.foreignModelPrimaryKey?.name
          ),
          getEnumSortItem(
            attribute.name,
            "desc",
            attribute.foreignModelPrimaryKey?.name
          ),
        ],
        []
      ),
    ],
  });
};

export const toPrismaOrderBy = (model: PersimonModel, sort: string[]) => {
  if (isEmpty(sort)) {
    return {
      [model.primaryKey]: "asc",
    };
  }

  return map(sort, (sortItem) => {
    let sortKey = model.primaryKey;
    let sortDir = "asc";

    if (includes(["asc", "desc"], sortItem)) {
      sortDir = sortItem;
    } else if (sortItem) {
      sortDir = last(sortItem.split("_"));
      sortKey = initial(sortItem.split("_")).join("_");

      const attribute = model.attributes[sortKey];

      if (attribute.type === "model") {
        sortKey = attribute.foreignFieldName;
      }
    }

    return { [sortKey]: sortDir.toLowerCase() };
  });
};
