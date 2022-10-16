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
const { each, isEmpty, startsWith } = require("lodash");
const { writeFileSync, readFileSync } = require("fs");
const { copySync } = require("fs-extra");

const extensions = ["js", "cjs", "mjs", "ts", "cts", "mts"];
const extensionsRegExp = new RegExp(`^.(${extensions.join("|")})$`);

const distFolder = resolve(__dirname, "../dist");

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

  writeFileSync(path, replacedContent);
});

/**
 * Also copy some files to to dist:
 * - tsconfig.json
 * - boilerplates/html/index.html
 * - public folder
 */
const TS_CONFIG_FILE = resolve(__dirname, "../tsconfig.json");
copySync(TS_CONFIG_FILE, resolve(distFolder, "tsconfig.json"));

const LANDING_HTML_FILE = resolve(
  __dirname,
  "../src/boilerplates/html/index.html"
);
copySync(
  LANDING_HTML_FILE,
  resolve(distFolder, "boilerplates/html/index.html"),
  {
    recursive: true,
  }
);

const PUBLIC_DIR = resolve(__dirname, "../public");
copySync(PUBLIC_DIR, resolve(distFolder, "public"), {
  recursive: true,
});
