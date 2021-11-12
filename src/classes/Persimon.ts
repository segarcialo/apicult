// dependencies
import { resolve } from "path";
import express from "express";
import { createServer } from "http";
import { PrismaClient } from "@prisma/client";
import { makeSchema } from "nexus";
import { map, flatten } from "lodash";
import { ApolloServer, ExpressContext } from "apollo-server-express";
import jwt from "express-jwt";

// lib
import { PersimonModel } from "./Model";
import { PersimonController } from "./Controller";
import { PersimonPolicy } from "./Policy";
import { PersimonError } from "./Error";
import generatePrismaSchema from "../lib/prisma/generatePrismaSchema";
import loadPrismaMockData from "../lib/prisma/loadPrismaMockData";
import scalars from "../scalars";

// types
import type { Express } from "express";
import type { PersimonScalar } from "./Scalar";
import type { Server } from "http";

// requires
const { ApolloServerPluginDrainHttpServer } = require("apollo-server-core");

export interface PersimonOptions {
  port: number;
  src: string;
  mock: boolean;
  jwtSecret?: string;
}

interface PersimonAuthenticatedUser {
  payload: any;
  iat: Number;
  exp: Number;
}

export interface PersimonContext {
  db: PrismaClient;
  req?: Express.Request;
  res?: Express.Response;
  user?: any;
}

const getAbsolutePath = (...relativePaths: string[]) =>
  resolve(...relativePaths);

export class Persimon {
  // config
  port = 2000;
  mock: boolean = false;

  // paths
  src = getAbsolutePath(".persimon/dist");

  // models
  models: PersimonModel[];
  controllers: PersimonController[];
  scalars: PersimonScalar[] = scalars;
  policies: PersimonPolicy[];

  // server
  app: Express = express();
  httpServer: Server;
  graphQLServer: ApolloServer<ExpressContext>;
  context: PersimonContext = {
    db: new PrismaClient(),
  };

  // jwt
  static jwtSecret = "persimon";

  /**
   * @name constructor
   *
   * Initializes a new Persimon instance
   */
  constructor(params?: PersimonOptions) {
    // TODO: Comprobar si todos los path existen

    if (params?.src) {
      this.src = getAbsolutePath(params.src);
    }

    if (params?.port) {
      this.port = params.port;
    }

    if (params.jwtSecret) {
      Persimon.jwtSecret = params.jwtSecret;
    }

    this.mock = Boolean(params?.mock);

    this.models = PersimonModel.getModels(this);
    this.policies = PersimonPolicy.getPolicies(this);
    this.controllers = PersimonController.getControllers(this);

    this.app.use(
      jwt({
        secret: Persimon.jwtSecret,
        algorithms: ["HS256"],
        credentialsRequired: false,
      }),
      (err: any, req: any, res: any, next: any) => {
        if (err?.code === "invalid_token") {
          return next();
        }
        return next(err);
      }
    );
  }

  /**
   * @async
   * @name start
   *
   * Starts both Express and Apollo Server
   */
  async start(): Promise<void> {
    this.httpServer = createServer(this.app);

    this.graphQLServer = new ApolloServer({
      schema: makeSchema({
        types: [
          ...PersimonError.getNexusTypeDefs(),
          ...flatten(map(this.scalars, (s) => s.getNexusTypeDefs())),
          ...flatten(map(this.models, (m) => m.getNexusTypeDefs())),
          ...flatten(map(this.controllers, (c) => c.getNexusTypeDefs())),
        ],

        outputs: {
          schema: getAbsolutePath(".persimon/graphql/schema.graphql"),
        },
      }),

      context: ({ req, res }) => {
        return {
          ...this.context,
          req,
          res,
          user: (req?.user as PersimonAuthenticatedUser)?.payload,
        };
      },

      plugins: [
        ApolloServerPluginDrainHttpServer({ httpServer: this.httpServer }),
      ],

      // introspection: isDevelopment,
      // playground: isDevelopment,
    });

    await this.graphQLServer.start();

    this.graphQLServer.applyMiddleware({
      app: this.app,
      // cors: corsConfiguration,
      // path: "/path/to/graphql/api"
    });

    const port = this.port;

    await new Promise<void>((resolve) =>
      this.httpServer.listen({ port }, resolve)
    );

    console.log(
      `🍊 Server ready at http://localhost:${this.port}${this.graphQLServer.graphqlPath}`
    );

    if (this.mock) {
      await loadPrismaMockData(this);
    }
  }

  /**
   * @async
   * @name generatePrismaSchema
   *
   * Generates the Prisma Schema into `.persimon/schema.prisma`
   * This function needs to be called prior to starting the server, since a Prisma Schema needs
   * to be generated to `prisma generate` the schema and typedefs into `@prisma/client`.
   */
  async generatePrismaSchema() {
    generatePrismaSchema(this);
  }
}
