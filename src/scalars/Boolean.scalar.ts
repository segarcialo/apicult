import { inputObjectType } from "nexus";

import { Scalar } from "@/classes/Scalar";

export default new Scalar({
  apicultType: "boolean",

  nexusType: "Boolean",

  nexusFilterType: inputObjectType({
    name: "BooleanFilterInput",
    description: "Possible advanced filters for a Boolean value",
    definition(t) {
      t.nullable.boolean("equals", {
        description: "Checks if value equals a given value",
      });
      t.nullable.boolean("notEquals", {
        description: "Checks if value does not equal a given value",
      });
    },
  }),

  nexusFilterArrayType: inputObjectType({
    name: "BooleanArrayFilterInput",
    description: "Possible advanced filters for a Boolean[] value",
    definition(t) {
      t.nullable.boolean("has", {
        description: "Checks if the array has a given value",
      });
      t.nullable.list.boolean("hasEvery", {
        description: "Checks if the array has all given values",
      });
      t.nullable.list.boolean("hasSome", {
        description: "Checks if the array has any of the given values",
      });
      t.nullable.list.boolean("equals", {
        description: "Checks if the array is exactly as the given array",
      });
      t.nullable.boolean("isEmpty", {
        description: "Checks if the array is empty",
      });
      t.nullable.boolean("isSet", {
        description: "Checks if the array is not a `undefined` or `null`",
      });
    },
  }),

  prismaType: "Boolean",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    has: "has",
    hasEvery: "hasEvery",
    hasSome: "hasSome",
    isEmpty: "isEmpty",
    isSet: "isSet",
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
