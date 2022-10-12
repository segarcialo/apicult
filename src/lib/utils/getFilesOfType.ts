import { existsSync } from "fs";
import klawSync from "klaw-sync";
import { compact, each, endsWith, flatten, map, some } from "lodash";
import { basename } from "path";

import { Log } from "@/classes/Log";
import { log } from "@/classes/Persimon";

export default function getFilesOfType<T = any>(
  dirs: string[],
  types: string[],
  filename?: string
) {
  const patternTypes = types.length > 1 ? `(${types.join("|")})` : types[0];

  const pattern = `${filename || "*"}.${patternTypes}.js`;

  // Dirty thing to do here, I know
  // If log is not initialized yet, create a new one to log the first execution
  const safeLog = log || new Log();

  const foundFiles = flatten(
    map(dirs, (dir) =>
      existsSync(dir)
        ? klawSync(dir, {
            traverseAll: true,
            nodir: true,
            filter: ({ path }) =>
              some(types, (t) =>
                filename
                  ? basename(path) === `${filename}.${t}.js`
                  : endsWith(path, `.${t}.js`)
              ),
          })
        : []
    )
  );

  const requiredFiles = compact(
    flatten(
      map(foundFiles, (file) => {
        try {
          const requiredFile = require(file.path);
          return requiredFile?.default || requiredFile;
        } catch (e) {
          log.error(`Error trying to load ${file.path}`);
          log.error(e);
          return;
        }
      })
    )
  ) as T[];

  safeLog.debug(
    `Found ${
      requiredFiles.length
    } files with the pattern ${pattern} in ${dirs.join(", ")}`
  );

  return requiredFiles;
}
