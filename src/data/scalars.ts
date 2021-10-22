import { readdirSync } from "fs";
import { resolve } from "path";
import { map, endsWith, compact } from "lodash";

import Scalar from "../classes/Scalar";
import type { IScalar } from "../classes/Scalar";

const SCALAR_DIR_PATH = "../../api/scalars";

export default () => {
  const scalarsDir = resolve(__dirname, SCALAR_DIR_PATH);
  const files = readdirSync(scalarsDir);

  return compact(
    map(files, (filename) => {
      if (!endsWith(filename, ".ts") && !endsWith(filename, ".js")) {
        // TODO Error
        return;
      }

      try {
        const scalarContent: IScalar = require(resolve(
          scalarsDir,
          filename
        )).default;

        return new Scalar({
          ...scalarContent,
          name: scalarContent.name || filename.slice(0, -3),
        });
      } catch (e) {
        // TODO Error
        return;
      }
    })
  );
};
