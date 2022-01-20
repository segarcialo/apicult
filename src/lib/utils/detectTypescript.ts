/**
 * Script to detect if a folder has any .ts file
 */

import klawSync from "klaw-sync";
import { extname } from "path";
import { isEmpty } from "lodash";

export default function getFilesOfType(dir: string) {
  const foundTypescriptFiles = klawSync(dir, {
    traverseAll: true,
    nodir: true,
    filter: ({ path }) => extname(path) === `.ts`,
  });

  return !isEmpty(foundTypescriptFiles);
}
