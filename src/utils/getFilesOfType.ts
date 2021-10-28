import klawSync from "klaw-sync";
import { endsWith, chain } from "lodash";

export default function getFilesOfType(dirs: string[], type: string) {
  return chain(dirs)
    .map((dir) =>
      klawSync(dir, {
        traverseAll: true,
        nodir: true,
        filter: ({ path }) => {
          return endsWith(path, `.${type}.js`);
        },
      })
    )
    .flatten()
    .map((file) => file.path)
    .value();
}
