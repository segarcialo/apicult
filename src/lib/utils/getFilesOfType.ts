import chalk from "chalk";
import { compact, endsWith, filter, flatten, isEmpty, map, some } from "lodash";
import { existsSync } from "node:fs";
import { basename, relative } from "node:path";

import { log } from "@/classes/Apicult";
import { Log } from "@/classes/Log";
import { klawSync } from "@/lib/utils/klawSync";

const cachedFilesHashMap: Record<string, string[]> = {};

let index = 0;

export interface GetFilesOfTypeParams<T> {
  dirs: string[];
  types: string[];
  filenames?: string[];
  serializeName: (object: T & { __filePath: string }) => string;
}

export default function getFilesOfType<T = any>(
  params: GetFilesOfTypeParams<T>
) {
  const { dirs, types } = params;
  const filenames = params.filenames || [];

  index++;
  const typesPattern = types.length > 1 ? `(${types.join("|")})` : types[0];
  let filenamesPattern = "*";

  if (filenames.length === 1) {
    filenamesPattern = filenames[0];
  } else if (filenames.length > 1) {
    filenamesPattern = `(${filenames.join("|")})`;
  }

  const pattern = `${filenamesPattern}.${typesPattern}.js`;

  /**
   * Dirty thing to do here, I know
   * If log is not initialized yet, create a new one to log the first execution
   */
  const safeLog = log || new Log();

  // Print titles on second iteration, as first is to get triggers
  if (index === 2) {
    safeLog.trace(`Loaded Apicult entities from project:`);
  }

  /**
   * For each specified dir in `dirs`, cache all files for further readings
   * Do not use klawSync `filter` option to cache all files
   */
  const foundFiles = flatten(
    map(dirs, (dir) => {
      const cachedFiles = cachedFilesHashMap[dir];

      if (cachedFiles) {
        return cachedFiles;
      }

      const allFiles = existsSync(dir)
        ? klawSync(dir, {
            traverseAll: true,
            nodir: true,
          })
        : [];

      const sanitizedFilePaths = map(allFiles, (item) => item.path);
      cachedFilesHashMap[dir] = sanitizedFilePaths;

      return sanitizedFilePaths;
    })
  );

  const filteredFiles = filter(foundFiles, (path) => {
    return some(types, (t) => {
      if (isEmpty(filenames)) {
        return endsWith(basename(path), `.${t}.js`);
      }

      return some(
        filenames,
        (filename) => basename(path) === `${filename}.${t}.js`
      );
    });
  });

  const requiredFilePaths: string[] = [];

  const requiredFiles = compact(
    flatten(
      map(filteredFiles, (path) => {
        try {
          const requiredFile = require(path);
          const sanitizedRequiredFile = requiredFile?.default || requiredFile;

          // One single file can require multiple objects
          // One item to `requiredFilePaths` is pushed for every object
          if (Array.isArray(sanitizedRequiredFile)) {
            requiredFilePaths.push(...sanitizedRequiredFile.map(() => path));
          } else {
            requiredFilePaths.push(path);
          }

          return sanitizedRequiredFile;
        } catch (e) {
          log.error(`Error trying to load ${path}`);
          log.error(e);
          return;
        }
      })
    )
  ) as T[];

  const logFileCount = chalk.bold(
    `${requiredFiles.length} file${requiredFiles.length !== 1 ? "s" : ""}`
  );

  const logFilePattern = chalk.bold.underline(pattern);

  safeLog.trace(
    `\t${logFileCount} with pattern ${logFilePattern}${
      requiredFiles.length > 0 ? ":" : ""
    }`
  );

  requiredFiles.forEach((requiredFile, i) => {
    const filePath = requiredFilePaths[i];
    const serializedName = params.serializeName({
      ...requiredFile,
      __filePath: filePath,
    });

    const relativeFilePath = relative(dirs[0], filePath);

    safeLog.trace(
      `\t\t${serializedName} ${chalk.dim(`-> ${relativeFilePath}`)}`
    );
  });

  return requiredFiles;
}
