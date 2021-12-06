import { GraphQLUpload } from "graphql-upload";
import { objectType } from "nexus";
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
        type: "integer",
        autoIncrement: true,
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
      token: {
        type: "string",
        unique: true,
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
