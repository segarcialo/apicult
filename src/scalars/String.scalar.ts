import { inputObjectType } from "nexus";

import { Scalar } from "@/classes/Scalar";

export default new Scalar({
  apicultType: "string",

  nexusType: "String",

  nexusFilterType: inputObjectType({
    name: "StringFilterInput",
    description: "Possible advanced filters for a String value",
    definition(t) {
      t.nullable.string("contains", {
        description: "Checks if value contains a given value",
      });
      t.nullable.string("notContains", {
        description: "Checks if value does not contain a given value",
      });
      t.nullable.string("equals", {
        description: "Checks if value equals a given value",
      });
      t.nullable.string("notEquals", {
        description: "Checks if value does not equal a given value",
      });
      t.nullable.string("startsWith", {
        description: "Checks if value starts with a given value",
      });
      t.nullable.string("notStartsWith", {
        description: "Checks if value does not start with a given value",
      });
      t.nullable.string("endsWith", {
        description: "Checks if value ends with a given value",
      });
      t.nullable.string("notEndsWith", {
        description: "Checks if value does not end with a given value",
      });
      t.nullable.list.string("in", {
        description: "Checks if value is contained in a given array",
      });
      t.nullable.list.string("notIn", {
        description: "Checks if value is not contained in a given array",
      });
      t.nullable.string("search", {
        description:
          "Checks if a value matches a given value using full text search",
      });
    },
  }),

  nexusFilterArrayType: inputObjectType({
    name: "StringArrayFilterInput",
    description: "Possible advanced filters for a String[] value",
    definition(t) {
      t.nullable.string("has", {
        description: "Checks if the array has a given value",
      });
      t.nullable.list.string("hasEvery", {
        description: "Checks if the array has all given values",
      });
      t.nullable.list.string("hasSome", {
        description: "Checks if the array has any of the given values",
      });
      t.nullable.list.string("equals", {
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

  prismaType: "String",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    contains: "contains",
    notContains: "contains",
    startsWith: "startsWith",
    notStartsWith: "startsWith",
    endsWith: "endsWith",
    notEndsWith: "endsWith",
    in: "in",
    notIn: "in",
    has: "has",
    hasEvery: "hasEvery",
    hasSome: "hasSome",
    isEmpty: "isEmpty",
    isSet: "isSet",
    search: "search",
  },

  openApiType: "string",

  sortable: true,

  fallback: "",

  example: "Apicult",

  getPrismaDefaultDecoratorValue: (value: string) => {
    // Add double quotes
    return `"${value}"`;
  },

  validate(value) {
    return typeof value === "string";
  },
});
