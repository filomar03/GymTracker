// Metro configuration for expo-sqlite web support (wasm + SharedArrayBuffer).
// See: node_modules/expo-sqlite/skills/expo-sqlite/references/web-and-config.md
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Allow Metro to bundle .wasm files used by expo-sqlite on web.
if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

// Development server needs COEP/COOP headers so the browser exposes
// SharedArrayBuffer. Serve the same headers on production web hosting
// (or via the expo-router plugin "headers" option on EAS Hosting).
const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhancedMiddleware = enhanceMiddleware
    ? enhanceMiddleware(middleware, metroServer)
    : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return enhancedMiddleware(req, res, next);
  };
};

module.exports = config;
