import express from "express";
import axios from "axios";

const router = express.Router();

const villes = [
  {
    nom: "Antananarivo",
    lat: -18.8792,
    lng: 47.5079,
    alias: ["tana"]
  },
  {
    nom: "Toamasina",
    lat: -18.1492,
    lng: 49.4023,
    alias: ["tamatave"]
  },
  {
    nom: "Mahajanga",
    lat: -15.7167,
    lng: 46.3167,
    alias: ["majunga"]
  },
  {
    nom: "Antsirabe",
    lat: -19.8667,
    lng: 47.0333,
    alias: []
  },
  {
    nom: "Fianarantsoa",
    lat: -21.4536,
    lng: 47.0858,
    alias: []
  },
  {
    nom: "Tuléar",
    lat: -23.35,
    lng: 43.6667,
    alias: ["toliara"]
  }
];

const normaliser = (texte) => {
  return texte
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
};

const trouverVille = (nomVille) => {
  const nomNormalise = normaliser(nomVille);

  return villes.find((ville) => {
    const nomPrincipal = normaliser(ville.nom);
    const alias = ville.alias.map((item) => normaliser(item));

    return nomPrincipal === nomNormalise || alias.includes(nomNormalise);
  });
};

router.get("/itineraire", async (req, res) => {
  try {
    const { depart, arrivee } = req.query;

    if (!depart || !arrivee) {
      return res.status(400).json({
        message: "Départ et arrivée sont obligatoires"
      });
    }

    const villeDepart = trouverVille(depart);
    const villeArrivee = trouverVille(arrivee);

    if (!villeDepart || !villeArrivee) {
      return res.status(404).json({
        message: "Ville de départ ou d’arrivée non reconnue"
      });
    }

    const response = await axios.post(
      "https://api.openrouteservice.org/v2/directions/driving-car/geojson",
      {
        coordinates: [
          [villeDepart.lng, villeDepart.lat],
          [villeArrivee.lng, villeArrivee.lat]
        ]
      },
      {
        headers: {
          Authorization: process.env.ORS_API_KEY,
          "Content-Type": "application/json"
        }
      }
    );

    const feature = response.data.features[0];

    const coordinates = feature.geometry.coordinates;
    const distanceKm = Math.round(feature.properties.summary.distance / 1000);
    const dureeMinutes = Math.round(feature.properties.summary.duration / 60);

    const nombrePointsSouhaite = 15;
    const interval = Math.ceil(coordinates.length / nombrePointsSouhaite);

    let pointsSelectionnes = coordinates.filter((_, index) => {
      return index % interval === 0;
    });

    const dernierPoint = coordinates[coordinates.length - 1];

    const dernierPointDejaAjoute =
      pointsSelectionnes[pointsSelectionnes.length - 1][0] === dernierPoint[0] &&
      pointsSelectionnes[pointsSelectionnes.length - 1][1] === dernierPoint[1];

    if (!dernierPointDejaAjoute) {
      pointsSelectionnes.push(dernierPoint);
    }

    const itineraire = pointsSelectionnes.map((coord, index) => {
      const progression = index / (pointsSelectionnes.length - 1);

      let ville = "En route";

      if (index === 0) {
        ville = villeDepart.nom;
      }

      if (index === pointsSelectionnes.length - 1) {
        ville = villeArrivee.nom;
      }

      return {
        lat: coord[1],
        lng: coord[0],
        ville,
        kmDepuisDepart: Math.round(distanceKm * progression)
      };
    });

    res.json({
      depart: villeDepart.nom,
      arrivee: villeArrivee.nom,
      distanceKm,
      dureeMinutes,
      itineraire
    });
  } catch (error) {
    res.status(500).json({
      message: "Erreur lors du calcul de l’itinéraire avec OpenRouteService",
      detail: error.response?.data || error.message
    });
  }
});

export default router;