import { readdirSync } from "fs";
import { resolve } from "path";
import { map, endsWith, compact } from "lodash";

import { Model } from "../classes/Model";
import type { IModel } from "../classes/Model";

export default (dir: string) => {
  const files = readdirSync(dir);

  return compact(
    map(files, (filename) => {
      if (!endsWith(filename, ".js")) {
        // TODO Error
        return;
      }

      try {
        const modelContent: IModel = require(resolve(dir, filename)).default;

        return new Model({
          ...modelContent,
          name: modelContent.name || filename.slice(0, -3),
        });
      } catch (e) {
        // TODO Error
        console.error(`ERROR EN ${filename}`);
        console.error(e);
        return;
      }
    })
  );
};
