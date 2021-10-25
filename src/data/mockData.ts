import { readdirSync } from "fs";
import { resolve as resolvePath } from "path";
import { endsWith, first } from "lodash";

const MODEL_DIR_PATH = "../api/models";

export default (prisma: any) => {
  const modelDir = resolvePath(__dirname, MODEL_DIR_PATH);
  const files = readdirSync(modelDir);

  return new Promise(async (resolve, reject) => {
    for (let i = 0; i < files.length; i++) {
      const filename = files[i];

      if (!endsWith(filename, ".mock.json")) {
        // TODO Error
        return;
      }

      try {
        const modelContent: any[] = require(resolvePath(modelDir, filename));
        const modelName = first(filename.split(".")).toLowerCase();

        console.log(
          `Inserting ${modelContent.length} mock entries for model ${modelName}.`
        );

        await prisma[modelName].createMany({
          skipDuplicates: true,
          data: modelContent,
        });
      } catch (e) {
        // TODO Error
        return reject(e);
      }
    }

    return resolve(true);
  });
};
