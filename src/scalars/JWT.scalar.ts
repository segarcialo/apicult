import { JWTResolver } from "graphql-scalars";

import { Scalar } from "../classes/Scalar";

const JWT_REGEX = /^(?:[\w-]*\.){2}[\w-]*$/;

export default new Scalar({
  persimonType: "jwt",

  // https://github.com/Urigo/graphql-scalars/blob/master/src/scalars/BigInt.ts
  nexusType: JWTResolver,

  prismaType: "String",

  sortable: false,

  fallback: "",

  validate(value) {
    // Not really an in-depth typecheck but only a fast format check
    return typeof value === "string" && JWT_REGEX.test(value);
  },
});
