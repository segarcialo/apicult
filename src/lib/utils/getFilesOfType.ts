import { existsSync } from "fs";
import klawSync from "klaw-sync";
import { chain, endsWith, first, flatten, map, some } from "lodash";
import { basename } from "path";

export default function getFilesOfType(
  dir: string | string[],
  type: string | string[]
) {
  const dirs = flatten([dir]);
  const types = flatten([type]);

  return chain(dirs)
    .map((dir) =>
      existsSync(dir)
        ? klawSync(dir, {
            traverseAll: true,
            nodir: true,
            filter: ({ path }) =>
              some(types, (t) => endsWith(path, `.${t}.js`)),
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
    .compact()
    .value();
}

export function getBlueprintResolver(dirs: string[], name: string) {
  const files = flatten(
    map(dirs, (dir) =>
      existsSync(dir)
        ? klawSync(dir, {
            traverseAll: true,
            nodir: true,
            filter: ({ path }) => {
              return basename(path) === `${name}.blueprint.js`;
            },
          })
        : []
    )
  );

  const file = first(files);

  if (!file) {
    return null;
  }

  try {
    return require(file.path).default;
  } catch (e) {
    console.error(`Error trying to load ${file.path}`);
    console.error(e);
    return;
  }
}
