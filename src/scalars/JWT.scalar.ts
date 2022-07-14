import { JWTResolver } from "graphql-scalars";

import { Scalar } from "../classes/Scalar";

export default new Scalar({
  persimonType: "jwt",

  // https://github.com/Urigo/graphql-scalars/blob/master/src/scalars/BigInt.ts
  nexusType: JWTResolver,

  prismaType: "String",

  sortable: false,

  fallback: "",
});
