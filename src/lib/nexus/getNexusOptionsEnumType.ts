import { map } from "lodash";
import { enumType } from "nexus";

// lib
import pascalCase from "../utils/pascalCase";

// types
import type { ModelAttribute } from "../../classes/ModelAttribute";

export default (attribute: ModelAttribute) =>
  enumType({
    name: pascalCase(`${attribute.model.name}_${attribute.name}_enum`),
    description:
      attribute.description ||
      `Possible values for ${attribute.model.name}.${attribute.name}`,
    members: map(attribute.options, (option) => ({
      name: option.value,
      value: option.value,
      description: option.description,
    })),
  });
