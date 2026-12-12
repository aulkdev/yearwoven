// Browser target of #export-input. Only Node can resolve local filesystem paths.
export function exportInput(file: string | Blob): ReadableStream<Uint8Array> {
  if (typeof file === 'string') throw new Error('Select an export file')
  return file.stream()
}
