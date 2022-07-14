import { GraphQLUpload } from "graphql-upload";

import { Model } from "../classes/Model";
import { Scalar } from "../classes/Scalar";

export default new Scalar({
  persimonType: "file",

  nexusType: GraphQLUpload,

  nexusOutputType: new Model({
    name: "File",
    primaryKey: "id",
    softDelete: false,
    crud: {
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
      mimetype: {
        type: "string",
      },
      encoding: {
        type: "string",
      },
      saved: {
        type: "boolean",
        defaultsTo: false,
      },
      size: {
        type: "bigint",
        defaultsTo: 0,
      },
      date: {
        type: "datetime",
        autoCreatedAt: true,
      },
    },
  }),

  prismaType: "File",

  sortable: false,

  fallback: "",
});
