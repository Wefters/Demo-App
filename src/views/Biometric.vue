<template>
  <ModulePage
    icon="Fingerprint"
    title="Biometric Authentication"
    desc="@wefterjs/biometric v0.0.1"
    info="Hardware-backed biometric verification supporting Touch ID, Face ID, Optic ID, and Android BiometricPrompt with PIN fallback."
  >
    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">
          Hardware Status
        </h3>
        <button
          @click="checkAvailability"
          class="flex items-center gap-1.5 px-3 py-1.5 bg-accent-subtle hover:bg-accent/20 text-accent text-xs font-semibold rounded-xl transition-colors cursor-pointer"
        >
          <Icons name="RefreshCw" :size="14" />
          <span>Check Status</span>
        </button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div
          class="p-3 bg-surface-raised border border-border-subtle rounded-xl flex flex-col gap-1"
        >
          <span class="text-[11px] text-text-tertiary">Hardware Available</span>
          <span
            class="text-sm font-bold"
            :class="availability?.available ? 'text-success' : 'text-danger-text'"
          >
            {{
              availability ? (availability.available ? 'AVAILABLE' : 'UNAVAILABLE') : 'CHECKING...'
            }}
          </span>
        </div>
        <div
          class="p-3 bg-surface-raised border border-border-subtle rounded-xl flex flex-col gap-1"
        >
          <span class="text-[11px] text-text-tertiary">Biometry Type</span>
          <span class="text-sm font-bold text-accent font-mono uppercase">
            {{ availability?.biometryType || 'UNKNOWN' }}
          </span>
        </div>
      </div>

      <div
        v-if="availability?.message"
        class="p-3 bg-warning-bg border border-warning-border rounded-xl text-warning-text text-xs"
      >
        {{ availability.message }} (Code: {{ availability.code }})
      </div>

      <label class="flex items-center gap-2 text-xs text-text-secondary pt-1 cursor-pointer">
        <input
          type="checkbox"
          v-model="allowDeviceCredentialCheck"
          @change="checkAvailability"
          class="rounded accent-accent"
        />
        <span>Allow Device PIN/Password Fallback in Availability Check</span>
      </label>

      <label class="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
        <input
          type="checkbox"
          v-model="strongOnlyCheck"
          @change="checkAvailability"
          class="rounded accent-accent"
        />
        <span>Strong Biometrics Only (needed for secrets, ignores the PIN fallback)</span>
      </label>
    </div>

    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-4">
      <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">
        Authentication Options
      </h3>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-text-secondary">Prompt Title</label>
          <input
            v-model="authOptions.title"
            type="text"
            placeholder="e.g. Authenticate to Proceed"
            class="px-3 py-2 bg-surface-raised border border-border-subtle rounded-xl text-xs text-text-primary focus:outline-none focus:border-accent"
          />
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-text-secondary">Prompt Subtitle</label>
          <input
            v-model="authOptions.subtitle"
            type="text"
            placeholder="e.g. Confirm identity with fingerprint or Face ID"
            class="px-3 py-2 bg-surface-raised border border-border-subtle rounded-xl text-xs text-text-primary focus:outline-none focus:border-accent"
          />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-text-secondary">Cancel Button Label</label>
            <input
              v-model="authOptions.cancelText"
              type="text"
              placeholder="Cancel"
              class="px-3 py-2 bg-surface-raised border border-border-subtle rounded-xl text-xs text-text-primary focus:outline-none focus:border-accent"
            />
          </div>

          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-text-secondary">Timeout (ms)</label>
            <input
              v-model.number="authOptions.timeoutMs"
              type="number"
              placeholder="30000"
              class="px-3 py-2 bg-surface-raised border border-border-subtle rounded-xl text-xs text-text-primary focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        <label class="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            v-model="authOptions.allowDeviceCredential"
            class="rounded accent-accent"
          />
          <span>Allow Device Passcode / PIN Fallback</span>
        </label>

        <button
          @click="triggerAuth"
          :disabled="loading"
          class="w-full py-3 bg-accent hover:bg-accent-bright text-white font-bold text-sm rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Icons name="Fingerprint" :size="18" />
          <span>{{ loading ? 'Authenticating...' : 'Trigger Biometric Auth' }}</span>
        </button>
      </div>
    </div>

    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-4">
      <div class="flex items-center gap-2">
        <div
          class="w-8 h-8 flex items-center justify-center bg-accent-subtle text-accent rounded-lg shrink-0"
        >
          <Icons name="LockKeyhole" :size="18" />
        </div>
        <div>
          <h3 class="text-sm font-bold text-text-primary m-0">Biometric Secret</h3>
          <p class="text-xs text-text-tertiary m-0">
            Stored encrypted. The device's secure hardware releases it only after a biometric check.
          </p>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <label for="secret-key" class="text-xs font-medium text-text-secondary">Key</label>
          <input
            id="secret-key"
            v-model="secretForm.key"
            type="text"
            class="px-3 py-2 bg-surface-raised border border-border-subtle rounded-xl text-xs text-text-primary focus:outline-none focus:border-accent font-mono"
          />
        </div>

        <div class="flex flex-col gap-1">
          <label for="secret-value" class="text-xs font-medium text-text-secondary">Value</label>
          <input
            id="secret-value"
            v-model="secretForm.value"
            type="text"
            class="px-3 py-2 bg-surface-raised border border-border-subtle rounded-xl text-xs text-text-primary focus:outline-none focus:border-accent font-mono"
          />
        </div>

        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="action in secretActions"
            :key="action.label"
            @click="action.run"
            :disabled="loading"
            class="py-2.5 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            :class="action.style"
          >
            <Icons :name="action.icon" :size="16" />
            <span>{{ action.label }}</span>
          </button>
        </div>

        <div
          v-if="secretResult"
          role="status"
          class="p-3 bg-surface-raised border border-border-subtle rounded-xl text-xs text-text-primary break-all"
        >
          {{ secretResult }}
        </div>

        <p class="text-xs text-text-tertiary m-0 leading-relaxed">
          To see SECRET_INVALIDATED: store a secret, add a fingerprint or face in the system
          settings, then read it.
        </p>
      </div>
    </div>

    <ShowcaseConsole :logs="logs" @clear="logs = []" />
  </ModulePage>
</template>

<script setup lang="ts">
/**
 * Demo of `@wefterjs/biometric`: checks what authentication the device supports and runs the system
 * prompt with configurable text and fallback. Also stores a secret that only a biometric check releases.
 */

import { ref, reactive, onMounted } from 'vue'
import { Biometric, type BiometricAvailability } from '@wefterjs/biometric'
import ModulePage from '@/components/common/ModulePage.vue'
import ShowcaseConsole, { type LogItem } from '@/components/showcase/ShowcaseConsole.vue'
import Icons from '@/components/common/Icons.vue'

const availability = ref<BiometricAvailability | null>(null)
const allowDeviceCredentialCheck = ref(true)
const strongOnlyCheck = ref(false)
const loading = ref(false)
const logs = ref<LogItem[]>([])

/** Options passed to `Biometric.authenticate`. */
const authOptions = reactive({
  title: 'Authenticate',
  subtitle: 'Verify your identity to complete operation',
  cancelText: 'Cancel',
  allowDeviceCredential: true,
  timeoutMs: 30000,
})

/** Current time, for log entries. */
function now() {
  return new Date().toLocaleTimeString()
}

/** Checks whether biometric (or passcode) authentication can be used. */
async function checkAvailability() {
  try {
    const res = await Biometric.isAvailable({
      allowDeviceCredential: allowDeviceCredentialCheck.value,
      strongOnly: strongOnlyCheck.value,
    })
    availability.value = res
    logs.value.unshift({
      method: 'Biometric.isAvailable',
      status: 'success',
      data: res,
      timestamp: now(),
    })
  } catch (err: any) {
    logs.value.unshift({
      method: 'Biometric.isAvailable',
      status: 'error',
      data: { error: err?.message || String(err) },
      timestamp: now(),
    })
  }
}

/** Shows the authentication prompt and logs the outcome. */
async function triggerAuth() {
  loading.value = true
  try {
    const res = await Biometric.authenticate({
      title: authOptions.title || undefined,
      subtitle: authOptions.subtitle || undefined,
      cancelText: authOptions.cancelText || undefined,
      allowDeviceCredential: authOptions.allowDeviceCredential,
      timeoutMs: authOptions.timeoutMs || undefined,
    })
    logs.value.unshift({
      method: 'Biometric.authenticate',
      status: 'success',
      data: res,
      timestamp: now(),
    })
  } catch (err: any) {
    logs.value.unshift({
      method: 'Biometric.authenticate',
      status: 'error',
      data: { error: err?.message || String(err) },
      timestamp: now(),
    })
  } finally {
    loading.value = false
  }
}

/** The secret to store, read, look up or remove. */
const secretForm = reactive({ key: 'demo_secret', value: 'only-after-a-biometric-check' })

/** What the last secret call returned, in words. */
const secretResult = ref('')

const SECONDARY = 'bg-accent-subtle hover:bg-accent/20 text-accent'

const secretActions = [
  {
    label: 'Store',
    icon: 'Lock',
    style: 'bg-accent hover:bg-accent-bright text-white',
    run: () =>
      runSecret('setSecret', async () => {
        const res = await Biometric.setSecret({ ...secretForm, title: 'Store the secret' })
        return [res, 'Stored.']
      }),
  },
  {
    label: 'Read',
    icon: 'Unlock',
    style: SECONDARY,
    run: () =>
      runSecret('getSecret', async () => {
        const res = await Biometric.getSecret({ key: secretForm.key, title: 'Read the secret' })
        return [
          res,
          res.value === null ? 'Nothing is stored under this key.' : `Value: ${res.value}`,
        ]
      }),
  },
  {
    label: 'Check',
    icon: 'Search',
    style: SECONDARY,
    run: () =>
      runSecret('hasSecret', async () => {
        const res = await Biometric.hasSecret({ key: secretForm.key })
        return [res, res.exists ? 'A secret is stored.' : 'No readable secret is stored.']
      }),
  },
  {
    label: 'Remove',
    icon: 'Trash2',
    style: 'bg-surface-raised hover:bg-danger-bg text-danger-text',
    run: () =>
      runSecret('removeSecret', async () => {
        const res = await Biometric.removeSecret({ key: secretForm.key })
        return [res, 'Removed.']
      }),
  },
]

/** Runs a secret call, which returns its result and that result in words, and logs the outcome. */
async function runSecret(name: string, call: () => Promise<[result: unknown, summary: string]>) {
  const method = `Biometric.${name}('${secretForm.key}')`
  loading.value = true
  secretResult.value = ''
  try {
    const [data, summary] = await call()
    secretResult.value = summary
    logs.value.unshift({ method, status: 'success', data, timestamp: now() })
  } catch (err: any) {
    const error = err?.message || String(err)
    secretResult.value = `${err?.code ?? 'ERROR'}: ${error}`
    logs.value.unshift({
      method,
      status: 'error',
      data: { code: err?.code, error },
      timestamp: now(),
    })
  } finally {
    loading.value = false
  }
}

/** Checks availability when the page opens. */
onMounted(() => {
  checkAvailability()
})
</script>
