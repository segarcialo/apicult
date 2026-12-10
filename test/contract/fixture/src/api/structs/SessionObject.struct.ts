import { Struct } from "apicult";

import { User } from "@/api/models/User.model";

export interface SessionObject {
  // SessionUserObject
  user: Partial<User>;
  // SessionMetadataObject
  metadata: {
    environment: string;
  };
}

export default [
  /**
   * SessionObject global con `user` y `metadata`
   */
  new Struct({
    name: "SessionObject",

    description: "Objeto de sesión de usuario para frontend",

    attributes: {
      user: { type: "struct", struct: "SessionUserObject" },
      metadata: { type: "struct", struct: "SessionMetadataObject" },
    },
  }),

  /**
   * Parte `user` de SessionObject
   *
   * Se trata de un model: "User" pero si se devolviese un modelo entraría en error de permisos,
   * puesto que Authorize es `policies: true` pero devolvería un atributo con `policies: "isAuthenticated"`
   * y el usuario aún se ha podido autenticar porque está en ello
   */
  new Struct({
    name: "SessionUserObject",

    description: "Datos en key `user` de SessionObject",

    attributes: {
      username: { type: "string" },
      name: { type: "string" },
      email: { type: "string" },
      role: { type: "string" },
      zones: { type: "integer[]" },
    },
  }),

  /**
   * Parte `metadata` de SessionObject
   */
  new Struct({
    name: "SessionMetadataObject",

    description: "Datos en key `metadata` de SessionObject",

    attributes: {
      environment: { type: "string" },
      version: { type: "string" },
    },
  }),
];
