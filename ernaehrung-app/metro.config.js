const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Der Barcode-Leser fürs Web wird als eigene Datei mitgeliefert.
if (!config.resolver.assetExts.includes('wasm')) config.resolver.assetExts.push('wasm');

module.exports = config;
