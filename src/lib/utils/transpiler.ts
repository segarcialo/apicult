import { build } from "esbuild";
import {
  copy,
  existsSync,
  readFileSync,
  removeSync,
  writeFileSync,
} from "fs-extra";
import klawSync from "klaw-sync";
import { each, endsWith, first, flattenDeep, map, reduce } from "lodash";
import { extname, resolve } from "path";

import { Persimon } from "@/classes/Persimon";

const requireJSON = require("json-easy-strip");

const { commonjs } = require("@hyrious/esbuild-plugin-commonjs");

const extensions = ["js", "cjs", "mjs", "ts", "cts", "mts"];
const extensionsRegExp = new RegExp(`^.(${extensions.join("|")})$`);

export default async function transpile(persimon: Persimon): Promise<void> {
  const { srcDir: source, distDir: destination, verbose, tsConfig } = persimon;

  // check for aliases in the source code to pass them as build options to esbuild
  // for now, only aliases from tsconfig.json are supported
  const aliases = getAliasesFromTsConfig(persimon);

  if (verbose) {
    Persimon.log.debug(`Transpilation source: ${source}`);
    Persimon.log.debug(`Transpilation destination: ${destination}`);
    Persimon.log.debug(`Transpilation aliases:`);
    Persimon.log.debug(aliases);
  }

  const entryPointFiles = klawSync(source, {
    traverseAll: true,
    nodir: true,
    filter: ({ path }) => extensionsRegExp.test(extname(path)),
  });

  const entryPoints = map(entryPointFiles, "path");

  // delete previous dest folder
  if (existsSync(destination)) {
    removeSync(destination);
  }

  // esbuild is not called with buildSync but build because it does not allow plugins on sync mode
  return new Promise((resolve, reject) => {
    build({
      entryPoints,
      outbase: source,
      outdir: destination,
      platform: "node",
      format: "cjs",
      plugins: [commonjs()],
      // No bundle! This is important, as bundle tries to resolve broken aliases
      bundle: false,
      allowOverwrite: true,
      color: true,
      ...(existsSync(tsConfig)
        ? {
            tsconfig: tsConfig,
          }
        : {}),
    })
      .then(() => {
        // Once transpilation is done, transpiled files' aliases aliases are rewritten
        // This is done first after transpilation because all dest folder is walked recursively
        // After copying static files, it would be more files to walk
        rewriteAliases({ persimon, aliases, entryPoints });

        // After rewritting aliases, copy static files (non *.js or *.ts)
        copy(source, destination, {
          overwrite: true,
          // filter: () => extensionsRegExp.test(extname(path)),
          filter: (path) => !extensionsRegExp.test(extname(path)),
        }).then(() => resolve());
      })
      .catch((e: any) => {
        Persimon.log.error("There was an error transpiling the source code.");
        Persimon.log.error(e);
        return reject(e);
      });
  });
}

export function getAliasesFromTsConfig(persimon: Persimon) {
  const tsConfigFilePath = persimon.tsConfig;

  let aliases: Record<string, string> = {};

  if (existsSync(tsConfigFilePath)) {
    try {
      if (persimon.verbose) {
        Persimon.log.debug(`Transpilation tsconfig.json: ${tsConfigFilePath}`);
      }
      const tsConfigContent = requireJSON(tsConfigFilePath);

      aliases = reduce(
        tsConfigContent?.compilerOptions?.paths || {},
        (memo, resolvedSourcePaths, aliasName) => {
          const resolvedSourcePath = resolve(
            first(flattenDeep([resolvedSourcePaths]))
          );

          const resolvedDestPath = resolvedSourcePath
            .replace(persimon.srcDir, persimon.distDir)
            .replace(new RegExp("\\\\", "g"), "/");

          const sanitizedDestPath = endsWith(resolvedDestPath, "*")
            ? resolvedDestPath.slice(0, -1)
            : resolvedDestPath;

          const sanitizedAliasName = endsWith(aliasName, "*")
            ? aliasName.slice(0, -1)
            : aliasName;

          return {
            ...memo,
            [sanitizedAliasName]: sanitizedDestPath,
          };
        },
        {} as Record<string, string>
      );
    } catch (e: any) {
      Persimon.log.error(
        "Error parsing tsConfig aliases. No aliases will be used during transpilation."
      );
      Persimon.log.error(e);
      aliases = {};
    }
  }

  return aliases;
}

export interface RewriteAliasesParams {
  persimon: Persimon;
  aliases: Record<string, string>;
  entryPoints: string[];
}

export function rewriteAliases(params: RewriteAliasesParams) {
  each(params.entryPoints, (entryPoint) => {
    const path =
      resolve(entryPoint)
        .replace(params.persimon.srcDir, params.persimon.distDir)
        .replace(new RegExp("\\\\", "g"), "/")
        .slice(0, -1 * extname(entryPoint).length) + ".js";

    const fileContent = readFileSync(path).toString();
    let replacedContent = fileContent;

    each(params.aliases, (val, key) => {
      replacedContent = replacedContent.replace(new RegExp(key, "g"), val);
    });

    // Replace `__toESM(require("persimon"))` to just `require("persimon")
    replacedContent = replacedContent
      .replace(/__toESM\(require\("persimon"\)\)/gm, 'require("persimon")')
      // Replace `import_persimon.default` to `import_persimon`
      .replace(/import_persimon\.default/gm, "import_persimon");

    if (replacedContent !== fileContent) {
      writeFileSync(path, replacedContent);
    }
  });
}
