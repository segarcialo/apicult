/**
 * Klaw-sync function to traverse all files.
 * Based on https://github.com/manidlou/node-klaw-sync/blob/master/klaw-sync.js
 */

import { readdirSync, Stats, statSync } from "node:fs";
import { resolve, sep } from "node:path";

export interface KlawSyncOptions {
  rootDepth?: number;
  depthLimit?: number;
  filter?(params: { path: string; stats: Stats }): boolean;
  nodir?: boolean;
  nofile?: boolean;
  traverseAll?: boolean;
}

export interface KlawSyncOutputItem {
  path: string;
  stats: Stats;
}

export function klawSync(
  dir: string,
  opts: KlawSyncOptions = {},
  output: KlawSyncOutputItem[] = []
) {
  dir = resolve(dir);

  if (!output) {
    if (opts.depthLimit > -1) {
      opts.rootDepth = dir.split(sep).length + 1;
    }
  }

  const paths = readdirSync(dir).map((p) => dir + sep + p);

  for (const pathItem of paths) {
    const stats = statSync(pathItem);
    const item: KlawSyncOutputItem = { path: pathItem, stats: stats };

    const isUnderDepthLimit =
      !opts.rootDepth ||
      pathItem.split(sep).length - opts.rootDepth < opts.depthLimit;

    const filterResult = opts.filter ? opts.filter(item) : true;

    const isDir = stats.isDirectory();

    const shouldAdd = filterResult && (isDir ? !opts.nodir : !opts.nofile);

    const shouldTraverse =
      isDir && isUnderDepthLimit && (opts.traverseAll || filterResult);

    if (shouldAdd) {
      output.push(item);
    }

    if (shouldTraverse) {
      output = klawSync(pathItem, opts, output);
    }
  }

  return output;
}
