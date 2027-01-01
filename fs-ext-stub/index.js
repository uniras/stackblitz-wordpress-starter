exports.constants = {};
exports.flock = (...a) => a.at(-1)(null);
exports.flockSync = () => 0;
exports.fcntl = (...a) => a.at(-1)(null, 0);
exports.fcntlSync = () => 0;
exports.lockFileEx = (...a) => a.at(-1)(null);
exports.lockFileExSync = () => 0;
exports.unlockFileEx = (...a) => a.at(-1)(null);
exports.unlockFileExSync = () => 0;
