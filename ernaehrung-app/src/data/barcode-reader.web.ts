import { prepareZXingModule } from 'barcode-detector';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm';

/** Lädt den Leser von der eigenen Adresse. Ohne das käme er von einem fremden Server. */
export const prepareBarcodeReader = () => {
  prepareZXingModule({ overrides: { locateFile: () => wasmUrl } });
};
