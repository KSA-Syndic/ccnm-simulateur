<script setup lang="ts">
import { computed, ref } from 'vue';
import { AppModal } from '../../components/ui';
import CelebrationOverlay from './CelebrationOverlay.vue';
import { useAgreementStore } from '../../stores/agreement';
import { POST_PDF_SYNDICAT } from '../../domain/ui/labels';
import {
  buildGmailComposeUrl,
  buildMailtoHref,
  buildOutlookComposeUrl,
} from '../../domain/pdf/syndicatMail';
import gmailIconUrl from '../../assets/mail/Gmail_icon_(2026).svg?url';
import outlookIconUrl from '../../assets/mail/Microsoft_Outlook_Icon_(2025–present).svg?url';

const step = ref<'syndicat' | 'celebration' | null>(null);

const agreementStore = useAgreementStore();

const accDoc = computed(() => agreementStore.activeAgreement);

const syndicatEmail = computed(() => (accDoc.value?.syndicatEmail ?? '').trim());

const syndicatDisplayName = computed(
  () => accDoc.value?.syndicatNom?.trim() || POST_PDF_SYNDICAT.syndicatDefaultName,
);

const hasSyndicatMail = computed(() => syndicatEmail.value.length > 0);

/** Liens de rédaction du courriel au syndicat (messagerie du poste, Gmail, Outlook). */
const liensCourriel = computed(() => {
  const { mailSubject, mailBody } = POST_PDF_SYNDICAT;
  return {
    mailto: buildMailtoHref(syndicatEmail.value, mailSubject, mailBody),
    gmail: buildGmailComposeUrl(syndicatEmail.value, mailSubject, mailBody),
    outlook: buildOutlookComposeUrl(syndicatEmail.value, mailSubject, mailBody),
  };
});

function showSyndicatPrompt() {
  if (hasSyndicatMail.value) {
    step.value = 'syndicat';
  } else {
    step.value = 'celebration';
  }
}

function close() {
  step.value = null;
}

function goCelebration() {
  step.value = 'celebration';
}

/** Laisser le navigateur traiter l’ouverture du lien avant de fermer le dialog (important sur mobile). */
function scheduleGoCelebration() {
  window.setTimeout(() => goCelebration(), 0);
}

function reopenSyndicat() {
  if (hasSyndicatMail.value) {
    step.value = 'syndicat';
  }
}

defineExpose({ showSyndicatPrompt });
</script>

<template>
  <AppModal
    :open="step === 'syndicat'"
    :title="POST_PDF_SYNDICAT.syndicatModalTitle"
    @close="goCelebration"
  >
    <div class="post-pdf-syndicat-modal">
      <p class="post-pdf-syndicat-lead">
        <strong>{{ syndicatDisplayName }}</strong
        >{{ POST_PDF_SYNDICAT.syndicatLeadAfterName }}
      </p>

      <section class="syndicat-compose" :aria-label="POST_PDF_SYNDICAT.syndicatComposeAria">
        <div class="syndicat-compose-toolbar" aria-hidden="true">
          <span class="syndicat-compose-dot" />
          <span class="syndicat-compose-dot" />
          <span class="syndicat-compose-dot" />
        </div>

        <div class="syndicat-compose-row">
          <span class="syndicat-compose-label">{{ POST_PDF_SYNDICAT.syndicatFieldTo }}</span>
          <a
            class="syndicat-compose-mailto"
            :href="liensCourriel.mailto"
            rel="noopener noreferrer"
            :aria-label="POST_PDF_SYNDICAT.syndicatAddressMailtoAria"
            @click="scheduleGoCelebration"
          >
            {{ syndicatEmail }}
          </a>
        </div>

        <div class="syndicat-compose-row">
          <span class="syndicat-compose-label">{{ POST_PDF_SYNDICAT.syndicatFieldSubject }}</span>
          <span
            class="syndicat-compose-value syndicat-compose-subject"
            :title="POST_PDF_SYNDICAT.mailSubject"
          >
            {{ POST_PDF_SYNDICAT.mailSubject }}
          </span>
        </div>

        <div class="syndicat-compose-attachments">
          <span class="syndicat-compose-label">{{
            POST_PDF_SYNDICAT.syndicatFieldAttachments
          }}</span>
          <ul class="syndicat-compose-pj-list">
            <li class="syndicat-compose-pj">
              <span
                class="syndicat-compose-pj-icon syndicat-compose-pj-icon--word"
                aria-hidden="true"
              >
                W
              </span>
              <span class="syndicat-compose-pj-name">{{ POST_PDF_SYNDICAT.syndicatPjWord }}</span>
            </li>
            <li class="syndicat-compose-pj">
              <span
                class="syndicat-compose-pj-icon syndicat-compose-pj-icon--pdf"
                aria-hidden="true"
              >
                PDF
              </span>
              <span class="syndicat-compose-pj-name">{{ POST_PDF_SYNDICAT.syndicatPjPdf }}</span>
            </li>
          </ul>
          <p class="syndicat-compose-pj-hint">
            {{ POST_PDF_SYNDICAT.syndicatPjHint }}
          </p>
        </div>

        <div class="syndicat-compose-actions">
          <p class="syndicat-compose-open-label">
            {{ POST_PDF_SYNDICAT.syndicatOpenWith }}
          </p>
          <div class="syndicat-webmail-buttons">
            <a
              class="syndicat-webmail-btn syndicat-webmail-btn--gmail"
              :href="liensCourriel.gmail"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="POST_PDF_SYNDICAT.gmailComposeAria"
              @click="scheduleGoCelebration"
            >
              <img
                class="syndicat-webmail-icon"
                :src="gmailIconUrl"
                alt=""
                width="24"
                height="24"
                decoding="async"
              />
              <span>{{ POST_PDF_SYNDICAT.gmailLinkLabel }}</span>
            </a>
            <a
              class="syndicat-webmail-btn syndicat-webmail-btn--outlook"
              :href="liensCourriel.outlook"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="POST_PDF_SYNDICAT.outlookComposeAria"
              @click="scheduleGoCelebration"
            >
              <img
                class="syndicat-webmail-icon"
                :src="outlookIconUrl"
                alt=""
                width="24"
                height="24"
                decoding="async"
              />
              <span>{{ POST_PDF_SYNDICAT.outlookLinkLabel }}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
    <template #footer>
      <button type="button" class="book-btn btn-secondary" @click="goCelebration">
        {{ POST_PDF_SYNDICAT.buttonDecline }}
      </button>
    </template>
  </AppModal>

  <CelebrationOverlay
    :open="step === 'celebration'"
    :title="POST_PDF_SYNDICAT.celebrationTitle"
    :body="POST_PDF_SYNDICAT.celebrationBody"
    :hint="POST_PDF_SYNDICAT.celebrationNote"
    :finish-label="POST_PDF_SYNDICAT.celebrationFinish"
    :show-reopen-syndicat="hasSyndicatMail"
    :reopen-syndicat-label="POST_PDF_SYNDICAT.celebrationReopenSyndicat"
    @close="close"
    @reopen-syndicat="reopenSyndicat"
  />
</template>

<style scoped>
.post-pdf-syndicat-modal {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.post-pdf-syndicat-lead {
  margin: 0 0 1.15rem;
  line-height: 1.55;
  font-size: 0.95rem;
  overflow-wrap: break-word;
  word-break: break-word;
}

.syndicat-compose {
  /* carte de la charte 1.3 : angles droits, ombre pleine décalée */
  margin-right: var(--charte-card-offset);
  margin-bottom: var(--charte-card-offset);
  border: var(--charte-border-width) solid var(--charte-color-card-border);
  border-radius: var(--charte-radius-card);
  background: var(--charte-color-card-background);
  box-shadow: var(--charte-shadow-card);
}

.syndicat-compose-toolbar {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.55rem 0.85rem;
  background: var(--charte-color-neutral-100);
  border-bottom: 1px solid var(--charte-color-neutral-200);
}

.syndicat-compose-dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  background: var(--charte-color-neutral-300);
}

.syndicat-compose-row {
  display: grid;
  grid-template-columns: 4.25rem 1fr;
  gap: 0.5rem 0.75rem;
  align-items: baseline;
  padding: 0.65rem 0.9rem;
  border-bottom: 1px solid var(--charte-color-neutral-100);
  font-size: 0.9rem;
}

.syndicat-compose-label {
  color: var(--charte-color-text-muted);
  font-weight: 600;
  font-size: 0.82rem;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.syndicat-compose-value {
  color: var(--charte-color-text);
  font-weight: 500;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.syndicat-compose-mailto {
  margin: 0;
  padding: 0;
  font-weight: inherit;
  font-size: inherit;
  font-family: inherit;
  line-height: inherit;
  color: var(--charte-color-link);
  text-decoration: underline;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.syndicat-compose-mailto:hover {
  color: var(--charte-color-link-hover);
  text-decoration: underline;
}

.syndicat-compose-mailto:focus-visible {
  outline: 2px solid var(--charte-color-link);
  outline-offset: 2px;
}

.syndicat-compose-subject {
  overflow-wrap: break-word;
  word-break: break-word;
  hyphens: auto;
}

@media (min-width: 480px) {
  .syndicat-compose-subject {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    word-break: normal;
    hyphens: none;
  }
}

.syndicat-compose-attachments {
  padding: 0.75rem 0.9rem;
  border-bottom: 1px solid var(--charte-color-neutral-100);
}

.syndicat-compose-attachments .syndicat-compose-label {
  display: block;
  margin-bottom: 0.55rem;
}

.syndicat-compose-pj-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.syndicat-compose-pj {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.45rem 0.55rem;
  background: var(--charte-color-neutral-50);
  border: 1px solid var(--charte-color-neutral-200);
  border-radius: 6px;
}

.syndicat-compose-pj-icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2rem;
  height: 1.65rem;
  padding: 0 0.25rem;
  border-radius: 4px;
  font-size: 0.65rem;
  font-weight: 700;
  color: #fff;
}

.syndicat-compose-pj-icon--word {
  background: #2b579a;
  font-size: 0.62rem;
  letter-spacing: -0.02em;
}

.syndicat-compose-pj-icon--pdf {
  background: #c0392b;
  font-size: 0.55rem;
  letter-spacing: -0.02em;
}

.syndicat-compose-pj-name {
  font-size: 0.88rem;
  font-weight: 500;
  color: var(--charte-color-text);
}

.syndicat-compose-pj-hint {
  margin: 0.5rem 0 0;
  font-size: 0.78rem;
  color: var(--charte-color-text-muted);
  line-height: 1.4;
  overflow-wrap: break-word;
  word-break: break-word;
}

.syndicat-compose-actions {
  padding: 0.85rem 0.9rem 1rem;
  background: var(--charte-color-neutral-50);
}

.syndicat-compose-open-label {
  margin: 0 0 0.6rem;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--charte-color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.syndicat-webmail-buttons {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem;
}

.syndicat-webmail-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.6rem 0.75rem;
  font-size: 0.9rem;
  font-weight: 600;
  font-family: inherit;
  color: var(--charte-color-button-secondary-text);
  background: var(--charte-color-button-secondary-background);
  border: var(--charte-border-width) solid var(--charte-color-button-secondary-border);
  border-radius: var(--charte-radius-button);
  cursor: pointer;
  text-decoration: none;
  box-sizing: border-box;
  touch-action: manipulation;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0.08);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    background 0.15s ease;
}

.syndicat-webmail-btn:hover {
  background: var(--charte-color-button-secondary-hover);
  border-color: var(--charte-color-button-secondary-border-hover);
}

.syndicat-webmail-icon {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  object-fit: contain;
  display: block;
}

@media (max-width: 520px) {
  .syndicat-webmail-buttons {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 420px) {
  .syndicat-compose-row {
    grid-template-columns: 1fr;
    gap: 0.35rem 0;
  }

  .syndicat-compose-label {
    margin-bottom: 0.1rem;
  }
}

@media (min-width: 421px) and (max-width: 480px) {
  .syndicat-compose-row {
    grid-template-columns: 3.5rem 1fr;
  }
}
</style>
