import { Policy } from "apicult";

export default new Policy({
  name: "isAdmin",

  description: "Comprueba si el usuario es administrador",

  async resolve(parent, args, context) {
    return context.session?.user?.role === "admin";
  },
});
