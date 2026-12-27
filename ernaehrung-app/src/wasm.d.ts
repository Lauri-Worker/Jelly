declare module '*.wasm' {
  /** Im Web liefert Metro die Adresse der Datei. */
  const url: string;
  export default url;
}
