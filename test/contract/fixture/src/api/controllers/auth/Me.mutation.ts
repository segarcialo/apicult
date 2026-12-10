import { badRequestGraphQLResponse, Query } from "apicult";

import { SessionObject } from "@/api/structs/SessionObject.struct";
import getSessionObject from "@/helpers/getSessionObject";

export interface MeQueryArgs {}

export interface MeQueryOutput {
  session: SessionObject;
}

export default new Query<MeQueryArgs, MeQueryOutput>({
  name: "me",

  description: "Devuelve la sesión del usuario peticionario",

  policies: ["isAuthenticated"],

  output: {
    session: {
      type: "struct",
      struct: "SessionObject",
    },
  },

  async resolve(args, context) {
    const fetchedUser = await context.db.user.findUnique({
      where: {
        username: context.user.username as string,
      },
    });

    if (!fetchedUser) {
      throw badRequestGraphQLResponse();
    }

    return {
      session: getSessionObject(fetchedUser),
    };
  },
});
