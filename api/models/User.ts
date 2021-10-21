export default {
  description: "Usuarios asignables",

  primaryKey: "username",

  blueprints: {
    findMany: "usuarios",
    findOne: true,
  },

  attributes: {
    username: {
      type: "string",
      description: "Nombre de usuario",
      required: true,
    },
    name: {
      type: "string",
      description: "Nombre complet",
      allowNull: true,
    },
    email: {
      type: "string",
      description: "Correo electrónico",
      allowNull: true,
    },
  },
};
