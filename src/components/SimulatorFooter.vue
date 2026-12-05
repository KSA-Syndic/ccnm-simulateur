<script setup lang="ts">
import { ref } from 'vue';
import { CONVENTION_METALLURGIE_URL, EDITEUR, SIMULATOR_SHELL } from '../domain/ui/labels';
import PrivacyModal from './PrivacyModal.vue';

const privacyRef = ref<InstanceType<typeof PrivacyModal> | null>(null);

function openPrivacy() {
  privacyRef.value?.show();
}
</script>

<template>
  <footer class="simulator-footer">
    <div class="footer-line">
      <span class="footer-item">{{ SIMULATOR_SHELL.footerMainLine }}</span>
    </div>
    <div class="footer-line footer-line--secondary">
      <span class="footer-item footer-disclaimer">{{ SIMULATOR_SHELL.footerDisclaimer }}</span>
    </div>
    <div class="footer-line footer-links">
      <a
        class="footer-item footer-privacy-link"
        :href="CONVENTION_METALLURGIE_URL"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ SIMULATOR_SHELL.footerConventionTextsLinkLabel }}
      </a>
      <span class="footer-sep" aria-hidden="true" />
      <a
        class="footer-item footer-privacy-link"
        :href="EDITEUR.url"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ EDITEUR.nom }}
      </a>
      <span class="footer-sep" aria-hidden="true" />
      <button
        type="button"
        class="footer-item footer-privacy-link footer-privacy-btn"
        @click="openPrivacy"
      >
        {{ SIMULATOR_SHELL.privacyLinkLabel }}
      </button>
    </div>
    <PrivacyModal ref="privacyRef" />
  </footer>
</template>

<style scoped>
/* Footer */
.simulator-footer {
  padding: 20px 24px;
  background: var(--charte-color-neutral-100);
  text-align: center;
  font-size: 0.8rem;
  line-height: 1.4;
  color: var(--charte-color-text-muted);
  min-width: 0;
  overflow-wrap: break-word;
}

.simulator-footer .footer-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem 0.75rem;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.simulator-footer .footer-item {
  font-size: inherit;
  min-width: 0;
  max-width: 100%;
  overflow-wrap: break-word;
  word-wrap: break-word;
}

.simulator-footer .footer-disclaimer {
  font-style: italic;
  font-size: inherit;
}

.simulator-footer .footer-sep {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--charte-color-neutral-400);
  flex-shrink: 0;
}

.simulator-footer .footer-privacy-link {
  color: var(--charte-color-link);
  text-decoration: none;
  font-size: inherit;
}

.simulator-footer .footer-privacy-link:hover {
  color: var(--charte-color-link-hover);
  text-decoration: underline;
}

@media (max-width: 768px) {
  .simulator-footer {
    padding: 14px 12px;
    font-size: 0.75rem;
  }

  .simulator-footer .footer-line {
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.35rem 0.5rem;
    padding-inline: 0;
  }

  .simulator-footer .footer-line.footer-links {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    max-width: 100%;
  }

  .simulator-footer .footer-item {
    text-align: center;
    overflow-wrap: anywhere;
  }

  .simulator-footer .footer-line--secondary .footer-item {
    font-size: 0.85em;
  }
}

.footer-line--secondary {
  margin-top: 0.35rem;
}
.footer-disclaimer {
  font-size: 0.9em;
  color: var(--charte-color-text-muted);
}
.footer-links {
  margin-top: 0.75rem;
}
.footer-privacy-btn {
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  font: inherit;
}
</style>
