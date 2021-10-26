import getModels from "./data/models";
import getScalars from "./data/scalars";
import generatePrismaSchema from "./prisma/generateSchema";

const models = getModels();
const scalars = getScalars();

generatePrismaSchema(models, scalars);
