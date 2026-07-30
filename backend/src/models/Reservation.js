import mongoose from "mongoose";

const reservationSchema = new mongoose.Schema(
  {
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client"
    },
    trajet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trajet",
      required: true
    },
    codeTicket: {
      type: String,
      required: true,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true
    },
    nomClient: {
      type: String,
      required: true
    },
    telephone: {
      type: String,
      required: true
    },
    nombrePlaces: {
      type: Number,
      required: true,
      min: 1
    },
    sieges: {
      type: [Number],
      default: []
    },
    montantTotal: {
      type: Number,
      required: true
    },
    statut: {
      type: String,
      enum: ["EN_ATTENTE", "CONFIRMEE", "ANNULEE"],
      default: "EN_ATTENTE"
    },
    statutPaiement: {
      type: String,
      enum: ["NON_PAYE", "EN_VERIFICATION", "PAYE", "REFUSE"],
      default: "NON_PAYE"
    },
    modePaiement: {
      type: String,
      enum: [
        "ESPECES",
        "MVOLA",
        "ORANGE_MONEY",
        "AIRTEL_MONEY",
        "VIREMENT",
        "AUTRE"
      ],
      default: "ESPECES"
    },
    referencePaiement: {
      type: String,
      trim: true,
      default: ""
    },
    dateDeclarationPaiement: {
      type: Date
    },
    datePaiement: {
      type: Date
    },
    paiementValidePar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    motifRefusPaiement: {
      type: String,
      trim: true,
      default: ""
    },
    dateRefusPaiement: {
      type: Date
    },
    paiementRefusePar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    statutEmbarquement: {
      type: String,
      enum: ["NON_UTILISE", "UTILISE"],
      default: "NON_UTILISE"
    },
    dateEmbarquement: {
      type: Date
    },
    controlePar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  { timestamps: true }
);

export default mongoose.model("Reservation", reservationSchema);
