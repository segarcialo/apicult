import { makeSchema } from "nexus";
import { resolve } from "path";
import map from "lodash/map";
import { toType, toRootQuery } from "./transformTypes";

import models from "./models";
// type Query {
//   tickets: [Ticket!]!
//   ticket(id: Int): Ticket
//   users: [User!]!
// }

const schema = makeSchema({
  types: [...map(models, toType), toRootQuery(models)],
  outputs: {
    typegen: resolve(__dirname, "../.persimon/nexus-typegen.ts"),
    schema: resolve(__dirname, "../.persimon/schema.graphql"),
  },
});
