import { Log } from "apicult";

// Configuración de log de la aplicación de prueba: solo consola y nivel `warn`
// para que la salida de las pruebas de contrato sea legible
export default new Log({
  colors: false,
  intlLocale: "es-ES",
  transports: [
    {
      format: "plain",
      type: "console",
      level: "warn",
    },
  ],
});
