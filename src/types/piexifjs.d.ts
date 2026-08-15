declare module 'piexifjs' {
  interface Piexif {
    remove(jpegDataUrl: string): string;
    load(jpegDataUrl: string): Record<string, unknown>;
    dump(exifObj: Record<string, unknown>): string;
    insert(exifStr: string, jpegDataUrl: string): string;
  }
  const piexif: Piexif;
  export default piexif;
}
