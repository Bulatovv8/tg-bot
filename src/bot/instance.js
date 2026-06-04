let botInstance = null;

function setBotInstance(bot) {
  botInstance = bot;
}

function getBotInstance() {
  return botInstance;
}

module.exports = { setBotInstance, getBotInstance };
