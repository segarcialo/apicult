#!/usr/bin/env ts-node-transpile-only

// actions
import start from "./actions/start";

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
