import { makeSchema } from "nexus";
import { resolve } from "path";
import { ApolloServer } from "apollo-server-express";
import { ApolloServerPluginDrainHttpServer } from "apollo-server-core";
import express from "express";
import http from "http";
import { PrismaClient } from "@prisma/client";
import { map } from "lodash";
import { config as loadEnv } from "dotenv";

// import modelData from "./data/models";
import getModels from "./data/models";
import getScalars from "./data/scalars";
import staticTypes from "./graphQL/staticTypes";
// import initializeMockData from "./data/mockData";

import { modelsToGraphQL } from "./graphQL/transformTypes";

// mock data
const ticketMockData = require("./api/models/Ticket.mock.json");
const userMockData = require("./api/models/User.mock.json");

loadEnv();

const models = getModels();
const scalars = getScalars();

(async () => {
  const app = express();
  const httpServer = http.createServer(app);
  const prisma = new PrismaClient();

  await prisma.user.createMany({
    data: userMockData,
    skipDuplicates: true,
  });
  await prisma.ticket.createMany({
    data: ticketMockData,
    skipDuplicates: true,
  });

  const server = new ApolloServer({
    schema: makeSchema({
      types: [
        ...modelsToGraphQL(models, scalars),
        ...map(scalars, (s) => s.scalarType),
        ...staticTypes,
      ],

      outputs: {
        schema: resolve(__dirname, "../.persimon/schema.graphql"),
      },
    }),
    context: {
      db: prisma,
    },
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
  });

  await server.start();
  server.applyMiddleware({ app });

  const port = process.env.PORT || 4000;

  await new Promise<void>((resolve) => httpServer.listen({ port }, resolve));
  console.log(
    `🚀 Server ready at http://localhost:${port}${server.graphqlPath}`
  );
})();
