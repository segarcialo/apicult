import { makeSchema } from "nexus";
import { resolve } from "path";
import { map } from "lodash";
import { ApolloServer } from "apollo-server";
import { PrismaClient } from "@prisma/client";

import modelData from "./data/models";
import Model from "./classes/Model";

import { modelsToGraphQL } from "./graphQL/transformTypes";

const models = map(modelData, (model) => new Model(model));

const server = new ApolloServer({
  schema: makeSchema({
    types: modelsToGraphQL(models),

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
