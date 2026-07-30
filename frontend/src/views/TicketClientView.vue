<script setup>
import html2canvas from "html2canvas";
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import api from "../services/api";

const route = useRoute();

const reservation = ref(null);
const loading = ref(false);
const error = ref("");
const ticketCaptureRef = ref(null);

const codeTicket = computed(() => route.params.codeTicket);

const chargerTicket = async () => {
  try {
    loading.value = true;
    error.value = "";

    const response = await api.get(`/reservations/ticket/${codeTicket.value}`);

    reservation.value = response.data;
  } catch (err) {
    error.value = err.response?.data?.message || "Ticket introuvable";
  } finally {
    loading.value = false;
  }
};

const formatPrix = (prix) => {
  return new Intl.NumberFormat("fr-FR").format(prix || 0) + " Ar";
};

const formatSieges = (sieges = []) => {
  if (!sieges || sieges.length === 0) return "Non attribué";

  return sieges.map((siege) => String(siege).padStart(2, "0")).join(", ");
};

const formatDate = (date) => {
  if (!date) return "Non précisée";

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "full",
    timeStyle: "short"
  }).format(new Date(date));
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
  if (statut === "EN_VERIFICATION") return "badge badge-yellow";
  if (statut === "REFUSE") return "badge badge-red";

  return "badge badge-slate";
};

const badgeClassReservation = (statut) => {
  if (statut === "CONFIRMEE") return "badge badge-green";
  if (statut === "EN_ATTENTE") return "badge badge-yellow";
  if (statut === "ANNULEE") return "badge badge-red";

  return "badge badge-slate";
};

const badgeClassEmbarquement = (statut) => {
  if (statut === "UTILISE") return "badge badge-red";

  return "badge badge-blue";
};

const statutTicket = computed(() => {
  if (!reservation.value) {
    return {
      titre: "Ticket non chargé",
      texte: "Veuillez patienter pendant le chargement du ticket.",
      type: "neutral"
    };
  }

  if (reservation.value.statut === "ANNULEE") {
    return {
      titre: "Réservation annulée",
      texte: "Ce ticket n’est plus valide pour l’embarquement.",
      type: "danger"
    };
  }

  if (reservation.value.statutEmbarquement === "UTILISE") {
    return {
      titre: "Ticket déjà utilisé",
      texte: "L’embarquement a déjà été validé pour ce ticket.",
      type: "danger"
    };
  }

  if (reservation.value.statutPaiement === "REFUSE") {
    return {
      titre: "Paiement refusé",
      texte:
        reservation.value.motifRefusPaiement ||
        "Veuillez contacter l’administration pour corriger le paiement.",
      type: "danger"
    };
  }

  if (reservation.value.statutPaiement === "EN_VERIFICATION") {
    return {
      titre: "Paiement en vérification",
      texte: "Votre paiement a été déclaré et attend la validation de l’admin.",
      type: "warning"
    };
  }

  if (reservation.value.statut === "EN_ATTENTE") {
    return {
      titre: "En attente de confirmation",
      texte: "Votre demande est reçue. L’admin doit encore la confirmer.",
      type: "warning"
    };
  }

  if (
    reservation.value.statut === "CONFIRMEE" &&
    reservation.value.statutPaiement === "PAYE"
  ) {
    return {
      titre: "Ticket valide",
      texte: "Présentez ce ticket au départ pour l’embarquement.",
      type: "success"
    };
  }

  return {
    titre: "Ticket enregistré",
    texte: "Vérifiez les informations avant votre départ.",
    type: "neutral"
  };
});

const imprimerTicket = () => {
  window.print();
};

const telechargerTicketImage = async (format = "png") => {
  try {
    if (!ticketCaptureRef.value || !reservation.value) return;

    const canvas = await html2canvas(ticketCaptureRef.value, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false
    });

    const mimeType = format === "jpg" ? "image/jpeg" : "image/png";
    const extension = format === "jpg" ? "jpg" : "png";

    const lien = document.createElement("a");
    lien.download = `ticket-${reservation.value.codeTicket}.${extension}`;
    lien.href = canvas.toDataURL(mimeType, 0.95);
    lien.click();
  } catch (err) {
    error.value = "Impossible de télécharger le ticket en image";
  }
};

onMounted(() => {
  chargerTicket();
});
</script>

<template>
  <div class="ticket-page">
    <div class="background-glow"></div>

    <section v-if="loading" class="state-card">
      <div class="spinner"></div>
      <h1>Chargement du ticket...</h1>
      <p>Veuillez patienter pendant la récupération de votre ticket.</p>
    </section>

    <section v-else-if="error && !reservation" class="state-card error-state">
      <span class="eyebrow red">Erreur</span>
      <h1>Ticket introuvable</h1>
      <p>{{ error }}</p>

      <RouterLink to="/login" class="state-link">
        Retour à la connexion
      </RouterLink>
    </section>

    <main v-else-if="reservation" class="ticket-shell">
      <section class="hero-ticket">
        <div class="hero-left">
          <span class="eyebrow">Ticket client</span>
          <h1>Transport MEVN</h1>
          <p>Ticket de réservation à présenter au départ.</p>
        </div>

        <div class="hero-right">
          <span :class="badgeClassReservation(reservation.statut)">
            {{ reservation.statut }}
          </span>

          <span :class="badgeClassPaiement(reservation.statutPaiement)">
            {{ reservation.statutPaiement || "NON_PAYE" }}
          </span>
        </div>
      </section>

      <section ref="ticketCaptureRef" class="ticket-card">
        <div class="ticket-top">
          <div class="code-zone">
            <span>Code ticket</span>
            <strong>{{ reservation.codeTicket }}</strong>


          </div>

          <div :class="['status-panel', statutTicket.type]">
            <span>État du ticket</span>
            <strong>{{ statutTicket.titre }}</strong>
            <p>{{ statutTicket.texte }}</p>
          </div>
        </div>

        <div class="route-card">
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

        <section class="section-block">
          <div class="section-title">
            <span class="eyebrow blue">Client</span>
            <h2>Informations client</h2>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <span>Nom</span>
              <strong>{{ reservation.nomClient }}</strong>
            </div>

            <div class="info-item">
              <span>Téléphone</span>
              <strong>{{ reservation.telephone }}</strong>
            </div>
          </div>
        </section>

        <section class="section-block">
          <div class="section-title">
            <span class="eyebrow green">Trajet</span>
            <h2>Détails du voyage</h2>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <span>Date départ</span>
              <strong>{{ formatDate(reservation.trajet?.dateDepart) }}</strong>
            </div>

            <div class="info-item">
              <span>Bus</span>
              <strong>{{ reservation.trajet?.bus?.nomBus || "Non précisé" }}</strong>
            </div>

            <div class="info-item">
              <span>Immatriculation</span>
              <strong>
                {{ reservation.trajet?.bus?.immatriculation || "Non précisée" }}
              </strong>
            </div>

            <div class="info-item">
              <span>Nombre de places</span>
              <strong>{{ reservation.nombrePlaces }}</strong>
            </div>

            <div class="info-item">
              <span>Sièges</span>
              <strong class="seats">{{ formatSieges(reservation.sieges) }}</strong>
            </div>

            <div class="info-item">
              <span>Embarquement</span>
              <strong>
                <span :class="badgeClassEmbarquement(reservation.statutEmbarquement)">
                  {{ reservation.statutEmbarquement || "NON_UTILISE" }}
                </span>
              </strong>
            </div>
          </div>
        </section>

        <section class="amount-card">
          <div>
            <span>Montant total</span>
            <strong>{{ formatPrix(reservation.montantTotal) }}</strong>
          </div>

          <small>
            {{ reservation.nombrePlaces }} place(s) réservée(s)
          </small>
        </section>

        <section class="section-block">
          <div class="section-title">
            <span class="eyebrow yellow">Paiement</span>
            <h2>Informations paiement</h2>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <span>Statut paiement</span>
              <strong>
                <span :class="badgeClassPaiement(reservation.statutPaiement)">
                  {{ reservation.statutPaiement || "NON_PAYE" }}
                </span>
              </strong>
            </div>

            <div class="info-item">
              <span>Mode paiement</span>
              <strong>{{ formatModePaiement(reservation.modePaiement) }}</strong>
            </div>

            <div class="info-item">
              <span>Référence</span>
              <strong>{{ reservation.referencePaiement || "Non précisée" }}</strong>
            </div>

            <div class="info-item">
              <span>Date déclaration</span>
              <strong>{{ formatDate(reservation.dateDeclarationPaiement) }}</strong>
            </div>

            <div class="info-item">
              <span>Date validation</span>
              <strong>{{ formatDate(reservation.datePaiement) }}</strong>
            </div>
          </div>
        </section>

        <div class="ticket-note">
          <strong>Important</strong>
          <p>
            Présentez ce code ticket au départ. Le ticket est valide lorsque la
            réservation est confirmée et le paiement validé.
          </p>
        </div>
      </section>

      <div v-if="error && reservation" class="inline-error">
        {{ error }}
      </div>

      <div class="client-ticket-actions">
        <button class="print-button" @click="imprimerTicket">
          Imprimer
        </button>

        <button class="download-button" @click="telechargerTicketImage('png')">
          Télécharger PNG
        </button>

        <button class="download-button secondary" @click="telechargerTicketImage('jpg')">
          Télécharger JPG
        </button>
      </div>
    </main>
  </div>
</template>

<style scoped>
.ticket-page {
  position: relative;
  min-height: 100vh;
  padding: 28px;
  background:
    radial-gradient(circle at top left, rgba(37, 99, 235, 0.16), transparent 32%),
    radial-gradient(circle at top right, rgba(22, 163, 74, 0.13), transparent 30%),
    linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%);
}

.background-glow {
  position: fixed;
  inset: 0;
  background:
    linear-gradient(135deg, rgba(15, 23, 42, 0.04), transparent),
    radial-gradient(circle at bottom left, rgba(37, 99, 235, 0.10), transparent 36%);
  pointer-events: none;
}

.ticket-shell {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 980px;
  margin: 0 auto;
}

.hero-ticket {
  position: relative;
  overflow: hidden;
  display: flex;
  justify-content: space-between;
  gap: 18px;
  align-items: flex-start;
  margin-bottom: 18px;
  padding: 28px;
  color: white;
  border-radius: 30px;
  background: linear-gradient(135deg, #0f172a 0%, #1e40af 58%, #16a34a 100%);
  box-shadow: 0 28px 70px rgba(15, 23, 42, 0.22);
}

.hero-ticket::after {
  content: "";
  position: absolute;
  width: 280px;
  height: 280px;
  right: -120px;
  top: -140px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
}

.hero-left,
.hero-right {
  position: relative;
  z-index: 1;
}

.hero-left h1 {
  margin: 14px 0 8px;
  font-size: 38px;
  line-height: 1;
  letter-spacing: -0.05em;
}

.hero-left p {
  margin: 0;
  color: #dbeafe;
  font-weight: 700;
}

.hero-right {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.ticket-card,
.state-card {
  position: relative;
  z-index: 1;
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 30px;
  padding: 26px;
  box-shadow: 0 24px 70px rgba(15, 23, 42, 0.12);
}

.ticket-top {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 16px;
  margin-bottom: 18px;
}

.code-zone,
.status-panel {
  padding: 22px;
  border-radius: 24px;
}

.code-zone {
  text-align: center;
  color: white;
  background: linear-gradient(135deg, #0f172a, #1e3a8a);
}

.code-zone span,
.status-panel span,
.route-card span,
.info-item span,
.amount-card span {
  display: block;
  margin-bottom: 7px;
  color: #64748b;
  font-size: 12px;
  font-weight: 950;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.code-zone span {
  color: #bfdbfe;
}

.code-zone strong {
  display: block;
  font-size: 34px;
  letter-spacing: 1px;
  word-break: break-word;
}


.status-panel {
  border: 1px solid #e2e8f0;
  background: #f8fafc;
}

.status-panel strong {
  display: block;
  margin-bottom: 8px;
  color: #0f172a;
  font-size: 22px;
  letter-spacing: -0.03em;
}

.status-panel p {
  margin: 0;
  color: #64748b;
  font-weight: 750;
  line-height: 1.6;
}

.status-panel.success {
  background: #ecfdf5;
  border-color: #bbf7d0;
}

.status-panel.warning {
  background: #fffbeb;
  border-color: #fde68a;
}

.status-panel.danger {
  background: #fef2f2;
  border-color: #fecaca;
}

.route-card {
  display: grid;
  grid-template-columns: minmax(140px, auto) 1fr minmax(140px, auto);
  gap: 16px;
  align-items: center;
  padding: 20px;
  margin-bottom: 24px;
  border-radius: 24px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.route-card strong {
  display: block;
  color: #0f172a;
  font-size: 21px;
  letter-spacing: -0.03em;
}

.route-line {
  position: relative;
  height: 5px;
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
  width: 14px;
  height: 14px;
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

.section-block {
  margin-bottom: 24px;
}

.section-title {
  margin-bottom: 14px;
}

.section-title h2 {
  margin-top: 8px;
  color: #0f172a;
  font-size: 22px;
  letter-spacing: -0.03em;
}

.eyebrow {
  display: inline-flex;
  width: fit-content;
  border-radius: 999px;
  padding: 6px 11px;
  color: #dbeafe;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);
  font-size: 12px;
  font-weight: 950;
  letter-spacing: 0.06em;
  text-transform: uppercase;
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

.eyebrow.yellow {
  color: #92400e;
  background: #fffbeb;
  border-color: #fde68a;
}

.eyebrow.red {
  color: #b91c1c;
  background: #fef2f2;
  border-color: #fecaca;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.info-item {
  padding: 15px;
  border-radius: 18px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.info-item strong {
  display: block;
  color: #0f172a;
  line-height: 1.5;
  word-break: break-word;
}

.seats {
  color: #047857 !important;
  letter-spacing: 0.5px;
}

.amount-card {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  align-items: center;
  margin-bottom: 24px;
  padding: 22px;
  border-radius: 24px;
  background: linear-gradient(135deg, #ecfdf5, #eff6ff);
  border: 1px solid #bbf7d0;
}

.amount-card strong {
  display: block;
  color: #047857;
  font-size: 32px;
  letter-spacing: -0.04em;
}

.amount-card small {
  color: #64748b;
  font-weight: 850;
}

.ticket-note {
  padding: 16px;
  border-radius: 18px;
  color: #92400e;
  background: #fffbeb;
  border: 1px solid #fde68a;
}

.ticket-note strong {
  display: block;
  margin-bottom: 6px;
}

.ticket-note p {
  margin: 0;
  line-height: 1.65;
  font-weight: 750;
}

.client-ticket-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 18px;
}

.print-button,
.download-button,
.state-link {
  border: none;
  border-radius: 16px;
  padding: 14px 16px;
  color: white;
  font-weight: 950;
  cursor: pointer;
  text-align: center;
  text-decoration: none;
  transition: 0.2s ease;
}

.print-button {
  background: #2563eb;
}

.download-button {
  background: #0f172a;
}

.download-button.secondary {
  background: #16a34a;
}

.state-link:hover,
.print-button:hover,
.download-button:hover {
  transform: translateY(-1px);
  filter: brightness(0.98);
}

.badge {
  display: inline-flex;
  width: fit-content;
  border-radius: 999px;
  padding: 9px 12px;
  font-size: 12px;
  font-weight: 950;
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

.badge-blue {
  background: #dbeafe;
  color: #1d4ed8;
}

.badge-slate {
  background: #e2e8f0;
  color: #334155;
}

.state-card {
  max-width: 560px;
  margin: 12vh auto 0;
  text-align: center;
}

.state-card h1 {
  margin: 16px 0 8px;
  color: #0f172a;
  font-size: 32px;
  letter-spacing: -0.04em;
}

.state-card p {
  color: #64748b;
  line-height: 1.7;
  font-weight: 750;
  margin-bottom: 18px;
}

.error-state h1 {
  color: #b91c1c;
}

.spinner {
  width: 46px;
  height: 46px;
  margin: 0 auto 14px;
  border-radius: 999px;
  border: 4px solid #dbeafe;
  border-top-color: #2563eb;
  animation: spin 0.8s linear infinite;
}

.inline-error {
  margin-top: 16px;
  border-radius: 16px;
  padding: 14px 16px;
  color: #b91c1c;
  background: #fef2f2;
  border: 1px solid #fecaca;
  font-weight: 850;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 760px) {
  .ticket-page {
    padding: 16px;
  }

  .ticket-top,
  .route-card,
  .info-grid,
  .client-ticket-actions {
    grid-template-columns: 1fr;
  }

  .hero-ticket {
    flex-direction: column;
    padding: 24px;
  }

  .hero-left h1 {
    font-size: 31px;
  }

  .ticket-card {
    padding: 20px;
    border-radius: 26px;
  }

  .code-zone strong {
    font-size: 26px;
  }

  .route-card {
    text-align: left;
  }

  .amount-card {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media print {
  .ticket-page {
    background: white;
    padding: 0;
  }

  .background-glow,
  .hero-ticket,
  .client-ticket-actions,
  .inline-error {
    display: none !important;
  }

  .ticket-shell {
    max-width: none;
  }

  .ticket-card {
    box-shadow: none;
    border: none;
    border-radius: 0;
  }

  .ticket-top {
    grid-template-columns: 1fr;
  }

  .code-zone {
    background: #0f172a !important;
    color: white !important;
    print-color-adjust: exact;
  }
}
</style>
