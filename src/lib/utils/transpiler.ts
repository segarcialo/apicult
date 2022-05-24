import { existsSync, readFileSync, writeFileSync } from "fs";
import { each, endsWith, first, flattenDeep, reduce } from "lodash";
import { extname, resolve } from "path";

const requireJSON = require("json-easy-strip");

export interface TranspileUtilsParams {
  source: string;
  dest: string;
  verbose: boolean;
}

export function getAliasesFromTsConfig(params: TranspileUtilsParams) {
  const tsConfigFilePath = resolve("tsconfig.json");

  let aliases: Record<string, string> = {};

  if (existsSync(tsConfigFilePath)) {
    try {
      if (params.verbose) {
        console.debug(`Transpilation tsconfig.json: ${tsConfigFilePath}`);
      }
      const tsConfigContent = requireJSON(tsConfigFilePath);

      aliases = reduce(
        tsConfigContent?.compilerOptions?.paths || {},
        (memo, resolvedSourcePaths, aliasName) => {
          const resolvedSourcePath = resolve(
            first(flattenDeep([resolvedSourcePaths]))
          );

          const resolvedDestPath = resolvedSourcePath
            .replace(params.source, params.dest)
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
      console.error(
        "Error parsing tsConfig aliases. No aliases will be used during transpilation."
      );
      console.error(e);
      aliases = {};
    }
  }

  return aliases;
}

export interface RewriteAliasesParams extends TranspileUtilsParams {
  aliases: Record<string, string>;
  entryPoints: string[];
}

export function rewriteAliases(params: RewriteAliasesParams) {
  each(params.entryPoints, (entryPoint) => {
    const path =
      resolve(entryPoint)
        .replace(params.source, params.dest)
        .replace(new RegExp("\\\\", "g"), "/")
        .slice(0, -1 * extname(entryPoint).length) + ".js";

    const fileContent = readFileSync(path).toString();
    let replacedContent = fileContent;

    each(params.aliases, (val, key) => {
      replacedContent = replacedContent.replace(new RegExp(key, "g"), val);
    });

    // Replace `__toESM(require("persimon"))` to just `require("persimon")
    replacedContent = replacedContent
      .replace(/\_\_toESM\(require\(\"persimon\"\)\)/gm, 'require("persimon")')
      // Replace `import_persimon.default` to `import_persimon`
      .replace(/import\_persimon\.default/gm, "import_persimon");

    if (replacedContent !== fileContent) {
      writeFileSync(path, replacedContent);
    }
  });
}
