// Jest 27 ignores package.json `exports`. When its resolution fails, fall back
// to Node's, which honours them: needed for subpaths that only exist there,
// such as `entities/decode` imported by htmlparser2 (sanitize-html).
module.exports = (request, options) => {
  try {
    return options.defaultResolver(request, options);
  } catch (error) {
    try {
      return require.resolve(request, { paths: [options.basedir] });
    } catch {
      throw error;
    }
  }
};
