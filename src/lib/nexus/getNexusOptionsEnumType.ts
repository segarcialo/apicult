import { isEmpty, map } from "lodash";
import { enumType } from "nexus";

// types
import { ModelAttribute } from "@/classes/ModelAttribute";
import { StructAttribute } from "@/classes/StructAttribute";

// lib
import type { ControllerAttribute } from "@/classes/ControllerAttribute";

export default function getNexusOptionsEnumType(
  attribute: ModelAttribute | ControllerAttribute<"arg"> | StructAttribute
) {
  if (isEmpty(attribute.options) || !attribute.nexusEnumTypeName) {
    return undefined;
  }

  let parentName: string;

  if (attribute instanceof ModelAttribute) {
    parentName = attribute.model.name;
  } else if (attribute instanceof StructAttribute) {
    parentName = attribute._struct.name;
  } else {
    parentName = attribute.controller.name;
  }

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
