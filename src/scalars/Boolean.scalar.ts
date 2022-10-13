import { inputObjectType } from "nexus";

import { Scalar } from "@/classes/Scalar";

export default new Scalar({
  persimonType: "boolean",

  nexusType: "Boolean",

  nexusFilterType: inputObjectType({
    name: "BooleanFilterInput",
    description: "Possible advanced filters for a Boolean value",
    definition(t) {
      t.nullable.boolean("equals", {
        description: "Checks if value equals a given boolean",
      });
    },
  }),

  prismaType: "Boolean",

  prismaFilters: {
    equals: "equals",
  },

  openApiType: "boolean",

  sortable: true,

  fallback: false,

  example: true,

  validate(value) {
    return typeof value === "boolean";
  },

  parse(value) {
    if (value === "true") {
      return true;
    }

    if (value === "false") {
      return false;
    }

    return undefined;
  },
});
