import { makeSchema } from "nexus";
import { resolve } from "path";
import { ApolloServer } from "apollo-server";
import { PrismaClient } from "@prisma/client";
import { map } from "lodash";

// import modelData from "./data/models";
import getModels from "./data/models";
import getScalars from "./data/scalars";
import staticTypes from "./graphQL/staticTypes";

import { modelsToGraphQL } from "./graphQL/transformTypes";

const models = getModels();
const scalars = getScalars();

const server = new ApolloServer({
  schema: makeSchema({
    types: [
      ...modelsToGraphQL(models, scalars),
      ...map(scalars, (s) => s.scalarType),
      ...staticTypes,
    ],

    outputs: {
      typegen: resolve(__dirname, "../.persimon/nexus-typegen.ts"),
      schema: resolve(__dirname, "../.persimon/schema.graphql"),
    },
  }),
  context: {
    db: new PrismaClient(),
  },
});

server.listen().then(({ url }) => {
  console.log(`🚀  Server ready at ${url}`);
});
