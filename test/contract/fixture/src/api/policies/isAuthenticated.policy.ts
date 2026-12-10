import { Policy, unauthorizedGraphQLResponse } from "apicult";

export default new Policy({
  name: "isAuthenticated",

  description: "Comprueba si el usuario se ha autenticado en la aplicación",

  cache: "contextual",

  error: unauthorizedGraphQLResponse(),

  async resolve(parent, args, context) {
    const { username } = context.session?.user || {};

    if (!username) {
      return false;
    }

    const fetchedUser = await context.db.user.findUnique({
      where: { username },
    });

    return Boolean(fetchedUser);
  },
});
