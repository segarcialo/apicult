interface FileUpload {
  filename: string;
  mimetype: string;
  encoding: string;
  createReadStream(): ReadableStream;
}

export async function saveFileUpload(upload: Promise<FileUpload>) {
  const file = await upload;

  console.log(file);
}
