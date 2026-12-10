import {
  badRequestGraphQLResponse,
  comparePassword,
  decodeJWT,
  encodeJWT,
  Mutation,
} from "apicult";

import { SessionObject } from "@/api/structs/SessionObject.struct";
import getSessionObject from "@/helpers/getSessionObject";
import { randomString } from "@/helpers/utils/random";

export interface AuthorizeMutationArgs {
  username: string;
  password: string;
}

export interface AuthorizeMutationOutput {
  jwt: string;
  session: SessionObject;
  expiration: Date;
}

export default new Mutation<AuthorizeMutationArgs, AuthorizeMutationOutput>({
  name: "authorize",

  description: "Hace login y devuelve un JWT y un objeto de sesión",

  policies: true,

  args: {
    username: {
      type: "string",
    },
    password: {
      type: "string",
    },
  },

  output: {
    jwt: {
      type: "jwt",
    },
    expiration: {
      type: "datetime",
      description: "Fecha de expiración del token actual",
    },
    session: {
      type: "struct",
      struct: "SessionObject",
    },
  },

  async resolve(args, context) {
    // Se recoge el usuario
    const fetchedUser = await context.db.user
      .findFirst({
        where: {
          username: args.username,
        },
      })
      .catch(console.error);

    // Si no existe usuario o la contraseña no coincide, unauthorized
    if (
      !fetchedUser ||
      !comparePassword(args.password, fetchedUser?.password)
    ) {
      throw badRequestGraphQLResponse();
    }

    // Si coincide todo, se crea un objeto de sesión
    const sessionObject = getSessionObject(fetchedUser);

    // Generamos un nuevo JWT y  un refresh token
    // Si no le pasamos nada a `encodeJWT`, la duración por defecto es de 1h
    const jwt = encodeJWT(sessionObject);
    const refreshToken = randomString();

    // Se recoge la expiración del propio JWT generado
    const decodedJwt = decodeJWT(jwt);

    // Expiración de JWT de 1h
    // Expiración de refresh token de 2h para dar margen
    const jwtExpiration = new Date((decodedJwt.exp || 0) * 1000);

    await context.db.user.update({
      where: {
        username: fetchedUser.username,
      },
      data: {
        jwt,
        refreshToken,
        refreshTokenExpiration: new Date(jwtExpiration.getTime() + 60 * 60 * 1000),
      },
    });

    return {
      jwt,
      expiration: jwtExpiration,
      session: sessionObject,
    };
  },
});
