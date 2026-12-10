import { FileInterface, Mutation } from "apicult";

export interface UploadFileDemoArgs {
  file1: FileInterface;
}

export interface UploadFileDemoOutput {
  content: string;
}

export default new Mutation<UploadFileDemoArgs, UploadFileDemoOutput>({
  name: "uploadFileDemo",

  description: "Prueba de subida de fichero",

  policies: ["isAuthenticated"],

  args: {
    file1: {
      type: "file",
      saveOnUpload: true,
      uploadDir: "uploads/demo",
    },
  },

  output: {
    content: {
      type: "string",
    },
  },

  async resolve(args, context) {
    // Se recoge el contenido del fichero
    const content = await args.file1.getContent();
    // Se borra el fichero
    // await args.file1.delete().catch((e) => console.error(e));

    return {
      content,
    };
  },
});
