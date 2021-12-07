import { GraphQLUpload } from "graphql-upload";
import { PersimonScalar } from "../classes/Scalar";
import { PersimonModel } from "../classes/Model";

export default new PersimonScalar({
  persimonType: "file",

  nexusType: GraphQLUpload,

  nexusOutputType: new PersimonModel({
    name: "File",
    primaryKey: "id",
    crud: {
      create: false,
      read: false,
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

  // prismaSchema: `
  //   model File {
  //     id Int @id @default(autoincrement())
  //     mimetype String
  //     encoding String
  //   }
  // `,

  sortable: false,

  fallback: "",
});
