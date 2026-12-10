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

import { Apicult, log } from "@/classes/Apicult";
import { clearFilesOfTypeCache } from "@/lib/utils/getFilesOfType";

const requireJSON = require("json-easy-strip");

const { commonjs } = require("@hyrious/esbuild-plugin-commonjs");

const extensions = ["js", "cjs", "mjs", "ts", "cts", "mts"];
const extensionsRegExp = new RegExp(`^.(${extensions.join("|")})$`);

export default async function transpile(apicult: Apicult): Promise<void> {
  const { srcDir: source, distDir: destination, tsConfig } = apicult;

  // check for aliases in the source code to pass them as build options to esbuild
  // for now, only aliases from tsconfig.json are supported
  log.trace("Project code will be transpiled to commonjs targeting ES2016:");
  log.trace(`\t* Transpilation source: ${source}`);
  log.trace(`\t* Transpilation destination: ${destination}`);

  const aliases = getAliasesFromTsConfig(apicult);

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
      target: "ES2016",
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
        rewriteAliases({ apicult, aliases, entryPoints });

        // After rewritting aliases, copy static files (non *.js or *.ts)
        copy(source, destination, {
          overwrite: true,
          // filter: () => extensionsRegExp.test(extname(path)),
          filter: (path) => !extensionsRegExp.test(extname(path)),
        }).then(() => {
          // File lists cached before transpilation are outdated now
          clearFilesOfTypeCache();
          resolve();
        });
      })
      .catch((e: any) => {
        log.error("There was an error transpiling the source code.");
        log.error(e);
        return reject(e);
      });
  });
}

export function getAliasesFromTsConfig(apicult: Apicult) {
  const tsConfigFilePath = apicult.tsConfig;

  let aliases: Record<string, string> = {};

  if (existsSync(tsConfigFilePath)) {
    try {
      log.trace(`\t* Transpilation tsconfig.json: ${tsConfigFilePath}`);

      const tsConfigContent = requireJSON(tsConfigFilePath);

      log.trace(`Resolved path aliases for code transpilation:`);

      aliases = reduce(
        tsConfigContent?.compilerOptions?.paths || {},
        (memo, resolvedSourcePaths, aliasName) => {
          const resolvedSourcePath = resolve(
            first(flattenDeep([resolvedSourcePaths]))
          );

          const resolvedDestPath = resolvedSourcePath
            .replace(apicult.srcDir, apicult.distDir)
            .replace(new RegExp("\\\\", "g"), "/");

          const sanitizedDestPath = endsWith(resolvedDestPath, "*")
            ? resolvedDestPath.slice(0, -1)
            : resolvedDestPath;

          const sanitizedAliasName = endsWith(aliasName, "*")
            ? aliasName.slice(0, -1)
            : aliasName;

          log.trace(`\t* ${sanitizedAliasName} -> ${sanitizedDestPath}`);

          return {
            ...memo,
            [sanitizedAliasName]: sanitizedDestPath,
          };
        },
        {} as Record<string, string>
      );
    } catch (e: any) {
      log.error(
        "Error parsing tsConfig aliases. No aliases will be used during transpilation."
      );
      log.error(e);
      aliases = {};
    }
  }

  return aliases;
}

export interface RewriteAliasesParams {
  apicult: Apicult;
  aliases: Record<string, string>;
  entryPoints: string[];
}

export function rewriteAliases(params: RewriteAliasesParams) {
  each(params.entryPoints, (entryPoint) => {
    const path =
      resolve(entryPoint)
        .replace(params.apicult.srcDir, params.apicult.distDir)
        .replace(new RegExp("\\\\", "g"), "/")
        .slice(0, -1 * extname(entryPoint).length) + ".js";

    const fileContent = readFileSync(path).toString();
    let replacedContent = fileContent;

    each(params.aliases, (val, key) => {
      replacedContent = replacedContent.replace(new RegExp(key, "g"), val);
    });

    // Replace `__toESM(require("apicult"))` to just `require("apicult")
    replacedContent = replacedContent
      .replace(/__toESM\(require\("apicult"\)\)/gm, 'require("apicult")')
      // Replace `import_apicult.default` to `import_apicult`
      .replace(/import_apicult\.default/gm, "import_apicult");

    if (replacedContent !== fileContent) {
      writeFileSync(path, replacedContent);
    }
  });
}
