import type { IModel } from "../classes/Model";

const models: IModel[] = [
  // Ticket
  {
    name: "Ticket",
    description: "Incidencias",
    primaryKey: "id",
    attributes: {
      id: {
        type: "number",
        description: "Identificador autogenerado de incidencia",
        required: true,
      },
      subject: {
        type: "string",
        description: "Asunto",
        required: true,
      },
      assignee: {
        model: "User",
        description: "Usuario asignado",
        required: true,
      },
    },
    blueprints: {
      findMany: true,
    },
  },

  // User
  {
    name: "User",
    primaryKey: "username",
    description: "Usuarios asignables",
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
    blueprints: {
      findMany: "usuarios",
      findOne: true,
    },
  },
];

export default models;
