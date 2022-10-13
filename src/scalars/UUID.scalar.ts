import { UUIDResolver } from "graphql-scalars";
import { inputObjectType } from "nexus";

import { Scalar } from "@/classes/Scalar";

const UUID_REGEXP =
  /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/;

export default new Scalar({
  persimonType: "uuid",

  // https://github.com/Urigo/graphql-scalars/blob/master/src/scalars/UUID.ts
  nexusType: UUIDResolver,

  nexusFilterType: inputObjectType({
    name: "UUIDFilterInput",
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

  openApiType: "string",

  sortable: true,

  fallback: "",

  example: "123e4567-e89b-12d3-a456-426614174000",

  validate(value) {
    return typeof value === "string" && UUID_REGEXP.test(value);
  },
});
