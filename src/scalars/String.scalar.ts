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
        description: "Checks if value contains a given string",
      });
      t.nullable.string("notContains", {
        description: "Checks if value does not contain a given string",
      });
      t.nullable.string("equals", {
        description: "Checks if value equals a given string",
      });
      t.nullable.string("notEquals", {
        description: "Checks if value does not equal a given string",
      });
      t.nullable.string("startsWith", {
        description: "Checks if value starts with a given string",
      });
      t.nullable.string("notStartsWith", {
        description: "Checks if value does not start with a given string",
      });
      t.nullable.string("endsWith", {
        description: "Checks if value ends with a given string",
      });
      t.nullable.string("notEndsWith", {
        description: "Checks if value does not end with a given string",
      });
      t.nullable.list.string("in", {
        description: "Checks if value is contained in a given array",
      });
      t.nullable.list.string("notIn", {
        description: "Checks if value is not contained in a given array",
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
