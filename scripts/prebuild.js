/**
 * Prebuild functions
 * - Deletes dist folder
 * - Resets .prisma/client directory
 *
 * Written in vanilla Javascript because ./scripts folder
 * does not get transpiled from Typescript and is called from
 * direct Yarn scripts
 */

const { resolve } = require("path");
const { existsSync, copySync } = require("fs-extra");
const rimraf = require("rimraf");

const ROOT_DIR = resolve(__dirname, "../");
const DIST_DIR = resolve(ROOT_DIR, "dist");

const PRISMA_BOILERPLATES_DIR = resolve(ROOT_DIR, "src/boilerplates/.prisma");
const PRISMA_NODE_MODULES_DIR = resolve(ROOT_DIR, "node_modules/.prisma");

if (existsSync(DIST_DIR)) {
  rimraf.sync(DIST_DIR);
}

copySync(PRISMA_BOILERPLATES_DIR, PRISMA_NODE_MODULES_DIR, {
  recursive: true,
});
