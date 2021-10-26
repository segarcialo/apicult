export default {
  description: "Incidencias",

  primaryKey: "id",

  blueprints: {
    findMany: true,
    createOne: true,
    findOne: true,
  },

  attributes: {
    id: {
      type: "integer",
      description: "Identificador autogenerado de incidencia",
      required: true,
      autoIncrement: true,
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

    status: {
      type: "string",
      description: "Estado de la incidencia",
      allowNull: false,
      defaultsTo: "open",
      options: [
        {
          value: "open",
          description: "Incidencia en curso",
        },
        {
          value: "closed",
          description: "Incidencia solucionada",
        },
      ],
    },

    tags: {
      type: "string[]",
      description: "Listado de tags",
      allowNull: true,
    },
  },
};
