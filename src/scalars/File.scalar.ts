import { GraphQLUpload } from "graphql-upload";

import { Scalar } from "@/classes/Scalar";

export default new Scalar({
  apicultType: "file",

  nexusType: GraphQLUpload as any,

  prismaType: "File",

  openApiType: "string",

  sortable: false,

  fallback: "",

  example: "",
});
