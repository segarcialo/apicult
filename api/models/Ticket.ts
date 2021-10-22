export default {
  description: "Incidencias",

  primaryKey: "id",

  blueprints: {
    findMany: true,
  },

  attributes: {
    id: {
      type: "integer",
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
    creationDate: {
      type: "DateTime",
      description: "Fecha de apertura",
      autoCreatedAt: true,
    },
  },
};
