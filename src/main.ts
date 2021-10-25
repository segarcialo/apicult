import { makeSchema } from "nexus";
import { resolve } from "path";
import { ApolloServer } from "apollo-server";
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
  const prisma = new PrismaClient();

  // Volcado inicial de mock data
  // await initializeMockData(prisma);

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
  });

  server.listen().then(({ url }) => {
    console.log(`🚀  Server ready at ${url}`);
  });
})();
