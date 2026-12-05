import { createApp } from 'vue';
import { createPinia } from 'pinia';
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate';
import App from './App.vue';
import '@ksa-syndic/charte/css';
import '@ksa-syndic/charte/css/base.css';
import './assets/styles/tooltips.css';
import './assets/styles/main.css';
import './accords';
import { useAgreementStore } from './stores/agreement';

const app = createApp(App);

const pinia = createPinia();
pinia.use(piniaPluginPersistedstate);

app.use(pinia);
useAgreementStore().bootstrapFromUrl();

app.config.errorHandler = (err, _instance, info) => {
  console.error('[Global Error]', err, info);
};

app.mount('#app');
