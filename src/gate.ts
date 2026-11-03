import './style.css';

// The stereo stays behind a pin until the radio launches.
// The pin comes from VITE_RADIO_PIN at build time (set it in Vercel, not in the repo).
// This only keeps casual visitors out; it is not real security.
const PIN = import.meta.env.VITE_RADIO_PIN as string | undefined;
const KEY = 'radio-thanh-pin';

const gate = document.getElementById('gate') as HTMLFormElement;
const input = document.getElementById('pin') as HTMLInputElement;
const gateError = document.getElementById('gate-error') as HTMLParagraphElement;
const radio = document.getElementById('radio') as HTMLElement;

const remembered = () => {
  try { return sessionStorage.getItem(KEY) === PIN; } catch { return false; }
};

const open = () => {
  gate.remove();
  radio.hidden = false;
  import('./main');
};

if (!PIN && import.meta.env.DEV) {
  open();
} else if (PIN && remembered()) {
  open();
} else {
  gate.hidden = false;
  input.focus();
  gate.addEventListener('submit', (event) => {
    event.preventDefault();
    if (PIN && input.value.trim() === PIN) {
      try { sessionStorage.setItem(KEY, PIN); } catch { /* private mode */ }
      open();
    } else {
      gateError.textContent = 'wrong pin';
      input.select();
    }
  });
}
