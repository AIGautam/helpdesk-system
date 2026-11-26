const { EventEmitter } = require('events');

// Small wrapper around EventEmitter: a failing handler is logged and never
// crashes the process or fails the request that published the event.
function createEventBus(logger = console) {
  const emitter = new EventEmitter();
  const pending = new Set();

  return {
    subscribe(event, handler) {
      emitter.on(event, (payload) => {
        const task = Promise.resolve()
          .then(() => handler(payload, event))
          .catch((err) => logger.error(`Handler for ${event} failed: ${err.message}`))
          .finally(() => pending.delete(task));
        pending.add(task);
      });
    },
    publish(event, payload) {
      emitter.emit(event, payload);
    },
    // Wait for running handlers (used by tests and graceful shutdown)
    async drain() {
      await Promise.all([...pending]);
    },
  };
}

module.exports = { createEventBus };
