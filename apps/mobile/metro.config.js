/* global require, module, __dirname */
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// Metro watches the workspace; backend/Next builds replace directories while it scans.
const existing = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  /[/\\]apps[/\\](api|web)[/\\].*/,
];
module.exports = config;
