import { Model } from "apicult";

export default new Model({
  name: "Zone",

  description: "Zona a la que pertenece una incidencia",

  // policies: ["isAuthenticated"],
  policies: true,

  primaryKey: "id",

  attributes: {
    id: {
      type: "serial",
    },
    name: {
      type: "string",
    },
  },
});
