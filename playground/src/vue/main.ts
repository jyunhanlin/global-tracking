import { createApp } from "vue";
import "../index.css";
import App from "./App.vue";

// No plugin and no build flag: the tracker finds the app by itself.
createApp(App).mount("#app");
