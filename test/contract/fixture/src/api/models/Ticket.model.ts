import { Model } from "apicult";

import { User } from "@/api/models/User.model";

export interface Ticket {
  id: number;
  subject: string;
  author: User;
}

export default new Model({
  name: "Ticket",

  description: "Ticket abierto por un usuario",

  policies: ["isAuthenticated"],
  // policies: true,

  primaryKey: "id",

  attributes: {
    id: {
      type: "serial",
      description: "ID autogenerado",
      unique: true,
    },

    subject: {
      type: "string",
      description: "Asunto del ticket",
    },

    author: {
      type: "model",
      model: "User",
    },

    zone: {
      type: "model",
      model: "Zone",
      defaultValue: 1,
    },
  },
});
