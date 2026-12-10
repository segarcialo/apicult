import { Cron } from "apicult";

export default new Cron({
  name: "cleanup",

  description: "Tarea programada de prueba (no se arranca en las pruebas)",

  schedule: "0 3 * * *",

  disabled: true,

  async resolve(context) {
    return;
  },
});
