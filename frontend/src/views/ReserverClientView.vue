<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import clientApi from "../services/clientApi";

const router = useRouter();

const client = ref(null);
const trajets = ref([]);
const mesReservations = ref([]);
const trajetSelectionne = ref(null);
const loading = ref(false);
const loadingReservations = ref(false);
const submitting = ref(false);
const error = ref("");
const success = ref("");
const reservationCreee = ref(null);

const form = ref({
  trajet: "",
  nombrePlaces: 1
});

const declarationPaiement = ref({
  reservationId: "",
  modePaiement: "MVOLA",
  referencePaiement: ""
});

const chargerClient = async () => {
  try {
    const response = await clientApi.get("/client-auth/me");

    client.value = response.data.client;
    localStorage.setItem("client", JSON.stringify(response.data.client));
  } catch (err) {
    localStorage.removeItem("clientToken");
    localStorage.removeItem("client");
    router.push("/login");
  }
};

const chargerTrajets = async () => {
  try {
    loading.value = true;
    error.value = "";

    const response = await clientApi.get("/reservations/client/trajets");

    trajets.value = response.data;
  } catch (err) {
    error.value =
      err.response?.data?.message || "Erreur lors du chargement des trajets";
  } finally {
    loading.value = false;
  }
};

const chargerMesReservations = async () => {
  try {
    loadingReservations.value = true;

    const response = await clientApi.get("/reservations/client/mes-reservations");

    mesReservations.value = response.data;
  } catch (err) {
    error.value =
      err.response?.data?.message ||
      "Erreur lors du chargement de vos réservations";
  } finally {
    loadingReservations.value = false;
  }
};

const chargerDisponibilite = async () => {
  try {
    trajetSelectionne.value = null;

    if (!form.value.trajet) return;

    const response = await clientApi.get(
      `/reservations/client/trajets/${form.value.trajet}/disponibilite`
    );

    trajetSelectionne.value = response.data;

    if (form.value.nombrePlaces > placesMax.value) {
      form.value.nombrePlaces = placesMax.value || 1;
    }
  } catch (err) {
    error.value =
      err.response?.data?.message || "Erreur lors du chargement du trajet";
  }
};

const placesMax = computed(() => {
  if (!trajetSelectionne.value) return 1;

  return Math.min(
    trajetSelectionne.value.placesRestantes,
    trajetSelectionne.value.maxPlacesParReservation || 5
  );
});

const placesOptions = computed(() => {
  const options = [];

  for (let i = 1; i <= placesMax.value; i += 1) {
    options.push(i);
  }

  return options;
});

const montantTotal = computed(() => {
  if (!trajetSelectionne.value) return 0;

  return Number(form.value.nombrePlaces) * Number(trajetSelectionne.value.prix);
});

const lienTicket = computed(() => {
  if (!reservationCreee.value?.codeTicket) return "";

  return `${window.location.origin}/ticket/${reservationCreee.value.codeTicket}`;
});

const statsClient = computed(() => {
  const total = mesReservations.value.length;
  const attente = mesReservations.value.filter(
    (reservation) => reservation.statut === "EN_ATTENTE"
  ).length;
  const confirmees = mesReservations.value.filter(
    (reservation) => reservation.statut === "CONFIRMEE"
  ).length;
  const payees = mesReservations.value.filter(
    (reservation) => reservation.statutPaiement === "PAYE"
  ).length;

  return {
    total,
    attente,
    confirmees,
    payees,
    trajetsDisponibles: trajets.value.length
  };
});

const initialesClient = computed(() => {
  const nom = client.value?.nom || "Client";

  return nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((partie) => partie.charAt(0).toUpperCase())
    .join("");
});

const formatPrix = (prix) => {
  return new Intl.NumberFormat("fr-FR").format(prix || 0) + " Ar";
};

const formatModePaiement = (mode) => {
  const modes = {
    ESPECES: "Espèces",
    MVOLA: "Mvola",
    ORANGE_MONEY: "Orange Money",
    AIRTEL_MONEY: "Airtel Money",
    VIREMENT: "Virement",
    AUTRE: "Autre"
  };

  return modes[mode] || mode || "Non précisé";
};

const formatDate = (date) => {
  if (!date) return "Non précisée";

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(date));
};

const formatSieges = (sieges = []) => {
  if (!sieges || sieges.length === 0) return "Non attribué";

  return sieges.map((siege) => String(siege).padStart(2, "0")).join(", ");
};

const badgeClassPaiement = (statut) => {
  if (statut === "PAYE") return "badge badge-green";
  if (statut === "EN_VERIFICATION") return "badge badge-yellow";
  if (statut === "REFUSE") return "badge badge-red";

  return "badge badge-slate";
};

const badgeClass = (statut) => {
  if (statut === "CONFIRMEE") return "badge badge-green";
  if (statut === "EN_ATTENTE") return "badge badge-yellow";
  if (statut === "ANNULEE") return "badge badge-red";

  return "badge";
};

const reserver = async () => {
  try {
    error.value = "";
    success.value = "";
    reservationCreee.value = null;

    if (!form.value.trajet || !form.value.nombrePlaces) {
      error.value = "Veuillez choisir un trajet et le nombre de places";
      return;
    }

    submitting.value = true;

    const response = await clientApi.post("/reservations/client", {
      trajet: form.value.trajet,
      nombrePlaces: Number(form.value.nombrePlaces)
    });

    reservationCreee.value = response.data.reservation;
    success.value =
      "Votre demande de réservation est envoyée. Elle attend la confirmation de l’admin.";

    form.value = {
      trajet: "",
      nombrePlaces: 1
    };

    trajetSelectionne.value = null;

    await chargerTrajets();
    await chargerMesReservations();
  } catch (err) {
    error.value =
      err.response?.data?.message || "Erreur lors de la réservation";
  } finally {
    submitting.value = false;
  }
};

const peutDeclarerPaiement = (reservation) => {
  return (
    reservation &&
    reservation.statut !== "ANNULEE" &&
    reservation.statutEmbarquement !== "UTILISE" &&
    reservation.statutPaiement !== "PAYE" &&
    reservation.statutPaiement !== "EN_VERIFICATION"
  );
};

const ouvrirDeclarationPaiement = (reservation) => {
  declarationPaiement.value = {
    reservationId: reservation._id,
    modePaiement:
      reservation.modePaiement && reservation.modePaiement !== "ESPECES"
        ? reservation.modePaiement
        : "MVOLA",
    referencePaiement: reservation.referencePaiement || ""
  };
};

const annulerDeclarationPaiement = () => {
  declarationPaiement.value = {
    reservationId: "",
    modePaiement: "MVOLA",
    referencePaiement: ""
  };
};

const declarerPaiement = async () => {
  try {
    error.value = "";
    success.value = "";

    if (!declarationPaiement.value.reservationId) {
      error.value = "Veuillez choisir une réservation";
      return;
    }

    if (!declarationPaiement.value.referencePaiement.trim()) {
      error.value = "Veuillez entrer la référence du paiement";
      return;
    }

    await clientApi.patch(
      `/reservations/client/${declarationPaiement.value.reservationId}/declarer-paiement`,
      {
        modePaiement: declarationPaiement.value.modePaiement,
        referencePaiement: declarationPaiement.value.referencePaiement
      }
    );

    success.value =
      "Paiement déclaré. Il attend maintenant la validation de l’admin.";

    annulerDeclarationPaiement();
    await chargerMesReservations();
  } catch (err) {
    error.value =
      err.response?.data?.message || "Erreur lors de la déclaration du paiement";
  }
};

const ouvrirTicket = (reservation = reservationCreee.value) => {
  if (!reservation?.codeTicket) return;

  window.open(`${window.location.origin}/ticket/${reservation.codeTicket}`, "_blank");
};

const deconnexionClient = () => {
  localStorage.removeItem("clientToken");
  localStorage.removeItem("client");

  router.push("/login");
};

watch(
  () => form.value.trajet,
  () => {
    chargerDisponibilite();
  }
);

onMounted(async () => {
  await chargerClient();
  await chargerTrajets();
  await chargerMesReservations();
});
</script>

<template>
  <div class="client-page">
    <div class="client-shell">
      <header class="client-hero">
        <div class="hero-content">
          <span class="eyebrow">Espace client</span>
          <h1>Réserver un trajet</h1>
          <p>
            Choisissez un trajet disponible, envoyez votre demande de réservation,
            puis suivez le paiement et le ticket depuis votre espace personnel.
          </p>

          <div class="hero-actions">
            <button class="btn btn-light" @click="chargerTrajets">
              Actualiser les trajets
            </button>

            <a href="#mes-reservations" class="btn btn-ghost">
              Mes réservations
            </a>
          </div>
        </div>

        <div class="client-profile">
          <div class="avatar">
            {{ initialesClient }}
          </div>

          <div>
            <span>Connecté en tant que</span>
            <strong>{{ client?.nom || "Client" }}</strong>
            <small>{{ client?.telephone || "Téléphone non précisé" }}</small>
          </div>

          <button class="exit-button" @click="deconnexionClient">
            Quitter
          </button>
        </div>
      </header>

      <section class="stats-grid">
        <div class="stat-card dark">
          <span>Trajets disponibles</span>
          <strong>{{ statsClient.trajetsDisponibles }}</strong>
          <small>prêts à réserver</small>
        </div>

        <div class="stat-card">
          <span>Mes réservations</span>
          <strong>{{ statsClient.total }}</strong>
          <small>ticket(s)</small>
        </div>

        <div class="stat-card warning">
          <span>En attente</span>
          <strong>{{ statsClient.attente }}</strong>
          <small>validation admin</small>
        </div>

        <div class="stat-card success">
          <span>Payées</span>
          <strong>{{ statsClient.payees }}</strong>
          <small>paiement validé</small>
        </div>
      </section>

      <div v-if="loading" class="message info-message">
        Chargement des trajets...
      </div>

      <div v-if="error" class="message error-message">
        {{ error }}
      </div>

      <div v-if="success" class="message success-message">
        {{ success }}
      </div>

      <main class="reservation-layout">
        <section class="booking-card pro-card">
          <div class="section-head">
            <div>
              <span class="eyebrow blue">Nouvelle réservation</span>
              <h2>Choisir le trajet</h2>
              <p>Sélectionnez le trajet, le nombre de places et envoyez la demande.</p>
            </div>
          </div>

          <form v-if="!reservationCreee" @submit.prevent="reserver">
            <div class="field">
              <label>Trajet disponible *</label>

              <select v-model="form.trajet">
                <option value="">Choisir un trajet</option>

                <option
                  v-for="trajet in trajets"
                  :key="trajet._id"
                  :value="trajet._id"
                >
                  {{ trajet.depart }} → {{ trajet.arrivee }}
                  | {{ formatDate(trajet.dateDepart) }}
                  | {{ formatPrix(trajet.prix) }}
                  | {{ trajet.placesRestantes }} place(s)
                </option>
              </select>
            </div>

            <div v-if="trajetSelectionne" class="trip-preview">
              <div class="route-box">
                <div>
                  <span>Départ</span>
                  <strong>{{ trajetSelectionne.depart }}</strong>
                </div>

                <div class="route-line">
                  <span></span>
                </div>

                <div>
                  <span>Arrivée</span>
                  <strong>{{ trajetSelectionne.arrivee }}</strong>
                </div>
              </div>

              <div class="trip-grid">
                <div>
                  <span>Date départ</span>
                  <strong>{{ formatDate(trajetSelectionne.dateDepart) }}</strong>
                </div>

                <div>
                  <span>Bus</span>
                  <strong>{{ trajetSelectionne.bus?.nomBus || "Non précisé" }}</strong>
                </div>

                <div>
                  <span>Prix unitaire</span>
                  <strong>{{ formatPrix(trajetSelectionne.prix) }}</strong>
                </div>

                <div>
                  <span>Places restantes</span>
                  <strong>{{ trajetSelectionne.placesRestantes }}</strong>
                </div>
              </div>
            </div>

            <div class="client-info">
              <div>
                <span>Nom client</span>
                <strong>{{ client?.nom }}</strong>
              </div>

              <div>
                <span>Téléphone</span>
                <strong>{{ client?.telephone }}</strong>
              </div>
            </div>

            <div class="field">
              <label>Nombre de places *</label>

              <div v-if="placesOptions.length > 0" class="places">
                <button
                  v-for="nombre in placesOptions"
                  :key="nombre"
                  type="button"
                  class="place-button"
                  :class="{ active: Number(form.nombrePlaces) === nombre }"
                  @click="form.nombrePlaces = nombre"
                >
                  {{ nombre }}
                </button>
              </div>

              <small>Maximum 5 places par réservation selon les disponibilités.</small>
            </div>

            <div v-if="trajetSelectionne" class="amount-card">
              <span>Total à payer</span>
              <strong>{{ formatPrix(montantTotal) }}</strong>
              <small>
                {{ form.nombrePlaces }} place(s) × {{ formatPrix(trajetSelectionne.prix) }}
              </small>
            </div>

            <div v-if="trajetSelectionne" class="paiement-note">
              Après l’envoi, votre réservation reste
              <strong>NON_PAYE</strong> et <strong>EN_ATTENTE</strong>.
              L’admin confirmera après vérification du paiement.
            </div>

            <button class="submit-button" type="submit" :disabled="submitting">
              {{ submitting ? "Envoi..." : "Envoyer la réservation" }}
            </button>
          </form>

          <div v-if="reservationCreee" class="result-box">
            <span class="eyebrow green">Demande envoyée</span>
            <h2>Réservation créée</h2>

            <p>
              Votre réservation est en attente de confirmation par l’admin.
              Gardez votre code ticket.
            </p>

            <div class="ticket-code">
              <span>Code ticket</span>
              <strong>{{ reservationCreee.codeTicket }}</strong>
            </div>

            <div class="result-grid">
              <div>
                <span>Client</span>
                <strong>{{ reservationCreee.nomClient }}</strong>
              </div>

              <div>
                <span>Téléphone</span>
                <strong>{{ reservationCreee.telephone }}</strong>
              </div>

              <div>
                <span>Places</span>
                <strong>{{ reservationCreee.nombrePlaces }}</strong>
              </div>

              <div>
                <span>Sièges</span>
                <strong>{{ formatSieges(reservationCreee.sieges) }}</strong>
              </div>

              <div>
                <span>Montant</span>
                <strong>{{ formatPrix(reservationCreee.montantTotal) }}</strong>
              </div>

              <div>
                <span>Statut</span>
                <strong>{{ reservationCreee.statut }}</strong>
              </div>

              <div>
                <span>Paiement</span>
                <strong>{{ reservationCreee.statutPaiement || "NON_PAYE" }}</strong>
              </div>
            </div>

            <button class="submit-button" @click="ouvrirTicket()">
              Voir mon ticket
            </button>

            <button
              class="link-button"
              @click="
                reservationCreee = null;
                success = '';
                error = '';
              "
            >
              Faire une autre réservation
            </button>
          </div>
        </section>

        <aside class="help-card pro-card">
          <div class="section-head">
            <div>
              <span class="eyebrow green">Guide rapide</span>
              <h2>Étapes</h2>
              <p>Le processus de réservation client.</p>
            </div>
          </div>

          <div class="steps">
            <div class="step active">
              <span>1</span>
              <div>
                <strong>Choisir le trajet</strong>
                <small>Départ, arrivée, date et places.</small>
              </div>
            </div>

            <div class="step">
              <span>2</span>
              <div>
                <strong>Envoyer la réservation</strong>
                <small>Un code ticket est généré.</small>
              </div>
            </div>

            <div class="step">
              <span>3</span>
              <div>
                <strong>Déclarer le paiement</strong>
                <small>Ajoutez la référence de paiement.</small>
              </div>
            </div>

            <div class="step">
              <span>4</span>
              <div>
                <strong>Validation admin</strong>
                <small>L’admin confirme puis contrôle le ticket.</small>
              </div>
            </div>
          </div>

          <div class="secure-note">
            <strong>Conseil</strong>
            <span>
              Gardez toujours votre code ticket. Il permet d’ouvrir, imprimer ou
              télécharger votre ticket.
            </span>
          </div>
        </aside>
      </main>

      <section id="mes-reservations" class="my-reservations pro-card">
        <div class="section-head reservations-head">
          <div>
            <span class="eyebrow blue">Espace personnel</span>
            <h2>Mes réservations</h2>
            <p>Retrouvez vos tickets même après déconnexion/reconnexion.</p>
          </div>

          <button class="refresh-button" @click="chargerMesReservations">
            Actualiser
          </button>
        </div>

        <div v-if="loadingReservations" class="message info-message">
          Chargement de vos réservations...
        </div>

        <div v-else-if="mesReservations.length === 0" class="empty-box">
          <h3>Aucune réservation pour le moment</h3>
          <p>Choisissez un trajet disponible pour créer votre première réservation.</p>
        </div>

        <div v-else class="reservation-list">
          <article
            v-for="reservation in mesReservations"
            :key="reservation._id"
            class="reservation-card"
          >
            <div class="reservation-main">
              <div>
                <span>Code ticket</span>
                <strong>{{ reservation.codeTicket }}</strong>
              </div>

              <div class="reservation-badges">
                <span :class="badgeClass(reservation.statut)">
                  {{ reservation.statut }}
                </span>

                <span :class="badgeClassPaiement(reservation.statutPaiement)">
                  {{ reservation.statutPaiement || "NON_PAYE" }}
                </span>
              </div>
            </div>

            <div class="reservation-route">
              <strong>{{ reservation.trajet?.depart || "Départ inconnu" }}</strong>
              <span></span>
              <strong>{{ reservation.trajet?.arrivee || "Arrivée inconnue" }}</strong>
            </div>

            <div class="reservation-grid">
              <div>
                <span>Date départ</span>
                <strong>{{ formatDate(reservation.trajet?.dateDepart) }}</strong>
              </div>

              <div>
                <span>Places</span>
                <strong>{{ reservation.nombrePlaces }}</strong>
              </div>

              <div>
                <span>Sièges</span>
                <strong>{{ formatSieges(reservation.sieges) }}</strong>
              </div>

              <div>
                <span>Montant</span>
                <strong>{{ formatPrix(reservation.montantTotal) }}</strong>
              </div>

              <div>
                <span>Paiement</span>
                <strong>
                  {{ formatModePaiement(reservation.modePaiement) }}
                  <small v-if="reservation.referencePaiement">
                    Réf : {{ reservation.referencePaiement }}
                  </small>
                </strong>
              </div>
            </div>

            <div
              v-if="declarationPaiement.reservationId === reservation._id"
              class="declaration-box"
            >
              <label>Mode de paiement</label>
              <select v-model="declarationPaiement.modePaiement">
                <option value="MVOLA">Mvola</option>
                <option value="ORANGE_MONEY">Orange Money</option>
                <option value="AIRTEL_MONEY">Airtel Money</option>
                <option value="VIREMENT">Virement</option>
                <option value="ESPECES">Espèces</option>
                <option value="AUTRE">Autre</option>
              </select>

              <label>Référence paiement</label>
              <input
                v-model="declarationPaiement.referencePaiement"
                type="text"
                placeholder="Ex : transaction MVOLA, numéro, reçu..."
              />

              <div class="declaration-actions">
                <button class="ticket-button" @click="declarerPaiement">
                  Envoyer la déclaration
                </button>

                <button class="cancel-declaration" @click="annulerDeclarationPaiement">
                  Annuler
                </button>
              </div>
            </div>

            <button
              v-if="peutDeclarerPaiement(reservation)"
              class="pay-button"
              @click="ouvrirDeclarationPaiement(reservation)"
            >
              Déclarer mon paiement
            </button>

            <p
              v-if="reservation.statutPaiement === 'EN_VERIFICATION'"
              class="payment-help"
            >
              Paiement déclaré. L’admin doit encore le valider.
            </p>

            <p
              v-if="reservation.statutPaiement === 'REFUSE'"
              class="payment-help refused"
            >
              Paiement refusé :
              {{ reservation.motifRefusPaiement || "à vérifier avec l’admin" }}
            </p>

            <button class="ticket-button" @click="ouvrirTicket(reservation)">
              Voir / imprimer / télécharger
            </button>
          </article>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.client-page {
  min-height: 100vh;
  padding: 26px;
  background:
    radial-gradient(circle at top left, rgba(37, 99, 235, 0.16), transparent 34%),
    radial-gradient(circle at top right, rgba(22, 163, 74, 0.13), transparent 30%),
    linear-gradient(135deg, #0f172a 0%, #1e3a8a 46%, #f8fafc 46%, #eef2f7 100%);
}

.client-shell {
  width: 100%;
  max-width: 1220px;
  margin: 0 auto;
}

.client-hero {
  position: relative;
  overflow: hidden;
  display: grid;
  grid-template-columns: 1.35fr 0.85fr;
  gap: 24px;
  border-radius: 30px;
  padding: 34px;
  color: white;
  background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #2563eb 100%);
  box-shadow: 0 28px 70px rgba(15, 23, 42, 0.24);
}

.client-hero::after {
  content: "";
  position: absolute;
  width: 340px;
  height: 340px;
  right: -130px;
  top: -160px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
}

.hero-content,
.client-profile {
  position: relative;
  z-index: 1;
}

.eyebrow {
  display: inline-flex;
  width: fit-content;
  border-radius: 999px;
  padding: 6px 11px;
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #dbeafe;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.eyebrow.blue {
  color: #1d4ed8;
  background: #eff6ff;
  border-color: #bfdbfe;
}

.eyebrow.green {
  color: #047857;
  background: #ecfdf5;
  border-color: #bbf7d0;
}

.client-hero h1 {
  margin: 16px 0 12px;
  font-size: 42px;
  line-height: 1.03;
  letter-spacing: -0.045em;
}

.client-hero p {
  color: #dbeafe;
  font-size: 16px;
  line-height: 1.7;
  max-width: 680px;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 26px;
}

.btn {
  border: none;
  border-radius: 14px;
  padding: 11px 14px;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
  transition: 0.2s ease;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}

.btn:hover:not(:disabled),
.submit-button:hover,
.ticket-button:hover,
.pay-button:hover,
.refresh-button:hover,
.exit-button:hover {
  transform: translateY(-1px);
  filter: brightness(0.98);
}

.btn-light {
  background: white;
  color: #1d4ed8;
}

.btn-ghost {
  background: rgba(255, 255, 255, 0.13);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.24);
}

.client-profile {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 16px;
  align-items: center;
  padding: 22px;
  border-radius: 26px;
  background: rgba(255, 255, 255, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(12px);
}

.avatar {
  width: 72px;
  height: 72px;
  display: grid;
  place-items: center;
  border-radius: 22px;
  color: white;
  font-size: 25px;
  font-weight: 1000;
  background: linear-gradient(135deg, #22c55e, #2563eb);
}

.client-profile span,
.client-profile small {
  color: #bfdbfe;
  font-weight: 800;
  font-size: 12px;
}

.client-profile strong {
  display: block;
  margin: 7px 0;
  color: white;
  font-size: 24px;
  letter-spacing: -0.03em;
}

.exit-button {
  grid-column: 1 / -1;
  border: none;
  border-radius: 14px;
  padding: 12px 14px;
  color: white;
  background: rgba(239, 68, 68, 0.8);
  font-weight: 900;
  cursor: pointer;
  transition: 0.2s ease;
}

.stats-grid {
  margin: 22px 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.stat-card,
.pro-card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 24px;
  box-shadow: 0 18px 45px rgba(15, 23, 42, 0.08);
}

.stat-card {
  position: relative;
  overflow: hidden;
  padding: 20px;
}

.stat-card::after {
  content: "";
  position: absolute;
  width: 86px;
  height: 86px;
  right: -32px;
  top: -34px;
  border-radius: 999px;
  background: rgba(37, 99, 235, 0.08);
}

.stat-card span {
  color: #64748b;
  font-size: 13px;
  font-weight: 900;
}

.stat-card strong {
  display: block;
  margin: 8px 0 6px;
  color: #0f172a;
  font-size: 30px;
  line-height: 1;
}

.stat-card small {
  color: #94a3b8;
  font-weight: 800;
}

.stat-card.dark {
  background: linear-gradient(135deg, #111827, #334155);
}

.stat-card.dark span,
.stat-card.dark strong,
.stat-card.dark small {
  color: white;
}

.stat-card.warning {
  background: #fffbeb;
  border-color: #fde68a;
}

.stat-card.success {
  background: #ecfdf5;
  border-color: #bbf7d0;
}

.message {
  border-radius: 16px;
  padding: 14px 16px;
  margin-bottom: 18px;
  font-weight: 800;
}

.info-message {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
}

.error-message {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
}

.success-message {
  background: #ecfdf5;
  border: 1px solid #bbf7d0;
  color: #047857;
}

.reservation-layout {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: 18px;
  margin-bottom: 22px;
}

.pro-card {
  padding: 22px;
}

.section-head {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.section-head h2 {
  margin-top: 8px;
  color: #0f172a;
  font-size: 23px;
  letter-spacing: -0.03em;
}

.section-head p {
  color: #64748b;
  font-weight: 700;
  margin-top: 6px;
}

.field {
  margin-bottom: 18px;
}

.field label,
.declaration-box label {
  display: block;
  margin-bottom: 8px;
  color: #334155;
  font-weight: 900;
  font-size: 13px;
}

.field input,
.field select,
.declaration-box input,
.declaration-box select {
  width: 100%;
  border: 1px solid #dbe3ef;
  background: #f8fafc;
  color: #0f172a;
  border-radius: 14px;
  padding: 13px 14px;
  outline: none;
  font-size: 14px;
  transition: 0.18s ease;
}

.field input:focus,
.field select:focus,
.declaration-box input:focus,
.declaration-box select:focus {
  border-color: #2563eb;
  background: white;
  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.1);
}

.field small {
  display: block;
  color: #64748b;
  margin-top: 8px;
  font-weight: 700;
}

.trip-preview {
  padding: 16px;
  border-radius: 22px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  margin-bottom: 18px;
}

.route-box,
.reservation-route {
  display: grid;
  grid-template-columns: minmax(120px, auto) 1fr minmax(120px, auto);
  gap: 14px;
  align-items: center;
  margin-bottom: 14px;
}

.route-box span,
.trip-grid span,
.client-info span,
.result-grid span,
.reservation-grid span,
.amount-card span,
.ticket-code span,
.reservation-main span:first-child {
  display: block;
  color: #64748b;
  font-size: 12px;
  font-weight: 900;
  margin-bottom: 5px;
}

.route-box strong,
.trip-grid strong,
.client-info strong,
.result-grid strong,
.reservation-grid strong,
.reservation-main strong {
  color: #0f172a;
}

.route-line,
.reservation-route span {
  position: relative;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(90deg, #2563eb, #16a34a);
}

.route-line::before,
.route-line::after,
.reservation-route span::before,
.reservation-route span::after {
  content: "";
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 13px;
  height: 13px;
  border-radius: 999px;
  background: white;
  border: 3px solid #2563eb;
  z-index: 1;
}

.route-line::before,
.reservation-route span::before {
  left: 0;
}

.route-line::after,
.reservation-route span::after {
  right: 0;
  border-color: #16a34a;
}

.route-line span {
  display: block;
}

.trip-grid,
.client-info,
.result-grid,
.reservation-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.trip-grid div,
.client-info div,
.result-grid div,
.reservation-grid div {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 14px;
}

.places {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.place-button {
  width: 48px;
  height: 48px;
  border: 1px solid #d1d5db;
  background: white;
  color: #0f172a;
  border-radius: 14px;
  font-weight: 900;
  cursor: pointer;
  transition: 0.18s ease;
}

.place-button.active {
  background: #2563eb;
  color: white;
  border-color: #2563eb;
  box-shadow: 0 12px 25px rgba(37, 99, 235, 0.22);
}

.amount-card {
  background: linear-gradient(135deg, #ecfdf5, #eff6ff);
  border: 1px solid #bbf7d0;
  border-radius: 20px;
  padding: 18px;
  margin-bottom: 18px;
}

.amount-card strong {
  display: block;
  margin: 7px 0;
  font-size: 30px;
  color: #047857;
  letter-spacing: -0.04em;
}

.amount-card small {
  color: #64748b;
  font-weight: 800;
}

.paiement-note,
.secure-note,
.payment-help {
  border-radius: 16px;
  padding: 14px;
  margin-bottom: 18px;
  font-weight: 800;
  line-height: 1.6;
}

.paiement-note,
.payment-help {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
}

.secure-note {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
}

.secure-note span {
  display: block;
  margin-top: 4px;
  color: #475569;
}

.submit-button,
.ticket-button,
.pay-button,
.refresh-button {
  width: 100%;
  border: none;
  padding: 14px 16px;
  border-radius: 14px;
  font-weight: 900;
  cursor: pointer;
  transition: 0.2s ease;
  color: white;
}

.submit-button,
.ticket-button {
  background: #2563eb;
}

.pay-button {
  background: #16a34a;
  margin-bottom: 10px;
}

.refresh-button {
  width: auto;
  background: #0f172a;
}

.submit-button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.result-box {
  text-align: center;
}

.result-box h2 {
  color: #0f172a;
  font-size: 29px;
  margin: 12px 0 10px;
}

.result-box p {
  color: #64748b;
  margin-bottom: 18px;
  font-weight: 700;
}

.ticket-code {
  color: white;
  border-radius: 22px;
  padding: 22px;
  margin-bottom: 20px;
  background: linear-gradient(135deg, #0f172a, #1e3a8a);
}

.ticket-code span {
  color: #cbd5e1;
}

.ticket-code strong {
  display: block;
  font-size: 30px;
  letter-spacing: 1px;
}

.link-button {
  margin-top: 16px;
  border: none;
  background: transparent;
  color: #2563eb;
  font-weight: 900;
  cursor: pointer;
}

.help-card {
  height: fit-content;
}

.steps {
  display: grid;
  gap: 12px;
  margin-bottom: 18px;
}

.step {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px;
  padding: 14px;
  border-radius: 18px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.step span {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  color: white;
  background: #2563eb;
  font-weight: 1000;
}

.step strong {
  display: block;
  color: #0f172a;
  margin-bottom: 4px;
}

.step small {
  color: #64748b;
  font-weight: 700;
  line-height: 1.5;
}

.my-reservations {
  margin-bottom: 26px;
}

.reservations-head {
  align-items: center;
}

.empty-box {
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 18px;
  padding: 30px 18px;
  color: #64748b;
  text-align: center;
}

.empty-box h3 {
  color: #0f172a;
  margin-bottom: 8px;
}

.reservation-list {
  display: grid;
  gap: 16px;
}

.reservation-card {
  border: 1px solid #e2e8f0;
  border-radius: 22px;
  padding: 18px;
  background: #f8fafc;
  transition: 0.2s ease;
}

.reservation-card:hover {
  background: white;
  transform: translateY(-2px);
  box-shadow: 0 16px 34px rgba(15, 23, 42, 0.08);
}

.reservation-main {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 14px;
}

.reservation-main strong {
  font-size: 18px;
}

.reservation-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.reservation-route {
  padding: 16px;
  border-radius: 18px;
  background: white;
  border: 1px solid #e2e8f0;
}

.reservation-grid strong small {
  display: block;
  margin-top: 6px;
  color: #64748b;
  font-weight: 800;
}

.badge {
  display: inline-flex;
  border-radius: 999px;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 900;
  line-height: 1;
}

.badge-green {
  background: #dcfce7;
  color: #15803d;
}

.badge-yellow {
  background: #fef3c7;
  color: #92400e;
}

.badge-red {
  background: #fee2e2;
  color: #b91c1c;
}

.badge-slate {
  background: #e2e8f0;
  color: #334155;
}

.declaration-box {
  background: white;
  border: 1px solid #bfdbfe;
  border-radius: 18px;
  padding: 14px;
  margin-bottom: 12px;
  display: grid;
  gap: 8px;
}

.declaration-actions {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: center;
}

.cancel-declaration {
  border: none;
  background: #64748b;
  color: white;
  padding: 12px 14px;
  border-radius: 12px;
  font-weight: 900;
  cursor: pointer;
}

.payment-help.refused {
  background: #fef2f2;
  border-color: #fecaca;
  color: #b91c1c;
}

@media (max-width: 1100px) {
  .client-hero,
  .reservation-layout {
    grid-template-columns: 1fr;
  }

  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .client-profile {
    grid-template-columns: auto 1fr auto;
  }

  .exit-button {
    grid-column: auto;
  }
}

@media (max-width: 760px) {
  .client-page {
    padding: 16px;
  }

  .client-hero {
    padding: 24px;
  }

  .client-hero h1 {
    font-size: 31px;
  }

  .stats-grid,
  .trip-grid,
  .client-info,
  .result-grid,
  .reservation-grid,
  .route-box,
  .reservation-route,
  .client-profile {
    grid-template-columns: 1fr;
  }

  .section-head,
  .reservations-head,
  .reservation-main {
    flex-direction: column;
    align-items: stretch;
  }

  .refresh-button {
    width: 100%;
  }

  .reservation-badges {
    justify-content: flex-start;
  }

  .declaration-actions {
    grid-template-columns: 1fr;
  }
}
</style>
