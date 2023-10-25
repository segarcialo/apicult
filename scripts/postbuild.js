/**
 * Postbuild functions
 * - Replaces tsconfig aliases to real paths as ESBuild does not support alias transpilation
 * See https://github.com/evanw/esbuild/issues/2191
 *
 * Written in vanilla Javascript because ./scripts folder
 * does not get transpiled from Typescript and is called from
 * direct Yarn scripts
 */

const { resolve, extname, dirname, relative } = require("path");

const { each, isEmpty, startsWith } = require("lodash");
const { writeFileSync, readFileSync } = require("fs");
const { copySync } = require("fs-extra");

const extensions = ["js", "cjs", "mjs", "ts", "cts", "mts"];
const extensionsRegExp = new RegExp(`^.(${extensions.join("|")})$`);

const srcFolder = resolve(__dirname, "../src");
const distFolder = resolve(__dirname, "../dist");

const { klawSync } = require(resolve(distFolder, "lib/utils/klawSync.js"));

/**
 * Crawl through all dist files and replace all aliases to relative paths
 * ESBuild does not provide alias support for transpilation
 */
const entryPointFiles = klawSync(distFolder, {
  traverseAll: true,
  nodir: true,
  filter: ({ path }) => extensionsRegExp.test(extname(path)),
});

const regexp = /(@\/)([\w\_\-\/]+)/g;

each(entryPointFiles, (entryPointFile) => {
  const { path } = entryPointFile;

  const fileContent = readFileSync(path).toString();
  const aliasMatches = fileContent.match(regexp);

  if (isEmpty(aliasMatches)) {
    return;
  }

  let replacedContent = fileContent;

  each(aliasMatches, (match) => {
    const targetPath = resolve(distFolder, match.slice(2));
    let relativePath = relative(dirname(path), targetPath).replace(/\\/g, "/");

    if (!startsWith(relativePath, ".")) {
      relativePath = `./${relativePath}`;
    }

    replacedContent = replacedContent.replace(
      new RegExp(match, "g"),
      relativePath
    );
  });

  if (fileContent !== replacedContent) {
    writeFileSync(path, replacedContent);
    console.log(`Aliases replaced in ${path}`);
  } else {
    console.log(`Aliases not found in ${path}`);
  }
});

/**
 * Crawl through all src files and copy to dist all files
 * that are not Javascript or Typescript (do not match `extensions`)
 */
const staticFiles = klawSync(srcFolder, {
  traverseAll: true,
  nodir: true,
  filter: ({ path }) => !extensionsRegExp.test(extname(path)),
});

each(staticFiles, (file) => {
  const { path: sourcePath } = file;

  const relativePath = relative(srcFolder, sourcePath);
  const destinationPath = resolve(distFolder, relativePath);

  copySync(sourcePath, destinationPath, { recursive: true });

  console.log(`Copied static file ${sourcePath} to ${destinationPath}`);
});

/**
 * Copy `tsconfig.json` from root to dist
 */
const tsConfigSourceFile = resolve(__dirname, "../tsconfig.json");
const tsConfigDestinationFile = resolve(distFolder, "tsconfig.json");
copySync(tsConfigSourceFile, tsConfigDestinationFile);

console.log(
  `Copied static file ${tsConfigSourceFile} to ${tsConfigDestinationFile}`
);
