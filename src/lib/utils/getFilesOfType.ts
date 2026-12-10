import { existsSync } from "fs";
import klawSync from "klaw-sync";
import { compact, endsWith, filter, flatten, isEmpty, map, some } from "lodash";
import { basename } from "path";

import { log } from "@/classes/Apicult";
import { Log } from "@/classes/Log";

const cachedFilesHashMap: Record<string, string[]> = {};

/**
 * Files that could not be `require`d. Loading goes on without them
 * (previous behaviour), but Apicult reports them after initialization
 */
const loadErrors: { path: string; error: any }[] = [];

let index = 0;

/**
 * Forget cached file lists. Must be called after transpiling:
 * file lists are cached on first read, and `Log.init` reads `distDir`
 * before transpilation. Without clearing, a first start with an empty
 * `distDir` loads no models, controllers or policies at all, and later
 * starts use the file list of the previous run
 */
export function clearFilesOfTypeCache() {
  Object.keys(cachedFilesHashMap).forEach((dir) => {
    delete cachedFilesHashMap[dir];
  });
}

export function getFilesOfTypeLoadErrors() {
  return [...loadErrors];
}

export default function getFilesOfType<T = any>(
  dirs: string[],
  types: string[],
  filenames: string[] = []
) {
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
    safeLog.trace(`Loaded entity files from ${dirs.join(", ")}:`);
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

  const requiredFiles = compact(
    flatten(
      map(filteredFiles, (path) => {
        try {
          const requiredFile = require(path);
          return requiredFile?.default || requiredFile;
        } catch (e) {
          loadErrors.push({ path, error: e });
          log.error(`Error trying to load ${path}`);
          log.error(e);
          return;
        }
      })
    )
  ) as T[];

  safeLog.trace(`\t* ${requiredFiles.length} files with pattern ${pattern}`);

  return requiredFiles;
}
