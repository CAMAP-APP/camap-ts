/**
 * Let the browser save a file received as base64 (e.g. a PDF returned by a GraphQL query)
 */
export const downloadBase64File = (fileName: string, contentBase64: string, mimeType: string): void => {
  const binary = window.atob(contentBase64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // let the browser start the download before releasing the blob
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
};
