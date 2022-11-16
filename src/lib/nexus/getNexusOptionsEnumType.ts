import { isEmpty, map } from "lodash";
import { enumType } from "nexus";

// types
import { ModelAttribute } from "@/classes/ModelAttribute";

// lib

import type { ControllerAttribute } from "@/classes/ControllerAttribute";

export default function getNexusOptionsEnumType(
  attribute: ModelAttribute | ControllerAttribute<"arg">
) {
  if (isEmpty(attribute.options) || !attribute.nexusEnumTypeName) {
    return undefined;
  }

  const parentName =
    attribute instanceof ModelAttribute
      ? attribute.model.name
      : attribute.controller.name;

  return enumType({
    name: attribute.nexusEnumTypeName,
    description:
      attribute.description ||
      `Possible values for ${parentName}.${attribute.name}`,
    members: map(attribute.options, (option) => ({
      name: option.value,
      value: option.value,
      description: option.description,
    })),
  });
}
