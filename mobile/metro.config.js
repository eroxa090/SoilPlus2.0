const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// The site's lib/ is shared (readings, crops, irrigation). Its packages are not:
// everything the app imports has to come from mobile/node_modules.
config.watchFolders = [path.resolve(__dirname, "../lib")];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

module.exports = config;
