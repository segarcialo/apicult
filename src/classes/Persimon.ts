// dependencies
import { resolve } from "path";
import express from "express";
import { createServer } from "http";
import { PrismaClient } from "@prisma/client";
import { makeSchema } from "nexus";
import { map, compact } from "lodash";

// getters
import staticTypes from "../graphQL/staticTypes";
import generateNexusTypes from "../graphQL/generateNexusTypes";
import generatePrismaSchema from "../prisma/generatePrismaSchema";
import scalars from "../scalars";

// types
import { PersimonModel } from "./Model";
import type { Scalar } from "./Scalar";
import type { Server } from "http";
import { ApolloServer, ExpressContext } from "apollo-server-express";
import { PersimonModelAttribute } from "./ModelAttribute";

// requires
const { ApolloServerPluginDrainHttpServer } = require("apollo-server-core");

export interface PersimonOptions {
  port?: number;
  src?: string;
}

export interface PersimonContext {
  db: PrismaClient;
}

const getAbsolutePath = (...relativePaths: string[]) =>
  resolve(...relativePaths);

export class Persimon {
  // config
  port = 2000;

  // paths
  src = getAbsolutePath(".persimon/dist");

  // models
  models: PersimonModel[] = PersimonModel.getModels(this.src);
  scalars: Record<string, Scalar> = scalars;

  // server
  httpServer: Server;
  graphQLServer: ApolloServer<ExpressContext>;
  prismaClient: PrismaClient;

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

    PersimonModelAttribute.defineAttributeRelations(this);
  }

  /**
   * @async
   * @name start
   *
   * Starts both Express and Apollo Server
   */
  async start(): Promise<void> {
    const app = express();
    this.httpServer = createServer(app);
    this.prismaClient = new PrismaClient();

    this.graphQLServer = new ApolloServer({
      schema: makeSchema({
        types: [
          ...compact(map(this.scalars, (s) => s.nexusTypeDef)),
          ...generateNexusTypes(this.models),
          ...staticTypes,
        ],

        outputs: {
          schema: getAbsolutePath(".persimon/schema.graphql"),
        },
      }),
      context: {
        db: this.prismaClient,
      },
      plugins: [
        ApolloServerPluginDrainHttpServer({ httpServer: this.httpServer }),
      ],
    });

    await this.graphQLServer.start();

    this.graphQLServer.applyMiddleware({ app });

    const port = this.port;

    await new Promise<void>((resolve) =>
      this.httpServer.listen({ port }, resolve)
    );

    console.log(
      `🍊 Server ready at http://localhost:${this.port}${this.graphQLServer.graphqlPath}`
    );
  }

  /**
   * @async
   * @name generatePrismaSchema
   *
   * Generates the Prisma Schema into `.persimon/schema.prisma`
   * This function needs to be called prior to starting the server, since a Prisma Schema needs
   * to be generated to `prisma generate` the schema and typedefs into `@prisma/client`.
   */
  async generatePrismaSchema(): Promise<void> {
    generatePrismaSchema(this);
  }
}
