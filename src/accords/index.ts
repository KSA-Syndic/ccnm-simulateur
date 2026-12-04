/** Accords d'entreprise : chaque fichier de ce dossier exporte par défaut un `defineAgreement(…)`. */
import type { Agreement } from '@/domain/agreements/agreement';
import { registerAgreement } from '@/domain/agreements/registry';

const accords = import.meta.glob<Agreement>(['./*.ts', '!./index.ts'], {
  eager: true,
  import: 'default',
});

Object.values(accords).forEach(registerAgreement);
