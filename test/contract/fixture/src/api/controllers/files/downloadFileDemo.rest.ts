import { fileDownloadHttpResponse, FileInterface, RestEndpoint } from "apicult";
import { resolve } from "path";

export interface UploadFileDemoArgs {
  file1: FileInterface;
}

export default new RestEndpoint({
  name: "downloadFileDemo",

  description: "Prueba de descarga de fichero",

  policies: ["isAuthenticated"],

  method: "get",

  url: "/download/example/file",

  async resolve() {
    const demoFilePath = resolve(__dirname, "demo.txt");

    return fileDownloadHttpResponse(demoFilePath, "demo_file.txt");
  },
});
