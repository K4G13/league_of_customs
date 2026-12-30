const createDb = require('../db');
const createServer = require('../server');

let handlerPromise;

async function getHandler() {
  if (!handlerPromise) {
    handlerPromise = createDb().then(db => createServer(db));
  }
  return handlerPromise;
}

module.exports = async function (req, res) {
  const handler = await getHandler();
  return handler(req, res);
};
