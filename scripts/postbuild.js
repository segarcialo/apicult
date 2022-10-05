/**
 * Postbuild functions
 * - Replace tsconfig aliases to real paths as ESBuild does not support this resolution
 * See https://github.com/evanw/esbuild/issues/2191
 *
 * Written in vanilla Javascript because ./scripts folder
 * does not get transpiled from Typescript and is called from
 * direct Yarn scripts
 */

const { resolve, extname, dirname, relative } = require("path");

const klawSync = require("klaw-sync");
const { map, each, isEmpty } = require("lodash");
const { reduce } = require("lodash");
const { endsWith } = require("lodash");
const { writeFileSync, readFileSync } = require("fs");

const extensions = ["js", "cjs", "mjs", "ts", "cts", "mts"];
const extensionsRegExp = new RegExp(`^.(${extensions.join("|")})$`);

const distFolder = resolve(__dirname, "../dist");

const aliases = {
  "@/": "persimon/dist/",
};

const alias = "@/";
const resolvedAlias = "persimon/dist/";

const entryPointFiles = klawSync(distFolder, {
  traverseAll: true,
  nodir: true,
  filter: ({ path }) => extensionsRegExp.test(extname(path)),
});

const regexp = /(@\/)([\w\_\-\/]+)/g;

each(entryPointFiles, (entryPointFile) => {
  const { path } = entryPointFile;

  // console.log(relative(distFolder, path));
  // console.log(relative(path, distFolder));

  const fileContent = readFileSync(path).toString();
  const aliasMatches = fileContent.match(regexp);

  if (isEmpty(aliasMatches)) {
    return;
  }

  let replacedContent = fileContent;

  each(aliasMatches, (match) => {
    const targetPath = resolve(distFolder, match.slice(2));
    const relativePath = relative(dirname(path), targetPath).replace(
      /\\/g,
      "/"
    );

    replacedContent = replacedContent.replace(
      new RegExp(match, "g"),
      relativePath
    );
  });

  writeFileSync(path, replacedContent);
});
