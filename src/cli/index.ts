#!/usr/bin/env ts-node-transpile-only

// dependencies
import minimist from "minimist";

// actions
import start from "./actions/start";
import prisma from "./actions/prisma";

// self-invoked function
(async (): Promise<void> => {
  const args = process.argv.slice(2);
  const parsedArgs = minimist(args);

  const safeAction = (args[0] || "").trim().toLowerCase();

  const params = {
    verbose: Boolean(parsedArgs.verbose),
    args: args.slice(1),
    mock: Boolean(parsedArgs?.mock),
    fast: Boolean(parsedArgs?.fast),
  };

  switch (safeAction) {
    case "start":
      return start(params);

    case "prisma":
      return prisma(params);

    default:
      // TODO Menú de HELP
      throw new Error(`Acción ${safeAction} no válida.`);
  }
  // fse.copySync(path.resolve(__dirname, 'boilerplate'), path.resolve());

  // await require(resolve(__dirname, "../dist/start.js")).default();
})();
