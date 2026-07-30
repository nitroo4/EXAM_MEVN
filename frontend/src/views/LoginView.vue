<script setup>
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import transportBackground from "../assets/login-transport-madagascar-4k.png";

const router = useRouter();

const API_URL = "http://localhost:5000/api";

const roleConnexion = ref("CLIENT");
const email = ref("");
const motDePasse = ref("");
const loading = ref(false);
const error = ref("");
const showPassword = ref(false);

const emailNettoye = computed(() => email.value.trim().toLowerCase());

const emailValide = computed(() => {
  if (!emailNettoye.value) return true;

  return emailNettoye.value.endsWith("@gmail.com");
});

const nettoyerAncienneSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("clientToken");
  localStorage.removeItem("client");
  localStorage.removeItem("transportMevn.trajetSuiviEnCours");
};

const requeteConnexion = async (url) => {
  const response = await fetch(`${API_URL}${url}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      email: emailNettoye.value,
      motDePasse: motDePasse.value
    })
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || "Email ou mot de passe incorrect");
  }

  return data;
};

const connexionAdmin = async () => {
  const data = await requeteConnexion("/auth/login");

  nettoyerAncienneSession();

  localStorage.setItem("token", data.token);
  localStorage.setItem("user", JSON.stringify(data.user));

  router.push("/dashboard");
};

const connexionClient = async () => {
  const data = await requeteConnexion("/client-auth/login");

  nettoyerAncienneSession();

  localStorage.setItem("clientToken", data.token);
  localStorage.setItem("client", JSON.stringify(data.client));

  router.push("/client/reserver");
};

const connexion = async () => {
  try {
    error.value = "";

    if (!emailNettoye.value || !motDePasse.value) {
      error.value = "Veuillez entrer l’email et le mot de passe";
      return;
    }

    if (!emailValide.value) {
      error.value = "Veuillez utiliser une adresse Gmail valide";
      return;
    }

    loading.value = true;

    if (roleConnexion.value === "ADMIN") {
      await connexionAdmin();
      return;
    }

    await connexionClient();
  } catch (err) {
    error.value = err.message || "Email ou mot de passe incorrect";
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div
    class="login-page"
    :style="{ backgroundImage: `url(${transportBackground})` }"
  >
    <div class="login-overlay"></div>

    <main class="login-shell">
      <section class="intro-panel">
        <div class="brand-mark">
          TM
        </div>

        <div class="intro-content">
          <span class="eyebrow">Plateforme transport</span>

          <h1>
            Voyagez mieux.
            <br />
            Gérez plus vite.
          </h1>

          <p>
            Transport MEVN centralise les réservations, les paiements, les
            tickets, les bus et le suivi des trajets dans une interface simple,
            rapide et professionnelle.
          </p>

          <div class="headline-strip">
            <span>Réservation</span>
            <span>Paiement</span>
            <span>Ticket</span>
            <span>Suivi</span>
          </div>

          <div class="feature-grid">
            <div class="feature-card">
              <strong>Espace admin</strong>
              <span>Pilotez les bus, les trajets et les validations.</span>
            </div>

            <div class="feature-card">
              <strong>Espace client</strong>
              <span>Réservez, payez et consultez votre ticket.</span>
            </div>

            <div class="feature-card">
              <strong>Contrôle rapide</strong>
              <span>Vérifiez chaque ticket avant l’embarquement.</span>
            </div>
          </div>
        </div>
      </section>

      <section class="login-panel">
        <div class="login-card">
          <div class="login-header">
            <span class="eyebrow eyebrow-blue">Accès sécurisé</span>

            <h2>Connexion</h2>

            <p>
              Sélectionnez votre profil, puis accédez à votre espace avec votre
              adresse Gmail.
            </p>
          </div>

          <div class="role-switch">
            <button
              type="button"
              :class="{ active: roleConnexion === 'CLIENT' }"
              @click="roleConnexion = 'CLIENT'"
            >
              Espace client
            </button>

            <button
              type="button"
              :class="{ active: roleConnexion === 'ADMIN' }"
              @click="roleConnexion = 'ADMIN'"
            >
              Administration
            </button>
          </div>

          <div v-if="error" class="error-message">
            {{ error }}
          </div>

          <form class="login-form" @submit.prevent="connexion">
            <div class="field">
              <label for="email">Adresse Gmail professionnelle</label>

              <input
                id="email"
                v-model="email"
                type="email"
                placeholder="exemple@gmail.com"
                autocomplete="email"
                :class="{ invalid: !emailValide }"
              />

              <small>Seules les adresses Gmail sont acceptées.</small>
            </div>

            <div class="field">
              <label for="motDePasse">Mot de passe sécurisé</label>

              <div class="password-field">
                <input
                  id="motDePasse"
                  v-model="motDePasse"
                  :type="showPassword ? 'text' : 'password'"
                  placeholder="Votre mot de passe"
                  autocomplete="current-password"
                />

                <button
                  type="button"
                  class="show-button"
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? "Masquer" : "Voir" }}
                </button>
              </div>
            </div>

            <button class="login-button" type="submit" :disabled="loading">
              {{
                loading
                  ? "Vérification en cours..."
                  : roleConnexion === "CLIENT"
                    ? "Entrer dans mon espace client"
                    : "Entrer dans l’administration"
              }}
            </button>
          </form>

          <div class="quick-links">
            <RouterLink to="/inscription">
              Nouveau client ? Créer un compte
            </RouterLink>

            <span></span>

            <small>
              Accès sélectionné :
              <strong>{{ roleConnexion === "CLIENT" ? "Client" : "Admin" }}</strong>
            </small>
          </div>

          <div class="security-note">
            <strong>Connexion intelligente</strong>
            <span>
              Le portail ouvre automatiquement l’espace correspondant au profil
              choisi : client ou administration.
            </span>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  overflow: hidden;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  font-family:
    Inter,
    "Segoe UI",
    Roboto,
    "Helvetica Neue",
    Arial,
    sans-serif;
  text-rendering: geometricPrecision;
  -webkit-font-smoothing: antialiased;
}

.login-overlay {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 20% 20%, rgba(59, 130, 246, 0.32), transparent 35%),
    radial-gradient(circle at 78% 18%, rgba(34, 197, 94, 0.20), transparent 30%),
    linear-gradient(115deg, rgba(15, 23, 42, 0.88) 0%, rgba(15, 23, 42, 0.64) 43%, rgba(15, 23, 42, 0.26) 100%);
  backdrop-filter: blur(1px);
}

.login-shell {
  position: relative;
  z-index: 1;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  max-width: 1360px;
  margin: 0 auto;
  padding: 24px 28px;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(420px, 0.92fr);
  gap: 24px;
  align-items: center;
}

.intro-panel {
  min-height: calc(100vh - 48px);
  min-height: calc(100dvh - 48px);
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  color: white;
  padding: 6px 0;
}

.brand-mark {
  width: 58px;
  height: 58px;
  border-radius: 20px;
  display: grid;
  place-items: center;
  color: white;
  font-size: 19px;
  font-weight: 950;
  letter-spacing: 0.08em;
  background: linear-gradient(135deg, #2563eb, #22c55e);
  box-shadow: 0 18px 38px rgba(37, 99, 235, 0.32);
}

.intro-content {
  max-width: 720px;
  display: grid;
  gap: 16px;
  margin-top: clamp(34px, 7vh, 82px);
}

.eyebrow {
  display: inline-flex;
  width: fit-content;
  border-radius: 999px;
  padding: 7px 12px;
  color: #dbeafe;
  background: rgba(255, 255, 255, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.20);
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  backdrop-filter: blur(10px);
}

.eyebrow-blue {
  color: #1d4ed8;
  background: #eff6ff;
  border-color: #bfdbfe;
}

.intro-content h1 {
  margin: 0;
  color: white;
  font-size: clamp(38px, 5vw, 64px);
  line-height: 0.98;
  letter-spacing: -0.055em;
  font-weight: 950;
  text-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
}

.intro-content p {
  max-width: 650px;
  margin: 0;
  color: #e0f2fe;
  font-size: 16px;
  line-height: 1.7;
  font-weight: 650;
}

.headline-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  max-width: 650px;
}

.headline-strip span {
  border-radius: 999px;
  padding: 9px 13px;
  color: white;
  background: rgba(255, 255, 255, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.20);
  font-size: 12px;
  font-weight: 950;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  backdrop-filter: blur(12px);
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  max-width: 700px;
}

.feature-card {
  padding: 15px;
  border-radius: 22px;
  color: white;
  background: rgba(255, 255, 255, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(12px);
}

.feature-card strong {
  display: block;
  font-size: 16px;
  margin-bottom: 8px;
}

.feature-card span {
  color: #dbeafe;
  font-size: 13px;
  font-weight: 750;
  line-height: 1.6;
}

.login-panel {
  display: flex;
  justify-content: flex-end;
}

.login-card {
  width: 100%;
  max-width: 500px;
  padding: 30px;
  border-radius: 30px;
  background: rgba(255, 255, 255, 0.93);
  border: 1px solid rgba(255, 255, 255, 0.62);
  box-shadow: 0 34px 90px rgba(15, 23, 42, 0.34);
  backdrop-filter: blur(18px);
}

.login-header {
  margin-bottom: 18px;
}

.login-header h2 {
  margin: 14px 0 8px;
  color: #0f172a;
  font-size: 38px;
  line-height: 1;
  letter-spacing: -0.045em;
  font-weight: 950;
}

.login-header p {
  margin: 0;
  color: #64748b;
  font-size: 14px;
  line-height: 1.65;
  font-weight: 650;
}

.role-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 6px;
  margin-bottom: 20px;
  border-radius: 18px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
}

.role-switch button {
  border: none;
  border-radius: 14px;
  padding: 11px 8px;
  background: transparent;
  color: #64748b;
  font-size: 13px;
  font-weight: 950;
  letter-spacing: -0.01em;
  cursor: pointer;
  transition: 0.18s ease;
}

.role-switch button.active {
  color: white;
  background: linear-gradient(135deg, #2563eb, #1e40af);
  box-shadow: 0 12px 24px rgba(37, 99, 235, 0.18);
}

.error-message {
  border-radius: 16px;
  padding: 14px 16px;
  margin-bottom: 18px;
  color: #b91c1c;
  background: #fef2f2;
  border: 1px solid #fecaca;
  font-weight: 850;
}

.login-form {
  display: grid;
  gap: 15px;
}

.field label {
  display: block;
  margin-bottom: 8px;
  color: #334155;
  font-size: 13px;
  font-weight: 950;
}

.field input {
  width: 100%;
  border: 1px solid #dbe3ef;
  background: #f8fafc;
  color: #0f172a;
  border-radius: 16px;
  padding: 14px;
  outline: none;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.01em;
  transition: 0.18s ease;
}

.field input:focus {
  border-color: #2563eb;
  background: white;
  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.10);
}

.field input.invalid {
  border-color: #ef4444;
  background: #fff7f7;
}

.field small {
  display: block;
  margin-top: 8px;
  color: #64748b;
  font-size: 12px;
  font-weight: 750;
}

.password-field {
  position: relative;
}

.password-field input {
  padding-right: 86px;
}

.show-button {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  border-radius: 12px;
  padding: 8px 10px;
  color: #1d4ed8;
  background: #eff6ff;
  font-size: 12px;
  font-weight: 950;
  cursor: pointer;
}

.login-button {
  width: 100%;
  margin-top: 2px;
  border: none;
  border-radius: 18px;
  padding: 16px 18px;
  color: white;
  background: linear-gradient(135deg, #2563eb, #1e40af);
  font-size: 15px;
  font-weight: 1000;
  cursor: pointer;
  transition: 0.2s ease;
  box-shadow: 0 18px 36px rgba(37, 99, 235, 0.25);
}

.login-button:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(0.98);
  box-shadow: 0 22px 42px rgba(37, 99, 235, 0.32);
}

.login-button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.quick-links {
  margin-top: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 11px;
  flex-wrap: wrap;
}

.quick-links a {
  color: #2563eb;
  font-weight: 950;
  text-decoration: none;
}

.quick-links a:hover {
  text-decoration: underline;
}

.quick-links span {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #cbd5e1;
}

.quick-links small {
  color: #64748b;
  font-weight: 800;
}

.security-note {
  margin-top: 18px;
  padding: 14px;
  border-radius: 18px;
  background: linear-gradient(135deg, #ecfdf5, #eff6ff);
  border: 1px solid #bbf7d0;
}

.security-note strong {
  display: block;
  color: #047857;
  margin-bottom: 6px;
}

.security-note span {
  display: block;
  color: #475569;
  font-size: 13px;
  line-height: 1.65;
  font-weight: 750;
}

@media (max-width: 1080px) {
  .login-page {
    overflow: auto;
  }

  .login-shell {
    grid-template-columns: 1fr;
    min-height: auto;
    padding: 24px;
  }

  .intro-panel {
    min-height: auto;
    gap: 26px;
  }

  .intro-content {
    margin-top: 30px;
  }

  .login-panel {
    justify-content: center;
  }

  .login-card {
    max-width: 720px;
  }
}

@media (max-width: 760px) {
  .login-shell {
    padding: 14px;
    gap: 18px;
  }

  .intro-panel {
    gap: 20px;
    padding-top: 6px;
  }

  .brand-mark {
    width: 52px;
    height: 52px;
    border-radius: 18px;
  }

  .intro-content {
    gap: 14px;
    margin-top: 20px;
  }

  .intro-content h1 {
    font-size: 34px;
    letter-spacing: -0.045em;
  }

  .intro-content p {
    font-size: 14px;
    line-height: 1.65;
  }

  .headline-strip {
    gap: 7px;
  }

  .headline-strip span {
    padding: 7px 10px;
    font-size: 10px;
  }

  .feature-grid {
    grid-template-columns: 1fr;
  }

  .feature-card {
    padding: 13px;
    border-radius: 18px;
  }

  .login-card {
    padding: 22px;
    border-radius: 26px;
  }

  .login-header h2 {
    font-size: 32px;
  }

  .quick-links {
    flex-direction: column;
    text-align: center;
  }

  .quick-links span {
    display: none;
  }
}

@media (min-width: 1081px) and (max-height: 760px) {
  .login-shell {
    padding-top: 16px;
    padding-bottom: 16px;
  }

  .intro-panel {
    min-height: calc(100dvh - 32px);
  }

  .intro-content {
    gap: 12px;
    margin-top: 28px;
  }

  .intro-content h1 {
    font-size: clamp(34px, 4.4vw, 56px);
  }

  .feature-card {
    padding: 13px;
  }

  .login-card {
    padding: 24px;
    max-width: 480px;
  }

  .login-header h2 {
    font-size: 34px;
  }

  .security-note {
    display: none;
  }
}

</style>
