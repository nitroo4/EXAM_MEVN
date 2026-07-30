import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Client from "../models/Client.js";
import { protegerRoute } from "../middlewares/auth.middleware.js";

const router = express.Router();

const genererTokenAdmin = (userId) => {
  return jwt.sign(
    {
      id: userId,
      type: "ADMIN"
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

const genererTokenClient = (clientId) => {
  return jwt.sign(
    {
      id: clientId,
      type: "CLIENT"
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

const echapperRegex = (texte) => {
  return String(texte || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const regexEmail = (email) => {
  return new RegExp(`^${echapperRegex(String(email || "").trim())}$`, "i");
};

const normaliserEmail = (email) => {
  return String(email || "").trim().toLowerCase();
};

const estEmailGmail = (email) => {
  return /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(String(email || "").trim());
};

const crypterMotDePasse = async (motDePasse) => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(motDePasse, salt);
};

// Créer le premier admin
router.post("/register", async (req, res) => {
  try {
    const nom = String(req.body.nom || "").trim();
    const email = normaliserEmail(req.body.email);
    const motDePasse = String(req.body.motDePasse || "");

    if (!nom || !email || !motDePasse) {
      return res.status(400).json({
        message: "Veuillez remplir tous les champs"
      });
    }

    if (!estEmailGmail(email)) {
      return res.status(400).json({
        message: "L’email doit être une adresse Gmail valide qui se termine par @gmail.com"
      });
    }

    if (motDePasse.length < 6) {
      return res.status(400).json({
        message: "Le mot de passe doit contenir au moins 6 caractères"
      });
    }

    const utilisateurExiste = await User.findOne({ email: regexEmail(email) });

    if (utilisateurExiste) {
      return res.status(400).json({
        message: "Cet email est déjà utilisé"
      });
    }

    const nombreUtilisateurs = await User.countDocuments();

    if (nombreUtilisateurs > 0) {
      return res.status(403).json({
        message: "La création d’un nouvel admin est désactivée"
      });
    }

    const motDePasseCrypte = await crypterMotDePasse(motDePasse);

    const user = await User.create({
      nom,
      email,
      motDePasse: motDePasseCrypte,
      role: "ADMIN"
    });

    const token = genererTokenAdmin(user._id);

    res.status(201).json({
      message: "Admin créé avec succès",
      type: "ADMIN",
      token,
      user: {
        id: user._id,
        nom: user.nom,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Connexion unique : admin ou client
router.post("/login", async (req, res) => {
  try {
    const email = normaliserEmail(req.body.email);
    const motDePasse = String(req.body.motDePasse || "");

    if (!email || !motDePasse) {
      return res.status(400).json({
        message: "Veuillez entrer l’email et le mot de passe"
      });
    }

    if (!estEmailGmail(email)) {
      return res.status(400).json({
        message: "L’email doit être une adresse Gmail valide qui se termine par @gmail.com"
      });
    }

    const user = await User.findOne({ email: regexEmail(email) });

    if (user) {
      const motDePasseValide = await bcrypt.compare(
        motDePasse,
        user.motDePasse
      );

      if (!motDePasseValide) {
        return res.status(401).json({
          message: "Email ou mot de passe incorrect"
        });
      }

      const token = genererTokenAdmin(user._id);

      return res.json({
        message: "Connexion administrateur réussie",
        type: "ADMIN",
        token,
        user: {
          id: user._id,
          nom: user.nom,
          email: user.email,
          role: user.role
        }
      });
    }

    const client = await Client.findOne({ email: regexEmail(email) });

    if (!client) {
      return res.status(401).json({
        message: "Email ou mot de passe incorrect"
      });
    }

    if (client.statut === "BLOQUE") {
      return res.status(403).json({
        message: "Compte client bloqué"
      });
    }

    const motDePasseClientValide = await bcrypt.compare(
      motDePasse,
      client.motDePasse
    );

    if (!motDePasseClientValide) {
      return res.status(401).json({
        message: "Email ou mot de passe incorrect"
      });
    }

    const token = genererTokenClient(client._id);

    return res.json({
      message: "Connexion client réussie",
      type: "CLIENT",
      token,
      client: {
        id: client._id,
        nom: client.nom,
        email: client.email,
        telephone: client.telephone,
        statut: client.statut
      }
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Mot de passe oublié : réinitialiser admin ou client
// Version simple pour projet local : pas d’envoi email.
router.post("/reinitialiser-mot-de-passe", async (req, res) => {
  try {
    const typeCompte = String(req.body.typeCompte || "").trim().toUpperCase();
    const email = normaliserEmail(req.body.email);
    const nouveauMotDePasse = String(req.body.nouveauMotDePasse || "");
    const confirmationMotDePasse = String(
      req.body.confirmationMotDePasse || ""
    );

    if (!typeCompte || !email || !nouveauMotDePasse || !confirmationMotDePasse) {
      return res.status(400).json({
        message: "Veuillez remplir tous les champs"
      });
    }

    if (!estEmailGmail(email)) {
      return res.status(400).json({
        message: "L’email doit être une adresse Gmail valide qui se termine par @gmail.com"
      });
    }

    if (!["ADMIN", "CLIENT"].includes(typeCompte)) {
      return res.status(400).json({
        message: "Type de compte invalide"
      });
    }

    if (nouveauMotDePasse.length < 6) {
      return res.status(400).json({
        message: "Le nouveau mot de passe doit contenir au moins 6 caractères"
      });
    }

    if (nouveauMotDePasse !== confirmationMotDePasse) {
      return res.status(400).json({
        message: "La confirmation du mot de passe ne correspond pas"
      });
    }

    const compte =
      typeCompte === "ADMIN"
        ? await User.findOne({ email: regexEmail(email) })
        : await Client.findOne({ email: regexEmail(email) });

    if (!compte) {
      return res.status(404).json({
        message: "Aucun compte trouvé avec cet email"
      });
    }

    compte.motDePasse = await crypterMotDePasse(nouveauMotDePasse);
    await compte.save();

    return res.json({
      message:
        typeCompte === "ADMIN"
          ? "Mot de passe administrateur réinitialisé avec succès"
          : "Mot de passe utilisateur réinitialisé avec succès"
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Profil connecté
router.get("/me", protegerRoute, async (req, res) => {
  res.json({
    user: req.user
  });
});

// Modifier le mot de passe admin connecté
router.put("/changer-mot-de-passe", protegerRoute, async (req, res) => {
  try {
    const { ancienMotDePasse, nouveauMotDePasse, confirmationMotDePasse } =
      req.body;

    if (!ancienMotDePasse || !nouveauMotDePasse || !confirmationMotDePasse) {
      return res.status(400).json({
        message: "Veuillez remplir tous les champs"
      });
    }

    if (nouveauMotDePasse.length < 6) {
      return res.status(400).json({
        message: "Le nouveau mot de passe doit contenir au moins 6 caractères"
      });
    }

    if (nouveauMotDePasse !== confirmationMotDePasse) {
      return res.status(400).json({
        message: "La confirmation du mot de passe ne correspond pas"
      });
    }

    if (ancienMotDePasse === nouveauMotDePasse) {
      return res.status(400).json({
        message: "Le nouveau mot de passe doit être différent de l’ancien"
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "Utilisateur introuvable"
      });
    }

    const ancienMotDePasseValide = await bcrypt.compare(
      ancienMotDePasse,
      user.motDePasse
    );

    if (!ancienMotDePasseValide) {
      return res.status(401).json({
        message: "Ancien mot de passe incorrect"
      });
    }

    user.motDePasse = await crypterMotDePasse(nouveauMotDePasse);

    await user.save();

    res.json({
      message: "Mot de passe modifié avec succès"
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

export default router;
