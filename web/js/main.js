// 本物のブラウザーの機能を集めて、ゲームを始める。
import { startApp } from "./app.js";
import { fetchParts } from "./runtime.js";

startApp(document.documentElement, {
  fetchParts: () => fetchParts(new URL(".", import.meta.url)),
  // localStorage は、参照しただけでエラーになることがあるので、使うときに参照する
  storage: {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
  },
  clock: {
    setTimeout: (run, ms) => window.setTimeout(run, ms),
    clearTimeout: (id) => window.clearTimeout(id),
  },
  random: Math.random,
});
