import { enumType } from "nexus";
import { compact, reduce } from "lodash";
import pascalCase from "../utils/pascalCase";

import type { PersimonModel } from "../../classes/Model";
import type { PersimonModelAttribute } from "../../classes/ModelAttribute";

const directionMap: Record<string, string> = {
  asc: "ascending",
  desc: "descending",
};

export default (model: PersimonModel) => {
  const getEnumSortItem = (
    attribute: PersimonModelAttribute,
    direction: string
  ) => {
    if (attribute.private) {
      return;
    }

    const displayedAttribute =
      attribute.type === "model"
        ? `${model.name}.${attribute.name} (${attribute.foreignModelName}.${attribute.foreignModelPrimaryKey.name})`
        : `${model.name}.${attribute.name}`;

    const extendedDirection = directionMap[direction];

    return {
      name: `${attribute.name}_${direction}`,
      description: `Sort ${model.name} results by ${displayedAttribute} in ${extendedDirection} order`,
    };
  };

  return enumType({
    name: pascalCase(`${model.name}_sort_enum`),
    description: `Possible values for sorting ${model.name} results`,
    members: [
      {
        name: "asc",
        description: getEnumSortItem(model.attributes[model.primaryKey], "asc")
          .description,
      },
      {
        name: "desc",
        description: getEnumSortItem(model.attributes[model.primaryKey], "desc")
          .description,
      },
      ...reduce(
        model.attributes,
        (memo, attribute) =>
          compact([
            ...memo,
            getEnumSortItem(attribute, "asc"),
            getEnumSortItem(attribute, "desc"),
          ]),
        []
      ),
    ],
  });
};
