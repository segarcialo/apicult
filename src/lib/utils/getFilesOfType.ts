import klawSync from "klaw-sync";
import { chain, endsWith, first, flatten, map, some } from "lodash";
import { basename } from "path";

export default function getFilesOfType(
  dir: string | string[],
  type: string | string[],
  requireFiles: boolean = true
) {
  const dirs = flatten([dir]);
  const types = flatten([type]);

  return chain(dirs)
    .map((dir) =>
      klawSync(dir, {
        traverseAll: true,
        nodir: true,
        filter: ({ path }) => some(types, (t) => endsWith(path, `.${t}.js`)),
      })
    )
    .flatten()
    .map((file) => {
      try {
        return requireFiles ? require(file.path).default : file.path;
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
      klawSync(dir, {
        traverseAll: true,
        nodir: true,
        filter: ({ path }) => {
          return basename(path) === `${name}.blueprint.js`;
        },
      })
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
