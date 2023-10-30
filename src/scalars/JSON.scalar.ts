import { GraphQLJSONObject } from "graphql-type-json";
import { isObject } from "lodash";

import { Scalar } from "@/classes/Scalar";
import { stringify } from "@/lib/utils/stringify";

export default new Scalar({
  apicultType: "json",

  nexusType: GraphQLJSONObject,

  prismaType: "Json",

  openApiType: "string",

  sortable: false,

  fallback: {},

  example: {
    hi: "there",
  },

  validate(value) {
    return isObject(value);
  },

  parse(value) {
    if (isObject(value)) {
      return value;
    }

    try {
      return JSON.parse(value);
    } catch {
      return undefined;
    }
  },

  serialize(value) {
    try {
      return stringify(value);
    } catch {
      return undefined;
    }
  },
});
