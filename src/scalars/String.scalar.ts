import { inputObjectType } from "nexus";
import { PersimonScalar } from "../classes/Scalar";

export default new PersimonScalar({
  persimonType: "string",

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
      t.nullable.list.string("in", {
        description: "Checks if value is contained in a given string array",
      });
      t.nullable.list.string("notIn", {
        description: "Checks if value is not contained in a given string array",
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
    },
  }),

  prismaType: "String",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    in: "in",
    notIn: "in",
    contains: "contains",
    notContains: "contains",
    startsWith: "startsWith",
    notStartsWith: "startsWith",
    endsWith: "endsWith",
    notEndsWith: "endsWith",
  },

  sortable: true,

  fallback: "",

  prismaDefaultDecorator: (value: string) => {
    return `@default("${value}")`;
  },
});
