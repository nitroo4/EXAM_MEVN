<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();

const reservations = ref([]);
const chargement = ref(true);
const actionLoading = ref("");
const error = ref("");
const success = ref("");
const debugMessage = ref("");
const recherche = ref("");
const filtrePaiement = ref("TOUS");
const filtreStatut = ref("TOUS");

const API_URL = "http://localhost:5000/api";

const getToken = () => localStorage.getItem("token") || "";

const requeteApi = async (url, options = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`${API_URL}${url}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${getToken()}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      signal: controller.signal
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(data?.message || "Erreur serveur");
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
};

const chargerReservations = async () => {
  try {
    chargement.value = true;
    error.value = "";
    success.value = "";
    debugMessage.value = "Chargement en cours...";

    const data = await requeteApi("/reservations/admin-liste-rapide");

    reservations.value = Array.isArray(data)
      ? data.filter(
          (reservation) => reservation.statutEmbarquement !== "UTILISE"
        )
      : [];

    debugMessage.value = `${reservations.value.length} réservation(s) active(s) chargée(s)`;
  } catch (err) {
    reservations.value = [];

    if (err.name === "AbortError") {
      error.value =
        "Le chargement est trop long. Vérifiez que le backend tourne sur le port 5000.";
    } else {
      error.value =
        err.message || "Erreur lors du chargement des réservations";
    }

    debugMessage.value = error.value;
  } finally {
    chargement.value = false;
  }
};

const stats = computed(() => {
  const total = reservations.value.length;
  const enAttente = reservations.value.filter(
    (reservation) => reservation.statut === "EN_ATTENTE"
  ).length;
  const confirmees = reservations.value.filter(
    (reservation) => reservation.statut === "CONFIRMEE"
  ).length;
  const paiementsAVerifier = reservations.value.filter(
    (reservation) => reservation.statutPaiement === "EN_VERIFICATION"
  ).length;
  const payees = reservations.value.filter(
    (reservation) => reservation.statutPaiement === "PAYE"
  ).length;
  const nonPayees = reservations.value.filter(
    (reservation) => reservation.statutPaiement === "NON_PAYE"
  ).length;
  const montantValide = reservations.value.reduce((somme, reservation) => {
    if (reservation.statutPaiement !== "PAYE") return somme;

    return somme + Number(reservation.montantTotal || 0);
  }, 0);

  return {
    total,
    enAttente,
    confirmees,
    paiementsAVerifier,
    payees,
    nonPayees,
    montantValide
  };
});

const reservationsFiltrees = computed(() => {
  const mot = recherche.value.trim().toLowerCase();

  return reservations.value.filter((reservation) => {
    const correspondPaiement =
      filtrePaiement.value === "TOUS" ||
      reservation.statutPaiement === filtrePaiement.value;

    const correspondStatut =
      filtreStatut.value === "TOUS" ||
      reservation.statut === filtreStatut.value;

    const texte = [
      reservation.nomClient,
      reservation.telephone,
      reservation.codeTicket,
      reservation.trajet?.depart,
      reservation.trajet?.arrivee,
      reservation.trajet?.bus?.nomBus,
      reservation.statut,
      reservation.statutPaiement,
      reservation.modePaiement,
      reservation.referencePaiement
    ]
      .join(" ")
      .toLowerCase();

    return correspondPaiement && correspondStatut && (!mot || texte.includes(mot));
  });
});

const priorites = computed(() => {
  const items = [];

  if (stats.value.paiementsAVerifier > 0) {
    items.push({
      titre: "Paiements à valider",
      texte: `${stats.value.paiementsAVerifier} déclaration(s) client attendent une décision.`,
      type: "warning"
    });
  }

  if (stats.value.enAttente > 0) {
    items.push({
      titre: "Réservations à confirmer",
      texte: `${stats.value.enAttente} réservation(s) attendent la confirmation.`,
      type: "primary"
    });
  }

  if (items.length === 0) {
    items.push({
      titre: "Aucune urgence",
      texte: "Toutes les réservations actives sont sous contrôle.",
      type: "success"
    });
  }

  return items;
});

const formatPrix = (prix) => {
  return new Intl.NumberFormat("fr-FR").format(prix || 0) + " Ar";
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

const badgeClassPaiement = (statut) => {
  if (statut === "PAYE") return "badge badge-green";
  if (statut === "EN_VERIFICATION") return "badge badge-orange";
  if (statut === "REFUSE") return "badge badge-red";

  return "badge badge-slate";
};

const badgeClassReservation = (statut) => {
  if (statut === "EN_ATTENTE") return "badge badge-yellow";
  if (statut === "CONFIRMEE") return "badge badge-blue";
  if (statut === "ANNULEE") return "badge badge-red";

  return "badge";
};

const badgeClassTrajet = (statut) => {
  if (statut === "PLANIFIE") return "badge badge-yellow";
  if (statut === "EN_COURS") return "badge badge-blue";
  if (statut === "TERMINE") return "badge badge-green";
  if (statut === "ANNULE") return "badge badge-red";

  return "badge";
};

const ouvrirTicket = (reservation) => {
  if (!reservation?.codeTicket) {
    error.value = "Code ticket manquant";
    return;
  }

  window.open(`${window.location.origin}/admin/ticket/${reservation.codeTicket}`, "_blank");
};

const validerPaiement = async (reservation) => {
  try {
    error.value = "";
    success.value = "";

    const confirmer = window.confirm(
      `Valider le paiement ${formatModePaiement(reservation.modePaiement)} de ${reservation.nomClient} ?`
    );

    if (!confirmer) return;

    actionLoading.value = `paiement-${reservation._id}`;

    await requeteApi(`/reservations/${reservation._id}/marquer-paye`, {
      method: "PATCH",
      body: JSON.stringify({
        modePaiement: reservation.modePaiement || "ESPECES",
        referencePaiement: reservation.referencePaiement || ""
      })
    });

    success.value = "Paiement validé avec succès";
    await chargerReservations();
  } catch (err) {
    error.value = err.message || "Erreur lors de la validation du paiement";
  } finally {
    actionLoading.value = "";
  }
};

const refuserPaiement = async (reservation) => {
  try {
    error.value = "";
    success.value = "";

    const motif = window.prompt(
      "Motif du refus :",
      reservation.motifRefusPaiement || "Paiement non confirmé"
    );

    if (!motif) return;

    actionLoading.value = `refus-${reservation._id}`;

    await requeteApi(`/reservations/${reservation._id}/refuser-paiement`, {
      method: "PATCH",
      body: JSON.stringify({
        motifRefusPaiement: motif
      })
    });

    success.value = "Paiement refusé";
    await chargerReservations();
  } catch (err) {
    error.value = err.message || "Erreur lors du refus du paiement";
  } finally {
    actionLoading.value = "";
  }
};

const confirmerReservation = async (reservation) => {
  try {
    error.value = "";
    success.value = "";

    actionLoading.value = `confirmation-${reservation._id}`;

    const response = await requeteApi(`/reservations/${reservation._id}/confirmer`, {
      method: "PATCH"
    });

    const codeTicket =
      response?.reservation?.codeTicket || reservation.codeTicket || "";

    if (codeTicket) {
      router.push(`/controle-ticket?code=${encodeURIComponent(codeTicket)}`);
      return;
    }

    success.value = "Réservation confirmée";
    await chargerReservations();
  } catch (err) {
    error.value = err.message || "Erreur lors de la confirmation";
  } finally {
    actionLoading.value = "";
  }
};

const annulerReservation = async (reservation) => {
  try {
    error.value = "";
    success.value = "";

    const ok = window.confirm(
      `Voulez-vous annuler la réservation de ${reservation.nomClient} ?`
    );

    if (!ok) return;

    actionLoading.value = `annulation-${reservation._id}`;

    await requeteApi(`/reservations/${reservation._id}/annuler`, {
      method: "PATCH"
    });

    success.value = "Réservation annulée";
    await chargerReservations();
  } catch (err) {
    error.value = err.message || "Erreur lors de l’annulation";
  } finally {
    actionLoading.value = "";
  }
};

const supprimerReservation = async (reservation) => {
  try {
    error.value = "";
    success.value = "";

    const ok = window.confirm(
      `Voulez-vous supprimer définitivement la réservation de ${reservation.nomClient} ?`
    );

    if (!ok) return;

    actionLoading.value = `suppression-${reservation._id}`;

    await requeteApi(`/reservations/${reservation._id}`, {
      method: "DELETE"
    });

    success.value = "Réservation supprimée";
    await chargerReservations();
  } catch (err) {
    error.value = err.message || "Erreur lors de la suppression";
  } finally {
    actionLoading.value = "";
  }
};

onMounted(() => {
  chargerReservations();
});
</script>

<template>
  <div class="page reservations-page">
    <section class="hero-card">
      <div class="hero-content">
        <span class="eyebrow">Administration</span>
        <h1>Gestion des réservations</h1>
        <p>
          Pilotez les réservations actives, validez les paiements, confirmez les
          tickets et préparez l’embarquement depuis une interface plus élégante.
        </p>

        <div class="hero-actions">
          <button class="btn btn-light" @click="chargerReservations">
            Actualiser
          </button>

          <RouterLink to="/historique-reservations" class="btn btn-ghost">
            Historique
          </RouterLink>
        </div>
      </div>

      <div class="hero-panel">
        <div class="money-card">
          <span>Montant validé actif</span>
          <strong>{{ formatPrix(stats.montantValide) }}</strong>
          <small>Paiements PAYE non embarqués</small>
        </div>

        <div class="priority-list">
          <div
            v-for="priorite in priorites"
            :key="priorite.titre"
            :class="['priority-item', priorite.type]"
          >
            <strong>{{ priorite.titre }}</strong>
            <span>{{ priorite.texte }}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="stats-grid">
      <div class="stat-card dark">
        <span>Total actif</span>
        <strong>{{ stats.total }}</strong>
        <small>réservation(s)</small>
      </div>

      <div class="stat-card warning">
        <span>En attente</span>
        <strong>{{ stats.enAttente }}</strong>
        <small>à confirmer</small>
      </div>

      <div class="stat-card primary">
        <span>Paiement à vérifier</span>
        <strong>{{ stats.paiementsAVerifier }}</strong>
        <small>déclaration client</small>
      </div>

      <div class="stat-card success">
        <span>Payées</span>
        <strong>{{ stats.payees }}</strong>
        <small>paiement validé</small>
      </div>

      <div class="stat-card blue">
        <span>Confirmées</span>
        <strong>{{ stats.confirmees }}</strong>
        <small>prêtes contrôle</small>
      </div>
    </section>

    <div v-if="error" class="message message-error">
      {{ error }}
    </div>

    <div v-if="success" class="message message-success">
      {{ success }}
    </div>

    <section class="reservations-card pro-card">
      <div class="section-header">
        <div>
          <span class="eyebrow green">Réservations</span>
          <h2>Liste des réservations actives</h2>
          <p>
            {{ reservationsFiltrees.length }} réservation(s) affichée(s) sur
            {{ reservations.length }}
          </p>
          <small>{{ debugMessage }}</small>
        </div>

        <div class="filters">
          <input
            v-model="recherche"
            type="search"
            placeholder="Rechercher client, ticket, téléphone..."
          />

          <select v-model="filtrePaiement">
            <option value="TOUS">Tous les paiements</option>
            <option value="NON_PAYE">Non payé</option>
            <option value="EN_VERIFICATION">À vérifier</option>
            <option value="PAYE">Payé</option>
            <option value="REFUSE">Refusé</option>
          </select>

          <select v-model="filtreStatut">
            <option value="TOUS">Tous les statuts</option>
            <option value="EN_ATTENTE">En attente</option>
            <option value="CONFIRMEE">Confirmée</option>
            <option value="ANNULEE">Annulée</option>
          </select>
        </div>
      </div>

      <p v-if="chargement" class="loading-text">
        Chargement des réservations...
      </p>

      <div v-else-if="reservationsFiltrees.length > 0" class="reservation-list">
        <article
          v-for="reservation in reservationsFiltrees"
          :key="reservation._id"
          class="reservation-card"
        >
          <div class="reservation-main">
            <div class="client-row">
              <div class="client-avatar">
                {{ String(reservation.nomClient || "?").slice(0, 1).toUpperCase() }}
              </div>

              <div>
                <span>Client</span>
                <h3>{{ reservation.nomClient }}</h3>
                <p>{{ reservation.telephone }}</p>
              </div>
            </div>

            <div class="route-box">
              <div>
                <span>Départ</span>
                <strong>{{ reservation.trajet?.depart || "Départ inconnu" }}</strong>
              </div>

              <div class="route-line">
                <span></span>
              </div>

              <div>
                <span>Arrivée</span>
                <strong>{{ reservation.trajet?.arrivee || "Arrivée inconnue" }}</strong>
              </div>
            </div>

            <div class="info-grid">
              <div>
                <span>Date départ</span>
                <strong>{{ formatDate(reservation.trajet?.dateDepart) }}</strong>
              </div>

              <div>
                <span>Bus</span>
                <strong>{{ reservation.trajet?.bus?.nomBus || "Non précisé" }}</strong>
              </div>

              <div>
                <span>Places</span>
                <strong>{{ reservation.nombrePlaces }} place(s)</strong>
              </div>

              <div>
                <span>Sièges</span>
                <strong>{{ formatSieges(reservation.sieges) }}</strong>
              </div>
            </div>
          </div>

          <aside class="reservation-side">
            <div class="ticket-box">
              <span>Code ticket</span>
              <strong>{{ reservation.codeTicket || "Code manquant" }}</strong>
            </div>

            <div class="amount-box">
              <span>Montant</span>
              <strong>{{ formatPrix(reservation.montantTotal) }}</strong>
            </div>

            <div class="badges-box">
              <span :class="badgeClassPaiement(reservation.statutPaiement)">
                {{ reservation.statutPaiement || "NON_PAYE" }}
              </span>

              <span :class="badgeClassReservation(reservation.statut)">
                {{ reservation.statut }}
              </span>

              <span
                v-if="reservation.trajet?.statut"
                :class="badgeClassTrajet(reservation.trajet.statut)"
              >
                {{ reservation.trajet.statut }}
              </span>
            </div>

            <div class="payment-detail">
              <span>Paiement</span>
              <strong>{{ formatModePaiement(reservation.modePaiement) }}</strong>
              <small v-if="reservation.referencePaiement">
                Réf : {{ reservation.referencePaiement }}
              </small>
              <small v-if="reservation.motifRefusPaiement" class="refus">
                Refus : {{ reservation.motifRefusPaiement }}
              </small>
            </div>

            <div class="actions">
              <button
                class="btn btn-secondary"
                @click="ouvrirTicket(reservation)"
              >
                Voir ticket
              </button>

              <button
                v-if="
                  reservation.statut !== 'ANNULEE' &&
                  reservation.statutPaiement === 'EN_VERIFICATION'
                "
                class="btn btn-success"
                :disabled="actionLoading === `paiement-${reservation._id}`"
                @click="validerPaiement(reservation)"
              >
                Valider paiement
              </button>

              <button
                v-if="
                  reservation.statut !== 'ANNULEE' &&
                  reservation.statutPaiement === 'EN_VERIFICATION'
                "
                class="btn btn-warning"
                :disabled="actionLoading === `refus-${reservation._id}`"
                @click="refuserPaiement(reservation)"
              >
                Refuser paiement
              </button>

              <button
                v-if="
                  reservation.statut === 'EN_ATTENTE' &&
                  reservation.statutPaiement === 'PAYE'
                "
                class="btn btn-primary"
                :disabled="actionLoading === `confirmation-${reservation._id}`"
                @click="confirmerReservation(reservation)"
              >
                Confirmer
              </button>

              <button
                v-else-if="
                  reservation.statut === 'EN_ATTENTE' &&
                  reservation.statutPaiement !== 'PAYE'
                "
                class="btn btn-muted"
                disabled
              >
                Paiement requis
              </button>

              <button
                v-if="reservation.statut !== 'ANNULEE'"
                class="btn btn-warning"
                :disabled="actionLoading === `annulation-${reservation._id}`"
                @click="annulerReservation(reservation)"
              >
                Annuler
              </button>

              <button
                class="btn btn-danger"
                :disabled="actionLoading === `suppression-${reservation._id}`"
                @click="supprimerReservation(reservation)"
              >
                Supprimer
              </button>
            </div>
          </aside>
        </article>
      </div>

      <div v-else class="empty-state">
        <h3>Aucune réservation active</h3>
        <p>Aucune réservation ne correspond à vos filtres.</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.reservations-page {
  min-height: 100%;
  padding: 26px;
  background:
    radial-gradient(circle at top left, rgba(37, 99, 235, 0.13), transparent 32%),
    radial-gradient(circle at top right, rgba(22, 163, 74, 0.1), transparent 30%),
    linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%);
}

.hero-card {
  position: relative;
  overflow: hidden;
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 24px;
  border-radius: 30px;
  padding: 34px;
  color: white;
  background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #2563eb 100%);
  box-shadow: 0 28px 70px rgba(15, 23, 42, 0.24);
}

.hero-card::after {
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
.hero-panel {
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

.eyebrow.green {
  color: #047857;
  background: #ecfdf5;
  border-color: #bbf7d0;
}

.hero-card h1 {
  margin: 16px 0 12px;
  font-size: 42px;
  line-height: 1.03;
  letter-spacing: -0.045em;
}

.hero-card p {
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

.btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(0.98);
}

.btn:disabled {
  opacity: 0.62;
  cursor: not-allowed;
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

.btn-primary {
  background: #2563eb;
  color: white;
}

.btn-secondary {
  background: #334155;
  color: white;
}

.btn-success {
  background: #16a34a;
  color: white;
}

.btn-warning {
  background: #f59e0b;
  color: white;
}

.btn-danger {
  background: #dc2626;
  color: white;
}

.btn-muted {
  background: #cbd5e1;
  color: #475569;
}

.hero-panel {
  display: grid;
  gap: 14px;
}

.money-card,
.priority-item {
  padding: 18px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(12px);
}

.money-card span,
.money-card small,
.priority-item span {
  color: #bfdbfe;
  font-weight: 800;
  font-size: 12px;
}

.money-card strong {
  display: block;
  margin: 8px 0;
  font-size: 30px;
  letter-spacing: -0.04em;
}

.priority-list {
  display: grid;
  gap: 10px;
}

.priority-item strong {
  display: block;
  margin-bottom: 5px;
}

.priority-item.warning {
  background: rgba(245, 158, 11, 0.2);
}

.priority-item.primary {
  background: rgba(37, 99, 235, 0.22);
}

.priority-item.success {
  background: rgba(22, 163, 74, 0.2);
}

.stats-grid {
  margin: 22px 0;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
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
  font-size: 31px;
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

.stat-card.primary,
.stat-card.blue {
  background: #eff6ff;
  border-color: #bfdbfe;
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

.message-error {
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
}

.message-success {
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #bbf7d0;
}

.pro-card {
  padding: 22px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.section-header h2 {
  margin-top: 8px;
  color: #0f172a;
  font-size: 23px;
  letter-spacing: -0.03em;
}

.section-header p,
.section-header small {
  color: #64748b;
  font-weight: 700;
  margin-top: 5px;
}

.filters {
  display: grid;
  grid-template-columns: 280px 175px 170px;
  gap: 10px;
}

.filters input,
.filters select {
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

.filters input:focus,
.filters select:focus {
  border-color: #2563eb;
  background: white;
  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.1);
}

.loading-text {
  color: #64748b;
  font-weight: 800;
}

.reservation-list {
  display: grid;
  gap: 15px;
}

.reservation-card {
  display: grid;
  grid-template-columns: 1fr 290px;
  gap: 18px;
  padding: 18px;
  border-radius: 24px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  transition: 0.2s ease;
}

.reservation-card:hover {
  transform: translateY(-2px);
  background: white;
  box-shadow: 0 18px 38px rgba(15, 23, 42, 0.09);
}

.reservation-main {
  display: grid;
  gap: 16px;
}

.client-row {
  display: flex;
  gap: 14px;
  align-items: center;
}

.client-avatar {
  width: 56px;
  height: 56px;
  border-radius: 18px;
  background: linear-gradient(135deg, #2563eb, #1e3a8a);
  color: white;
  display: grid;
  place-items: center;
  font-weight: 1000;
  font-size: 22px;
}

.client-row span,
.route-box span,
.info-grid span,
.ticket-box span,
.amount-box span,
.payment-detail span {
  display: block;
  color: #64748b;
  font-size: 12px;
  font-weight: 900;
  margin-bottom: 5px;
}

.client-row h3 {
  color: #0f172a;
  font-size: 23px;
  margin-bottom: 3px;
  letter-spacing: -0.03em;
}

.client-row p {
  color: #64748b;
  font-weight: 800;
}

.route-box {
  display: grid;
  grid-template-columns: minmax(130px, auto) 1fr minmax(130px, auto);
  gap: 14px;
  align-items: center;
  padding: 17px;
  border-radius: 20px;
  background: white;
  border: 1px solid #e2e8f0;
}

.route-box strong {
  color: #0f172a;
  font-size: 18px;
}

.route-line {
  position: relative;
  height: 4px;
  border-radius: 999px;
  background: #dbeafe;
}

.route-line span {
  position: absolute;
  inset: 0;
  display: block;
  border-radius: inherit;
  background: linear-gradient(90deg, #2563eb, #16a34a);
}

.route-line::before,
.route-line::after {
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

.route-line::before {
  left: 0;
}

.route-line::after {
  right: 0;
  border-color: #16a34a;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.info-grid div {
  padding: 13px;
  border-radius: 16px;
  background: white;
  border: 1px solid #e2e8f0;
}

.info-grid strong,
.ticket-box strong,
.amount-box strong,
.payment-detail strong {
  color: #0f172a;
}

.reservation-side {
  display: grid;
  gap: 12px;
  align-content: start;
}

.ticket-box,
.amount-box,
.payment-detail {
  padding: 14px;
  border-radius: 18px;
  background: white;
  border: 1px solid #e2e8f0;
}

.ticket-box strong {
  display: block;
  color: #3730a3;
  word-break: break-word;
}

.amount-box strong {
  font-size: 21px;
}

.badges-box {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.badge {
  display: inline-flex;
  width: fit-content;
  border-radius: 999px;
  padding: 9px 12px;
  font-size: 12px;
  font-weight: 900;
  line-height: 1;
}

.badge-green {
  background: #dcfce7;
  color: #15803d;
}

.badge-blue {
  background: #dbeafe;
  color: #1d4ed8;
}

.badge-yellow {
  background: #fef3c7;
  color: #92400e;
}

.badge-orange {
  background: #ffedd5;
  color: #c2410c;
}

.badge-red {
  background: #fee2e2;
  color: #b91c1c;
}

.badge-slate {
  background: #e2e8f0;
  color: #334155;
}

.payment-detail small {
  display: block;
  margin-top: 6px;
  color: #64748b;
  font-weight: 800;
}

.payment-detail .refus {
  color: #b91c1c;
}

.actions {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.empty-state {
  text-align: center;
  padding: 46px 20px;
  color: #64748b;
  font-weight: 800;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 18px;
}

.empty-state h3 {
  color: #0f172a;
  margin-bottom: 8px;
}

@media (max-width: 1250px) {
  .hero-card,
  .reservation-card {
    grid-template-columns: 1fr;
  }

  .stats-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .section-header {
    flex-direction: column;
  }

  .filters {
    width: 100%;
    grid-template-columns: 1fr 180px 180px;
  }
}

@media (max-width: 820px) {
  .reservations-page {
    padding: 16px;
  }

  .hero-card {
    padding: 24px;
  }

  .hero-card h1 {
    font-size: 31px;
  }

  .stats-grid,
  .filters,
  .route-box,
  .info-grid {
    grid-template-columns: 1fr;
  }

  .route-line {
    width: 100%;
  }
}
</style>
