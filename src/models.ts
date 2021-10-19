export interface Attribute {
  type: string;
  description?: string;
  allowNull?: boolean;
  defaultsTo?: string | number;
  deprecated?: string;
  required?: boolean;
}

export interface Model {
  name: string;
  description?: string;
  attributes: Record<string, Attribute>;
}

const models: Model[] = [
  // Ticket
  {
    name: "Ticket",
    description: "Incidencias",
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
      Assigned_user: {
        type: "User",
        description: "Usuario asignado",
        required: true,
      },
    },
  },

  // User
  {
    name: "User",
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
        required: true,
      },
    },
  },
];

export default models;
