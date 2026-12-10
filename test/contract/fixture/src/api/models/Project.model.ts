import { Model } from "apicult";

/**
 * Modelo de prueba (no existe en apicult-backend) para cubrir piezas del
 * framework que el ejemplo no usa: borrado lógico, políticas por acción,
 * relaciones N:M, enums, JSON, arrays, BigInt, Float, UUID y fechas
 */
export default new Model({
  name: "Project",

  description: "Proyecto de prueba",

  policies: {
    create: ["isAuthenticated", "isAdmin"],
    read: true,
    update: ["isAuthenticated"],
    delete: ["isAdmin"],
  },

  primaryKey: "uuid",

  deleteMode: "soft",

  attributes: {
    uuid: { type: "uuid", description: "Identificador" },
    name: { type: "string", unique: true },
    status: {
      type: "string",
      options: [
        { value: "open", description: "Abierto" },
        { value: "closed", description: "Cerrado" },
      ],
      defaultValue: "open",
    },
    budget: { type: "float", required: false },
    hours: { type: "bigint", required: false },
    active: { type: "boolean", defaultValue: true },
    metadata: { type: "json", required: false },
    tags: { type: "string[]", defaultValue: [] },
    startsAt: { type: "datetime", required: false },
    createdAt: { type: "datetime", autoCreatedAt: true },
    updatedAt: { type: "datetime", autoUpdatedAt: true },
    members: { type: "model[]", model: "User" },
    zone: { type: "model", model: "Zone", required: false },
  },
});
