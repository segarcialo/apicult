import { Model } from "apicult";

export default new Model({
  name: "TicketComment",

  description: "Comentario de incidencia",

  policies: ["isAuthenticated"],
  // policies: true,

  primaryKey: "id",

  attributes: {
    id: { type: "serial" },
    ticket: { type: "model", model: "Ticket" },
    author: { type: "model", model: "User" },
    text: { type: "string" },
    date: { type: "datetime", autoCreatedAt: true },
  },
});
