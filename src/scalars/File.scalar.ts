import { GraphQLUpload } from "graphql-upload";

import { Model } from "@/classes/Model";
import { Scalar } from "@/classes/Scalar";

export default new Scalar({
  apicultType: "file",

  nexusType: GraphQLUpload as any,

  nexusOutputType: new Model({
    name: "File",
    primaryKey: "id",
    softDelete: false,
    policies: {
      create: false,
      read: false,
      update: false,
      delete: false,
    },
    attributes: {
      id: {
        type: "cuid",
      },
      filename: {
        type: "string",
      },
      extension: {
        type: "string",
      },
      mimetype: {
        type: "string",
      },
      encoding: {
        type: "string",
      },
      saved: {
        type: "boolean",
        defaultValue: false,
      },
      size: {
        type: "bigint",
        defaultValue: 0,
      },
      date: {
        type: "datetime",
        autoCreatedAt: true,
      },
    },
  }),

  prismaType: "File",

  openApiType: "string",

  sortable: false,

  fallback: "",

  example: "",
});
