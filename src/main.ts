import { makeSchema } from "nexus";
import { resolve } from "path";
import { map, reduce } from "lodash";
import { toRootQuery } from "./graphQL/transformTypes";
import { toResolver } from "./graphQL/transformResolvers";

import models from "./data/models";
import Model from "./classes/Model";
// type Query {
//   tickets: [Ticket!]!
//   ticket(id: Int): Ticket
//   users: [User!]!
// }

const _models = map(models, (model) => new Model(model));

const resolvers = reduce(
  _models,
  (memo, model) => ({
    ...memo,
    [model.name]: toResolver(model),
  }),
  {}
);

const schema = makeSchema({
  types: [...map(_models, (model) => model.graphQLDef), toRootQuery(_models)],
  outputs: {
    typegen: resolve(__dirname, "../.persimon/nexus-typegen.ts"),
    schema: resolve(__dirname, "../.persimon/schema.graphql"),
  },
});

console.log(resolvers);
