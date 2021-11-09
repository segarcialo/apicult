import { enumType } from "nexus";
import { map } from "lodash";

// lib
import pascalCase from "../utils/pascalCase";

// types
import type { PersimonModelAttribute } from "../../classes/ModelAttribute";

export default (attribute: PersimonModelAttribute) =>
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
