// dependencies
import { resolve } from "path";
import express from "express";
import { createServer } from "http";
import { PrismaClient } from "@prisma/client";
import { makeSchema } from "nexus";
import { map } from "lodash";

// classes
import { Model } from "./Model";
import { Scalar } from "./Scalar";

// getters
import staticTypes from "../graphQL/staticTypes";
import { modelsToGraphQL } from "../graphQL/transformTypes";
import generatePrismaSchema from "../prisma/generatePrismaSchema";

// types
import type { Server } from "http";
import { ApolloServer, ExpressContext } from "apollo-server-express";
import { ModelAttribute } from "./ModelAttribute";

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
  models: Model[] = Model.getModels(this.src);
  scalars: Scalar[] = Scalar.getScalars(this.src);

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

    ModelAttribute.createRelations(this.models);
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
