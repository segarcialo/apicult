// dependencies
import { resolve } from "path";
import { existsSync } from "fs";
import { config as loadEnv } from "dotenv";
import express from "express";
import { createServer } from "http";
import { PrismaClient } from "@prisma/client";
import { makeSchema } from "nexus";
import { map } from "lodash";

// classes
import type { Model } from "./Model";
import type { Scalar } from "./Scalar";

// getters
import getModels from "../data/models";
import getScalars from "../data/scalars";
import staticTypes from "../graphQL/staticTypes";
import { modelsToGraphQL } from "../graphQL/transformTypes";
import generatePrismaSchema from "../prisma/generateSchema";

// types
import type { Server } from "http";
import { ApolloServer, ExpressContext } from "apollo-server-express";

// requires
const { ApolloServerPluginDrainHttpServer } = require("apollo-server-core");

export interface PersimonOptions {
  port?: number;
  src?: string;
  srcModels?: string;
  configFile?: string;
}

const getAbsolutePath = (...relativePaths: string[]) =>
  resolve(...relativePaths);

export class Persimon {
  // config
  port = 2000;

  // paths
  src = getAbsolutePath(".persimon/dist");
  configFile = getAbsolutePath(".persimonrc");

  // models
  models: Model[] = getModels(getAbsolutePath(this.src, "models"));
  scalars: Scalar[] = getScalars(getAbsolutePath(this.src, "scalars"));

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
    loadEnv();
    // TODO: Comprobar si todos los path existen

    if (params?.configFile) {
      this.configFile = getAbsolutePath(params.configFile);
    }

    if (params?.port) {
      this.port = params.port;
    }
  }

  /**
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
          ...modelsToGraphQL(this.models, this.scalars),
          ...map(this.scalars, (s) => s.scalarType),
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
