declare module 'pdfmake' {
  interface Output {
    getBlob(): Promise<Blob>
    getStream(): Promise<unknown>
  }
  const pdfMake: {
    addFonts(fonts: Record<string, Record<'normal' | 'bold' | 'italics' | 'bolditalics', Uint8Array>>): void
    setUrlAccessPolicy(allow: (url: string) => boolean): void
    createPdf(definition: Record<string, unknown>): Output
  }
  export default pdfMake
}
