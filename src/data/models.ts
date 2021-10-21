import { readdirSync } from "fs";
import { resolve } from "path";
import { map, endsWith, compact } from "lodash";

import Model from "../classes/Model";
import type { IModel } from "../classes/Model";

const MODEL_DIR_PATH = "../../api/models";

export default () => {
  const modelDir = resolve(__dirname, MODEL_DIR_PATH);
  const files = readdirSync(modelDir);

  return compact(
    map(files, (filename) => {
      if (!endsWith(filename, ".ts") && !endsWith(filename, ".js")) {
        // TODO Error
        return;
      }

      try {
        const modelContent: IModel = require(resolve(
          modelDir,
          filename
        )).default;

        return new Model({
          ...modelContent,
          name: modelContent.name || filename.slice(0, -3),
        });
      } catch (e) {
        // TODO Error
        return;
      }
    })
  );
};
