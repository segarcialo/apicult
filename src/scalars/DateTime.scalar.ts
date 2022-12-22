import { Kind } from "graphql/language";
import { inputObjectType, scalarType } from "nexus";

import { Scalar } from "@/classes/Scalar";

const ISO_STRING_REGEX = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z/;

export default new Scalar({
  apicultType: "datetime",

  nexusType: scalarType({
    name: "DateTime",

    description: "Date custom scalar type",

    parseValue(value: any) {
      return new Date(value || null);
    },

    serialize(value: any) {
      return value.toISOString();
    },

    parseLiteral(ast: any) {
      if (ast.kind !== Kind.STRING) {
        return null;
      }

      return new Date(ast.value);
    },
  }),

  nexusFilterType: inputObjectType({
    name: "DateTimeFilterInput",
    description: "Possible advanced filters for a DateTime value",
    definition(t) {
      t.nullable.field({
        name: "equals",
        type: "DateTime",
        description: "Checks if a datetime equals a given value",
      });

      t.nullable.field({
        name: "notEquals",
        type: "DateTime",
        description: "Checks if a datetime equals a given value",
      });

      t.nullable.field({
        name: "before",
        type: "DateTime",
        description: "Checks if a datetime is before a given value",
      });

      t.nullable.field({
        name: "after",
        type: "DateTime",
        description: "Checks if a datetime is after a given value",
      });

      t.nullable.field({
        name: "beforeOrEqual",
        type: "DateTime",
        description: "Checks if a datetime is before or equals a given value",
      });

      t.nullable.field({
        name: "afterOrEqual",
        type: "DateTime",
        description: "Checks if a datetime is after or equals a given value",
      });
    },
  }),

  nexusFilterArrayType: inputObjectType({
    name: "DateTimeArrayFilterInput",
    description: "Possible advanced filters for a DateTime[] value",
    definition(t) {
      t.nullable.field({
        name: "has",
        type: "DateTime",
        description: "Checks if the array has a given value",
      });
      t.nullable.list.field({
        name: "hasEvery",
        type: "DateTime",
        description: "Checks if the array has all given values",
      });
      t.nullable.list.field({
        name: "hasSome",
        type: "DateTime",
        description: "Checks if the array has any of the given values",
      });
      t.nullable.list.field({
        name: "equals",
        type: "DateTime",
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

  prismaType: "DateTime",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    before: "lt",
    after: "gt",
    beforeOrEqual: "lte",
    afterOrEqual: "gte",
    has: "has",
    hasEvery: "hasEvery",
    hasSome: "hasSome",
    isEmpty: "isEmpty",
    isSet: "isSet",
  },

  openApiType: "string",

  openApiFormat: "date-time", // ISOString

  sortable: true,

  fallback: "",

  example: new Date().toISOString(),

  validate(value) {
    // Value can be a Date
    if (value instanceof Date) {
      return value.toString() !== "Invalid Date";
    }

    // If not a Date, value has to be an ISOString too
    if (typeof value !== "string" || !ISO_STRING_REGEX.test(value)) {
      return false;
    }

    // If an ISOString, create a Date from it and check if valid
    return new Date(value).toString() !== "Invalid Date";
  },

  parse(value: any) {
    if (value instanceof Date) {
      try {
        return value.toISOString();
      } catch {
        return this.fallback;
      }
    }

    return value;
  },
});
