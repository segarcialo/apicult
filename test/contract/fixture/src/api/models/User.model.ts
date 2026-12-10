import { Model } from "apicult";

export interface User {
  username: string;
  password: string;
  name: string;
  email: string;
  jwt?: string | null;
  refreshToken?: string | null;
  role: "admin" | "operator";
  zones: number[];
}

export default new Model({
  name: "User",

  description: "Usuario de la aplicación",

  policies: ["isAuthenticated"],
  // policies: true,

  primaryKey: "username",

  attributes: {
    username: {
      type: "string",
      description: "Nombre de usuario",
      unique: true,
    },

    password: {
      type: "password",
      description: "Contraseña de acceso web",
      private: true,
    },

    name: {
      type: "string",
      description: "Nombre completo",
    },

    email: {
      type: "string",
      description: "Correo electrónico",
      unique: true,
    },

    jwt: {
      // Se guarda como "password" para que se encripte
      // Las salidas de controladores son de type: "jwt"
      type: "password",
      description: "JWT para autenticación mediante API",
      required: false,
    },

    refreshToken: {
      type: "password",
      description:
        "Refresh token para reautenticarse sin necesidad de credenciales cuando el JWT caduque",
      required: false,
    },

    refreshTokenExpiration: {
      type: "datetime",
      description: "Caducidad del refresh token",
      required: false,
    },

    role: {
      type: "string",
      description: "Perfil del usuario",
      options: [
        { value: "admin", description: "Superadministrador" },
        { value: "operator", description: "Técnico de zona" },
      ],
      defaultValue: "admin",
    },

    zones: {
      type: "integer[]",
      description:
        "Zonas a las que el usuario tiene acceso (sólo para técnicos de zona)",
      defaultValue: [1], // ["GENERAL"]
    },
  },

  async allowRecord(params) {
    return params.record.username === params.context.session?.user.username;
  },

  async isAllowRecordNeeded(params) {
    const { context } = params;

    return true;
  },
});
