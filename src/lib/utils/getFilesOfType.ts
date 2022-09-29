import { existsSync } from "fs";
import klawSync from "klaw-sync";
import { chain, endsWith, some } from "lodash";
import { basename } from "path";

export default function getFilesOfType<T = any>(
  dirs: string[],
  types: string[],
  filename?: string
) {
  return chain(dirs)
    .map((dir) =>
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
    .flatten()
    .map((file) => {
      try {
        const requiredFile = require(file.path);
        return requiredFile?.default || requiredFile;
      } catch (e) {
        console.error(`Error trying to load ${file.path}`);
        console.error(e);
        return;
      }
    })
    .flatten()
    .compact()
    .value() as T[];
}
