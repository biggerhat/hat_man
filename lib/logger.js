function ts() {
	return new Date().toISOString();
}

module.exports = {
	info: (msg, ...args) => console.log(`[${ts()}] [INFO]`, msg, ...args),
	warn: (msg, ...args) => console.warn(`[${ts()}] [WARN]`, msg, ...args),
	error: (msg, ...args) => console.error(`[${ts()}] [ERROR]`, msg, ...args),
};
