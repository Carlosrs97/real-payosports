// Configuración de Firebase del Real Payosports (proyecto real-payosports).
// Estos datos no son secretos: la seguridad la ponen las reglas de firestore.rules.
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDEgDV_1yYKlbIA6zRK2MIFGs0ayCct3cE",
  authDomain: "real-payosports.firebaseapp.com",
  projectId: "real-payosports",
  storageBucket: "real-payosports.firebasestorage.app",
  messagingSenderId: "481575823642",
  appId: "1:481575823642:web:642e5993c97f538e40e4a3"
};

// Correo de Google del míster (Carlos Rojas). Quien entre con este correo tiene permisos de míster.
// Debe ser el mismo que en firestore.rules.
export const MISTER_EMAIL = "carlosrojasserrano06@gmail.com";

// Dirección del script de Google que envía los avisos por correo (desde la cuenta del míster).
export const AVISOS_MAIL_URL = "https://script.google.com/macros/s/AKfycbyVDDYoYfrYrOGZxNIhCuX33qDvdwDbLGX9xUiDxYMDkdSenDagRgt3LcYJso44oI06cA/exec";
