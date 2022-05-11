import { build } from "esbuild";
import { copy, existsSync, removeSync } from "fs-extra";
import klawSync from "klaw-sync";
import { map } from "lodash";
import { extname, resolve as resolvePath } from "path";

import { getAliasesFromTsConfig, rewriteAliases } from "../../lib/utils/transpiler";

const { commonjs } = require("@hyrious/esbuild-plugin-commonjs");

const extensions = ["js", "cjs", "mjs", "ts", "cts", "mts"];
const extensionsRegExp = new RegExp(`^.(${extensions.join("|")})$`);

export interface TranspileParams {
  source?: string;
  dest?: string;
  verbose?: boolean;
}

export default async function transpile(
  params: TranspileParams = {}
): Promise<void> {
  const source = resolvePath(params?.source || "src");
  const dest = resolvePath(params?.dest || ".persimon/dist");
  const verbose = Boolean(params?.verbose);

  // check for aliases in the source code to pass them as build options to esbuild
  // for now, only aliases from tsconfig.json are supported
  const tsConfigFilePath = resolvePath("tsconfig.json");
  const aliases = getAliasesFromTsConfig({
    source,
    dest,
    verbose,
  });

  if (verbose) {
    console.debug(`Transpilation source: ${source}`);
    console.debug(`Transpilation destination: ${dest}`);
    console.debug(`Transpilation aliases:`);
    console.debug(aliases);
  }

  const entryPointFiles = klawSync(source, {
    traverseAll: true,
    nodir: true,
    filter: ({ path }) => extensionsRegExp.test(extname(path)),
  });

  const entryPoints = map(entryPointFiles, "path");

  // delete previous dest folder
  if (existsSync(dest)) {
    removeSync(dest);
  }

  // esbuild is not called with buildSync but build because it does not allow plugins on sync mode
  return new Promise((resolve, reject) => {
    build({
      entryPoints,
      outdir: dest,
      platform: "node",
      format: "cjs",
      plugins: [commonjs()],
      // No bundle! This is important, as bundle tries to resolve broken aliases
      bundle: false,
      allowOverwrite: true,
      color: true,
      ...(existsSync(tsConfigFilePath)
        ? {
            tsconfig: tsConfigFilePath,
          }
        : {}),
    })
      .then(() => {
        // Once transpilation is done, transpiled files' aliases aliases are rewritten
        // This is done first after transpilation because all dest folder is walked recursively
        // After copying static files, it would be more files to walk
        rewriteAliases({ source, dest, verbose, aliases, entryPoints });

        // After rewritting aliases, copy static files (non *.js or *.ts)
        copy(source, dest, {
          overwrite: true,
          // filter: () => extensionsRegExp.test(extname(path)),
          filter: (path) => !extensionsRegExp.test(extname(path)),
        }).then(() => resolve());
      })
      .catch((e: any) => {
        console.error("There was an error transpiling the source code.");
        console.error(e);
        return reject(e);
      });
  });
}
