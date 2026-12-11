// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require("expo/metro-config");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Required for pnpm symlinked packages in monorepos
config.resolver.unstable_enableSymlinks = true;

module.exports = config;
