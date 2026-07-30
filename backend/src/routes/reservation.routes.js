import express from "express";
import Reservation from "../models/Reservation.js";
import Trajet from "../models/Trajet.js";
import { protegerRoute } from "../middlewares/auth.middleware.js";
import { protegerClientRoute } from "../middlewares/client.auth.middleware.js";

const router = express.Router();

const MAX_PLACES_PAR_RESERVATION = 5;

const MODES_PAIEMENT_AUTORISES = [
  "ESPECES",
  "MVOLA",
  "ORANGE_MONEY",
  "AIRTEL_MONEY",
  "VIREMENT",
  "AUTRE"
];

const populationReservation = {
  path: "trajet",
  populate: {
    path: "bus",
    select: "nomBus immatriculation capacite"
  }
};

const normaliserCodeTicket = (codeTicket) => {
  return String(codeTicket || "").trim().toUpperCase();
};

const normaliserModePaiement = (modePaiement) => {
  return String(modePaiement || "ESPECES").trim().toUpperCase();
};

const nettoyerSieges = (sieges = []) => {
  return [
    ...new Set(
      sieges
        .map((siege) => Number(siege))
        .filter((siege) => Number.isInteger(siege) && siege > 0)
    )
  ].sort((a, b) => a - b);
};

const obtenirIdTrajet = (reservation) => {
  return reservation.trajet?._id || reservation.trajet;
};

const obtenirCapaciteBus = async (reservation) => {
  if (reservation.trajet?.bus?.capacite) {
    return Number(reservation.trajet.bus.capacite);
  }

  const trajetId = obtenirIdTrajet(reservation);

  if (!trajetId) return 0;

  const trajet = await Trajet.findById(trajetId).populate("bus");

  return Number(trajet?.bus?.capacite || 0);
};

const getSiegesOccupes = async (trajetId, reservationIdAExclure = null) => {
  const filtre = {
    trajet: trajetId,
    statut: { $ne: "ANNULEE" }
  };

  if (reservationIdAExclure) {
    filtre._id = { $ne: reservationIdAExclure };
  }

  const reservations = await Reservation.find(filtre).select("sieges");

  return nettoyerSieges(
    reservations.flatMap((reservation) => reservation.sieges || [])
  );
};

const getSiegesDisponibles = (capaciteBus, siegesOccupes = []) => {
  const occupes = new Set(nettoyerSieges(siegesOccupes));
  const siegesDisponibles = [];

  for (let siege = 1; siege <= capaciteBus; siege += 1) {
    if (!occupes.has(siege)) {
      siegesDisponibles.push(siege);
    }
  }

  return siegesDisponibles;
};

const attribuerSieges = (capaciteBus, siegesOccupes, nombrePlaces) => {
  return getSiegesDisponibles(capaciteBus, siegesOccupes).slice(
    0,
    Number(nombrePlaces)
  );
};

const genererCodeTicket = async () => {
  const annee = new Date().getFullYear();

  let codeTicket = "";
  let codeExiste = true;

  while (codeExiste) {
    const numero = Math.floor(100000 + Math.random() * 900000);
    codeTicket = `TMVN-${annee}-${numero}`;

    codeExiste = await Reservation.findOne({ codeTicket });
  }

  return codeTicket;
};

const completerSiegesReservation = async (reservation) => {
  if (reservation.statut === "ANNULEE") {
    return reservation;
  }

  const trajetId = obtenirIdTrajet(reservation);
  const capaciteBus = await obtenirCapaciteBus(reservation);
  const nombrePlaces = Number(reservation.nombrePlaces || 0);

  if (!trajetId || !capaciteBus || !nombrePlaces) {
    return reservation;
  }

  const siegesActuels = nettoyerSieges(reservation.sieges || []).filter(
    (siege) => siege <= capaciteBus
  );

  if (siegesActuels.length >= nombrePlaces) {
    const siegesNormalises = siegesActuels.slice(0, nombrePlaces);

    if (
      JSON.stringify(reservation.sieges || []) !==
      JSON.stringify(siegesNormalises)
    ) {
      reservation.sieges = siegesNormalises;
      await reservation.save();
    }

    return reservation;
  }

  const siegesOccupes = await getSiegesOccupes(trajetId, reservation._id);
  const siegesDisponibles = getSiegesDisponibles(capaciteBus, [
    ...siegesOccupes,
    ...siegesActuels
  ]);

  const siegesACompleter = siegesDisponibles.slice(
    0,
    nombrePlaces - siegesActuels.length
  );

  if (siegesActuels.length + siegesACompleter.length === nombrePlaces) {
    reservation.sieges = [...siegesActuels, ...siegesACompleter].sort(
      (a, b) => a - b
    );
    await reservation.save();
  }

  return reservation;
};

const completerInfosReservation = async (reservation) => {
  let modifie = false;

  if (!reservation.codeTicket) {
    reservation.codeTicket = await genererCodeTicket();
    modifie = true;
  }

  if (!reservation.statutEmbarquement) {
    reservation.statutEmbarquement = "NON_UTILISE";
    modifie = true;
  }

  if (!reservation.statutPaiement) {
    reservation.statutPaiement = "NON_PAYE";
    modifie = true;
  }

  if (!reservation.modePaiement) {
    reservation.modePaiement = "ESPECES";
    modifie = true;
  }

  if (modifie) {
    await reservation.save();
  }

  await completerSiegesReservation(reservation);

  return reservation;
};

const attribuerInfosManquantes = async () => {
  const reservationsIncompletes = await Reservation.find({
    $or: [
      { codeTicket: { $exists: false } },
      { codeTicket: null },
      { codeTicket: "" },
      { statutEmbarquement: { $exists: false } },
      { statutEmbarquement: null },
      { statutEmbarquement: "" },
      { statutPaiement: { $exists: false } },
      { statutPaiement: null },
      { statutPaiement: "" },
      { modePaiement: { $exists: false } },
      { modePaiement: null },
      { modePaiement: "" },
      { sieges: { $exists: false } },
      { sieges: { $size: 0 } }
    ]
  })
    .populate(populationReservation)
    .sort({ createdAt: 1 });

  for (const reservation of reservationsIncompletes) {
    await completerInfosReservation(reservation);
  }
};

const trouverTicket = async (codeTicket) => {
  const code = normaliserCodeTicket(codeTicket);

  return Reservation.findOne({ codeTicket: code }).populate(populationReservation);
};

const calculerDisponibiliteTrajet = async (trajet) => {
  const reservationsExistantes = await Reservation.find({
    trajet: trajet._id,
    statut: { $ne: "ANNULEE" }
  })
    .populate(populationReservation)
    .sort({ createdAt: 1 });

  for (const reservationExistante of reservationsExistantes) {
    await completerInfosReservation(reservationExistante);
  }

  const placesReservees = reservationsExistantes.reduce(
    (total, reservation) => total + Number(reservation.nombrePlaces),
    0
  );

  const siegesOccupes = await getSiegesOccupes(trajet._id);
  const siegesDisponibles = getSiegesDisponibles(
    trajet.bus.capacite,
    siegesOccupes
  );

  const capaciteBus = trajet.bus.capacite;
  const placesRestantes = Math.max(capaciteBus - placesReservees, 0);

  return {
    _id: trajet._id,
    depart: trajet.depart,
    arrivee: trajet.arrivee,
    dateDepart: trajet.dateDepart,
    dateArriveeEstimee: trajet.dateArriveeEstimee,
    prix: trajet.prix,
    distanceKm: trajet.distanceKm,
    dureeMinutes: trajet.dureeMinutes,
    statut: trajet.statut,
    bus: {
      _id: trajet.bus._id,
      nomBus: trajet.bus.nomBus,
      immatriculation: trajet.bus.immatriculation,
      capacite: capaciteBus
    },
    placesReservees,
    placesRestantes,
    siegesOccupes,
    siegesDisponibles,
    maxPlacesParReservation: MAX_PLACES_PAR_RESERVATION
  };
};

const creerReservation = async ({
  trajet,
  nomClient,
  telephone,
  nombrePlaces,
  clientId = null
}) => {
  if (!trajet || !nomClient || !telephone || !nombrePlaces) {
    const error = new Error("Tous les champs sont obligatoires");
    error.statusCode = 400;
    throw error;
  }

  if (nombrePlaces < 1) {
    const error = new Error("Le nombre de places doit être supérieur à 0");
    error.statusCode = 400;
    throw error;
  }

  if (nombrePlaces > MAX_PLACES_PAR_RESERVATION) {
    const error = new Error(
      `Vous ne pouvez pas réserver plus de ${MAX_PLACES_PAR_RESERVATION} places à la fois`
    );
    error.statusCode = 400;
    throw error;
  }

  const trajetExiste = await Trajet.findById(trajet).populate("bus");

  if (!trajetExiste) {
    const error = new Error("Trajet introuvable");
    error.statusCode = 404;
    throw error;
  }

  if (!trajetExiste.bus) {
    const error = new Error("Bus associé introuvable");
    error.statusCode = 404;
    throw error;
  }

  if (trajetExiste.statut !== "PLANIFIE") {
    const error = new Error("Ce trajet n’est plus disponible à la réservation");
    error.statusCode = 400;
    throw error;
  }

  const reservationsExistantes = await Reservation.find({
    trajet,
    statut: { $ne: "ANNULEE" }
  })
    .populate(populationReservation)
    .sort({ createdAt: 1 });

  for (const reservationExistante of reservationsExistantes) {
    await completerInfosReservation(reservationExistante);
  }

  const placesDejaReservees = reservationsExistantes.reduce(
    (total, reservation) => total + Number(reservation.nombrePlaces),
    0
  );

  const placesRestantes = trajetExiste.bus.capacite - placesDejaReservees;

  if (placesRestantes <= 0) {
    const error = new Error("Ce trajet est complet");
    error.statusCode = 400;
    error.placesRestantes = 0;
    throw error;
  }

  if (nombrePlaces > placesRestantes) {
    const error = new Error("Places insuffisantes");
    error.statusCode = 400;
    error.placesRestantes = placesRestantes;
    throw error;
  }

  const siegesOccupes = await getSiegesOccupes(trajet);
  const siegesAttribues = attribuerSieges(
    trajetExiste.bus.capacite,
    siegesOccupes,
    nombrePlaces
  );

  if (siegesAttribues.length < nombrePlaces) {
    const error = new Error("Sièges insuffisants pour ce trajet");
    error.statusCode = 400;
    throw error;
  }

  const montantTotal = nombrePlaces * trajetExiste.prix;
  const codeTicket = await genererCodeTicket();

  const reservation = await Reservation.create({
    client: clientId,
    trajet,
    codeTicket,
    nomClient,
    telephone,
    nombrePlaces,
    sieges: siegesAttribues,
    montantTotal,
    statut: "EN_ATTENTE",
    statutPaiement: "NON_PAYE",
    modePaiement: "ESPECES",
    referencePaiement: "",
    dateDeclarationPaiement: null,
    motifRefusPaiement: "",
    statutEmbarquement: "NON_UTILISE"
  });

  const reservationComplete = await Reservation.findById(
    reservation._id
  ).populate(populationReservation);

  return {
    reservation: reservationComplete,
    lienTicket: `/ticket/${codeTicket}`,
    sieges: siegesAttribues,
    placesRestantes: placesRestantes - nombrePlaces
  };
};

// Route publique : ticket client par code
router.get("/ticket/:codeTicket", async (req, res) => {
  try {
    const reservation = await trouverTicket(req.params.codeTicket);

    if (!reservation) {
      return res.status(404).json({
        message: "Ticket introuvable"
      });
    }

    await completerInfosReservation(reservation);

    const reservationComplete = await Reservation.findById(
      reservation._id
    ).populate(populationReservation);

    res.json(reservationComplete);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Client connecté : liste des trajets réservables
router.get("/client/trajets", protegerClientRoute, async (req, res) => {
  try {
    await attribuerInfosManquantes();

    const trajets = await Trajet.find({
      statut: "PLANIFIE"
    })
      .populate("bus")
      .sort({ dateDepart: 1 });

    const trajetsDisponibles = [];

    for (const trajet of trajets) {
      if (!trajet.bus) continue;

      const infos = await calculerDisponibiliteTrajet(trajet);

      if (infos.placesRestantes > 0) {
        trajetsDisponibles.push(infos);
      }
    }

    res.json(trajetsDisponibles);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Client connecté : disponibilité d’un trajet
router.get(
  "/client/trajets/:trajetId/disponibilite",
  protegerClientRoute,
  async (req, res) => {
    try {
      const trajet = await Trajet.findById(req.params.trajetId).populate("bus");

      if (!trajet) {
        return res.status(404).json({
          message: "Trajet introuvable"
        });
      }

      if (!trajet.bus) {
        return res.status(404).json({
          message: "Bus associé introuvable"
        });
      }

      if (trajet.statut !== "PLANIFIE") {
        return res.status(400).json({
          message: "Ce trajet n’est plus disponible à la réservation"
        });
      }

      const infos = await calculerDisponibiliteTrajet(trajet);

      res.json(infos);
    } catch (error) {
      res.status(500).json({
        message: error.message
      });
    }
  }
);

// Client connecté : créer sa réservation
router.post("/client", protegerClientRoute, async (req, res) => {
  try {
    const { trajet } = req.body;
    const nombrePlaces = Number(req.body.nombrePlaces);

    const resultat = await creerReservation({
      trajet,
      nomClient: req.client.nom,
      telephone: req.client.telephone,
      nombrePlaces,
      clientId: req.client._id
    });

    res.status(201).json({
      message: "Demande de réservation envoyée avec succès",
      ...resultat
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message,
      placesRestantes: error.placesRestantes
    });
  }
});

// Client connecté : ses réservations
router.get("/client/mes-reservations", protegerClientRoute, async (req, res) => {
  try {
    const reservations = await Reservation.find({
      client: req.client._id
    })
      .populate(populationReservation)
      .sort({ createdAt: -1 });

    res.json(reservations);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Client connecté : déclarer son paiement
router.patch(
  "/client/:id/declarer-paiement",
  protegerClientRoute,
  async (req, res) => {
    try {
      const modePaiement = normaliserModePaiement(req.body.modePaiement);
      const referencePaiement = String(req.body.referencePaiement || "").trim();

      if (!MODES_PAIEMENT_AUTORISES.includes(modePaiement)) {
        return res.status(400).json({
          message: "Mode de paiement invalide"
        });
      }

      if (!referencePaiement) {
        return res.status(400).json({
          message: "La référence du paiement est obligatoire"
        });
      }

      const reservation = await Reservation.findOne({
        _id: req.params.id,
        client: req.client._id
      }).populate(populationReservation);

      if (!reservation) {
        return res.status(404).json({
          message: "Réservation introuvable"
        });
      }

      await completerInfosReservation(reservation);

      if (reservation.statut === "ANNULEE") {
        return res.status(400).json({
          message: "Impossible de déclarer le paiement d’une réservation annulée"
        });
      }

      if (reservation.statutEmbarquement === "UTILISE") {
        return res.status(400).json({
          message: "Impossible de modifier le paiement d’un ticket déjà utilisé"
        });
      }

      if (reservation.statutPaiement === "PAYE") {
        return res.status(400).json({
          message: "Le paiement est déjà validé"
        });
      }

      reservation.statutPaiement = "EN_VERIFICATION";
      reservation.modePaiement = modePaiement;
      reservation.referencePaiement = referencePaiement;
      reservation.dateDeclarationPaiement = new Date();
      reservation.motifRefusPaiement = "";
      reservation.dateRefusPaiement = undefined;
      reservation.paiementRefusePar = undefined;

      await reservation.save();

      const reservationComplete = await Reservation.findById(
        reservation._id
      ).populate(populationReservation);

      res.json({
        message: "Paiement déclaré. Il attend la validation de l’admin.",
        reservation: reservationComplete
      });
    } catch (error) {
      res.status(500).json({
        message: error.message
      });
    }
  }
);

// Contrôle admin : vérifier un ticket
router.get("/controle-ticket/:codeTicket", protegerRoute, async (req, res) => {
  try {
    const reservation = await trouverTicket(req.params.codeTicket);

    if (!reservation) {
      return res.status(404).json({
        message: "Ticket introuvable"
      });
    }

    await completerInfosReservation(reservation);

    const reservationComplete = await Reservation.findById(
      reservation._id
    ).populate(populationReservation);

    res.json(reservationComplete);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Contrôle admin : valider l’embarquement
router.patch(
  "/controle-ticket/:codeTicket/valider",
  protegerRoute,
  async (req, res) => {
    try {
      const reservation = await trouverTicket(req.params.codeTicket);

      if (!reservation) {
        return res.status(404).json({
          message: "Ticket introuvable"
        });
      }

      await completerInfosReservation(reservation);

      if (reservation.statut === "ANNULEE") {
        return res.status(400).json({
          message: "Impossible de valider un ticket annulé"
        });
      }

      if (reservation.statut === "EN_ATTENTE") {
        return res.status(400).json({
          message: "La réservation doit être confirmée avant l’embarquement"
        });
      }

      if (reservation.statutPaiement !== "PAYE") {
        return res.status(400).json({
          message: "Le paiement doit être validé avant l’embarquement"
        });
      }

      if (reservation.statutEmbarquement === "UTILISE") {
        return res.status(400).json({
          message: "Ce ticket a déjà été utilisé",
          dateEmbarquement: reservation.dateEmbarquement
        });
      }

      if (!reservation.trajet) {
        return res.status(400).json({
          message: "Trajet associé introuvable"
        });
      }

      if (
        reservation.trajet.statut === "ANNULE" ||
        reservation.trajet.statut === "TERMINE"
      ) {
        return res.status(400).json({
          message: "Impossible de valider l’embarquement sur ce trajet"
        });
      }

      if (
        !reservation.sieges ||
        reservation.sieges.length !== Number(reservation.nombrePlaces)
      ) {
        return res.status(400).json({
          message: "Les sièges ne sont pas encore correctement attribués"
        });
      }

      reservation.statutEmbarquement = "UTILISE";
      reservation.dateEmbarquement = new Date();
      reservation.controlePar = req.user._id;

      await reservation.save();

      const reservationComplete = await Reservation.findById(
        reservation._id
      ).populate(populationReservation);

      res.json({
        message: "Embarquement validé avec succès",
        reservation: reservationComplete
      });
    } catch (error) {
      res.status(500).json({
        message: error.message
      });
    }
  }
);

// Admin : créer une réservation manuellement, au besoin
router.post("/", protegerRoute, async (req, res) => {
  try {
    const { trajet, nomClient, telephone } = req.body;
    const nombrePlaces = Number(req.body.nombrePlaces);

    const resultat = await creerReservation({
      trajet,
      nomClient,
      telephone,
      nombrePlaces
    });

    res.status(201).json({
      message: "Réservation créée avec succès",
      ...resultat
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message,
      placesRestantes: error.placesRestantes
    });
  }
});

// Admin : afficher toutes les réservations
router.get("/", protegerRoute, async (req, res) => {
  try {
    console.log("GET /api/reservations - chargement admin");

    // Chargement rapide : pas de correction automatique ici.
    // On retourne les 500 dernières réservations pour éviter le blocage.
    const reservations = await Reservation.find({})
      .sort({ createdAt: -1 })
      .limit(500)
      .populate(populationReservation)
      .maxTimeMS(10000)
      .lean();

    console.log(`GET /api/reservations - ${reservations.length} réservation(s)`);

    return res.json(reservations);
  } catch (error) {
    console.error("Erreur GET /api/reservations :", error.message);

    return res.status(500).json({
      message: error.message
    });
  }
});

// Admin : voir les places disponibles pour un trajet
router.get("/trajet/:trajetId/disponibilite", protegerRoute, async (req, res) => {
  try {
    const trajet = await Trajet.findById(req.params.trajetId).populate("bus");

    if (!trajet) {
      return res.status(404).json({
        message: "Trajet introuvable"
      });
    }

    if (!trajet.bus) {
      return res.status(404).json({
        message: "Bus associé introuvable"
      });
    }

    const infos = await calculerDisponibiliteTrajet(trajet);

    res.json({
      trajet: {
        id: infos._id,
        depart: infos.depart,
        arrivee: infos.arrivee,
        prix: infos.prix,
        statut: infos.statut
      },
      bus: {
        id: infos.bus._id,
        nomBus: infos.bus.nomBus,
        immatriculation: infos.bus.immatriculation,
        capacite: infos.bus.capacite
      },
      placesReservees: infos.placesReservees,
      placesRestantes: infos.placesRestantes,
      siegesOccupes: infos.siegesOccupes,
      siegesDisponibles: infos.siegesDisponibles,
      maxPlacesParReservation: infos.maxPlacesParReservation
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Admin : marquer une réservation comme payée
router.patch("/:id/marquer-paye", protegerRoute, async (req, res) => {
  try {
    const modePaiement = normaliserModePaiement(req.body.modePaiement);
    const referencePaiement = String(req.body.referencePaiement || "").trim();

    if (!MODES_PAIEMENT_AUTORISES.includes(modePaiement)) {
      return res.status(400).json({
        message: "Mode de paiement invalide"
      });
    }

    const reservation = await Reservation.findById(req.params.id).populate(
      populationReservation
    );

    if (!reservation) {
      return res.status(404).json({
        message: "Réservation introuvable"
      });
    }

    await completerInfosReservation(reservation);

    if (reservation.statut === "ANNULEE") {
      return res.status(400).json({
        message: "Impossible de marquer comme payée une réservation annulée"
      });
    }

    if (reservation.statutEmbarquement === "UTILISE") {
      return res.status(400).json({
        message: "Impossible de modifier le paiement d’un ticket déjà utilisé"
      });
    }

    reservation.statutPaiement = "PAYE";
    reservation.modePaiement = modePaiement;
    reservation.referencePaiement =
      referencePaiement || reservation.referencePaiement;
    reservation.datePaiement = new Date();
    reservation.paiementValidePar = req.user._id;
    reservation.motifRefusPaiement = "";
    reservation.dateRefusPaiement = undefined;
    reservation.paiementRefusePar = undefined;

    await reservation.save();

    const reservationComplete = await Reservation.findById(
      reservation._id
    ).populate(populationReservation);

    res.json({
      message: "Paiement validé avec succès",
      reservation: reservationComplete
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Admin : refuser une déclaration de paiement
router.patch("/:id/refuser-paiement", protegerRoute, async (req, res) => {
  try {
    const motifRefusPaiement = String(req.body.motifRefusPaiement || "").trim();

    const reservation = await Reservation.findById(req.params.id).populate(
      populationReservation
    );

    if (!reservation) {
      return res.status(404).json({
        message: "Réservation introuvable"
      });
    }

    await completerInfosReservation(reservation);

    if (reservation.statut === "ANNULEE") {
      return res.status(400).json({
        message: "Impossible de refuser le paiement d’une réservation annulée"
      });
    }

    if (reservation.statutEmbarquement === "UTILISE") {
      return res.status(400).json({
        message: "Impossible de modifier le paiement d’un ticket déjà utilisé"
      });
    }

    if (reservation.statutPaiement === "PAYE") {
      return res.status(400).json({
        message: "Impossible de refuser un paiement déjà validé"
      });
    }

    reservation.statutPaiement = "REFUSE";
    reservation.motifRefusPaiement =
      motifRefusPaiement || "Paiement non confirmé";
    reservation.dateRefusPaiement = new Date();
    reservation.paiementRefusePar = req.user._id;

    await reservation.save();

    const reservationComplete = await Reservation.findById(
      reservation._id
    ).populate(populationReservation);

    res.json({
      message: "Paiement refusé",
      reservation: reservationComplete
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Admin : liste rapide des réservations actives
// Cette route doit rester avant la route dynamique par id.
router.get("/admin-liste-rapide", protegerRoute, async (req, res) => {
  try {
    console.log("GET /api/reservations/admin-liste-rapide");

    const reservations = await Reservation.find({
      statutEmbarquement: { $ne: "UTILISE" }
    })
      .sort({ createdAt: -1 })
      .limit(500)
      .populate({
        path: "trajet",
        select: "depart arrivee dateDepart statut bus",
        populate: {
          path: "bus",
          select: "nomBus immatriculation capacite"
        }
      })
      .lean();

    console.log(
      `GET /api/reservations/admin-liste-rapide OK : ${reservations.length}`
    );

    return res.json(reservations);
  } catch (error) {
    console.error(
      "Erreur GET /api/reservations/admin-liste-rapide :",
      error.message
    );

    return res.status(500).json({
      message: error.message
    });
  }
});

// Admin : historique des réservations effectuées
// Cette route doit rester avant la route dynamique par id.
router.get("/historique-effectuees", protegerRoute, async (req, res) => {
  try {
    console.log("GET /api/reservations/historique-effectuees");

    const reservations = await Reservation.find({
      statutEmbarquement: "UTILISE"
    })
      .sort({ dateEmbarquement: -1, updatedAt: -1 })
      .limit(1000)
      .populate({
        path: "trajet",
        select: "depart arrivee dateDepart statut bus",
        populate: {
          path: "bus",
          select: "nomBus immatriculation capacite"
        }
      })
      .populate({
        path: "controlePar",
        select: "nom email"
      })
      .populate({
        path: "paiementValidePar",
        select: "nom email"
      })
      .lean();

    console.log(
      `GET /api/reservations/historique-effectuees OK : ${reservations.length}`
    );

    return res.json(reservations);
  } catch (error) {
    console.error(
      "Erreur GET /api/reservations/historique-effectuees :",
      error.message
    );

    return res.status(500).json({
      message: error.message
    });
  }
});

// Admin : afficher une réservation
router.get("/:id", protegerRoute, async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id).populate(
      populationReservation
    );

    if (!reservation) {
      return res.status(404).json({
        message: "Réservation introuvable"
      });
    }

    await completerInfosReservation(reservation);

    const reservationComplete = await Reservation.findById(
      reservation._id
    ).populate(populationReservation);

    res.json(reservationComplete);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Admin : confirmer une réservation
router.patch("/:id/confirmer", protegerRoute, async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id).populate(
      populationReservation
    );

    if (!reservation) {
      return res.status(404).json({
        message: "Réservation introuvable"
      });
    }

    await completerInfosReservation(reservation);

    if (reservation.statut === "ANNULEE") {
      return res.status(400).json({
        message: "Impossible de confirmer une réservation annulée"
      });
    }

    if (reservation.statutPaiement !== "PAYE") {
      return res.status(400).json({
        message: "Le paiement doit être validé avant de confirmer la réservation"
      });
    }

    reservation.statut = "CONFIRMEE";
    await reservation.save();

    const reservationComplete = await Reservation.findById(
      reservation._id
    ).populate(populationReservation);

    res.json({
      message: "Réservation confirmée",
      reservation: reservationComplete
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Admin : annuler une réservation
router.patch("/:id/annuler", protegerRoute, async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id).populate(
      populationReservation
    );

    if (!reservation) {
      return res.status(404).json({
        message: "Réservation introuvable"
      });
    }

    if (reservation.statutEmbarquement === "UTILISE") {
      return res.status(400).json({
        message: "Impossible d’annuler une réservation déjà utilisée"
      });
    }

    reservation.statut = "ANNULEE";
    reservation.sieges = [];
    await reservation.save();

    res.json({
      message: "Réservation annulée",
      reservation
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Admin : supprimer une réservation
router.delete("/:id", protegerRoute, async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({
        message: "Réservation introuvable"
      });
    }

    if (reservation.statutEmbarquement === "UTILISE") {
      return res.status(400).json({
        message: "Impossible de supprimer une réservation déjà utilisée"
      });
    }

    await Reservation.findByIdAndDelete(req.params.id);

    res.json({
      message: "Réservation supprimée avec succès"
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

export default router;
