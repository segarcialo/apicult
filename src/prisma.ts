import { map } from "lodash";

import modelData from "./data/models";
import Model from "./classes/Model";
import generatePrismaSchema from "./prisma/generateSchema";

const models = map(modelData, (model) => new Model(model));

generatePrismaSchema(models);
