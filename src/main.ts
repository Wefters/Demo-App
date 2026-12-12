/** Entry point of the Wefter demo app: a Vue app with a page for each plugin. */

import '@/assets/css/index.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { installDeepLinkRouting } from './core/deep-links'
import { installTapToDismissKeyboard } from './core/keyboard'
import { hideSplashWhenReady } from './core/splash'
import { getSafeArea, onSafeAreaChange, type SafeArea } from '@wefterjs/core'

const app = createApp(App)

/**
 * Logs render errors. If the app failed before anything rendered, the error is shown on the page instead
 * of a blank screen.
 */
app.config.errorHandler = (err, _instance, info) => {
  console.error('[Wefter App Error]', info, err)
  const el = document.getElementById('app')
  if (el && el.children.length === 0) {
    el.innerHTML = `<div style="padding:20px;color:#f87171;font-family:monospace;font-size:13px;background:#0c0e18;min-height:100vh">
      <b>App Error (${info})</b><br/><pre style="white-space:pre-wrap">${String(err)}</pre>
    </div>`
  }
}

app.use(createPinia())
app.use(router)
installDeepLinkRouting(router)
installTapToDismissKeyboard()

/**
 * Puts the native safe area (notch, status bar, home indicator) into `--wefter-safe-area-*` on <body>,
 * where Wefter's own script can't reset it, and keeps it current on rotation.
 */
function applySafeArea(area: SafeArea) {
  for (const side of ['top', 'right', 'bottom', 'left'] as const) {
    document.body.style.setProperty(`--wefter-safe-area-${side}`, `${area[side]}px`)
  }
}
getSafeArea().then(applySafeArea).catch((e) => console.error('[safe area]', e))
onSafeAreaChange(applySafeArea)


app.mount('#app')
hideSplashWhenReady(router)
