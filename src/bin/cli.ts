#!/usr/bin/env ts-node-transpile-only

// dependencies
import rc from "rc";

// actions
import start from "./actions/start";

export interface PersimonRCConfig {
  src?: string;
}

// self-invoked function
(async (): Promise<void> => {
  const [action] = process.argv.slice(2);

  const safeAction = (action || "").trim().toLowerCase();

  switch (safeAction) {
    case "start":
      return start();

    default:
      throw new Error(`Acción ${safeAction} no válida.`);
  }
  // fse.copySync(path.resolve(__dirname, 'boilerplate'), path.resolve());

  // await require(resolve(__dirname, "../dist/start.js")).default();
})();
