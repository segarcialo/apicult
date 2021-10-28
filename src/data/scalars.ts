import { readdirSync, existsSync } from "fs";
import { resolve } from "path";
import { map, endsWith, compact } from "lodash";

import { Scalar } from "../classes/Scalar";
import type { IScalar } from "../classes/Scalar";

const parseScalars = (dir: string) => {
  if (!existsSync(dir)) {
    return [];
  }

  const files = readdirSync(dir);

  return compact(
    map(files, (filename) => {
      if (!endsWith(filename, ".js")) {
        // TODO Error
        return;
      }

      try {
        const scalarContent: IScalar = require(resolve(dir, filename)).default;

        return new Scalar({
          ...scalarContent,
          name: scalarContent.name || filename.slice(0, -3),
        });
      } catch (e) {
        // TODO Error
        console.error(e);
        return;
      }
    })
  );
};

export default (dir: string) => [
  ...parseScalars(resolve(__dirname, "../static/scalars")),
  ...parseScalars(dir),
];
