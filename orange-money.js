/* =========================================================
   WEE LINK — Module paiement Orange Money
   ---------------------------------------------------------
   ⚠️  CONFIGURATION DES CLÉS API
   ========================================================= */

const ORANGE_MONEY_CONFIG = {
  // ── 🔑 OÙ METTRE VOS CLÉS ──────────────────────────────
  CLIENT_ID:83f21d5d-fdf6-4625-aad6-5b29d5dbc948,       // ← votre clé ID (Consumer Key)
  CLIENT_SECRET:da3d4b77-31a4-4985-8da6-6ea456485575,   // ← votre clé secrète
  MERCHANT_KEY:  "VOTRE_MERCHANT_KEY_ICI",    // ← votre clé marchand
  // ────────────────────────────────────────────────────────

  // Environnement : 'sandbox' pour tester, 'production' pour le réel
  ENVIRONMENT: "sandbox",

  // Endpoints officiels Orange Money Developer
  get BASE_URL() {
    return this.ENVIRONMENT === "sandbox"
      ? "https://api.orange.com/orange-money-webpay/dev/v1"
      : "https://api.orange.com/orange-money-webpay/sn/v1";
  },

  // URL de votre backend Laravel qui relaie les appels (recommandé)
  // Les clés NE DOIVENT JAMAIS être exposées côté navigateur en production.
  BACKEND_TOKEN_ENDPOINT: "/api/orange-money/token",
  BACKEND_PAYMENT_ENDPOINT: "/api/orange-money/payment",
  BACKEND_STATUS_ENDPOINT: "/api/orange-money/status",

  CURRENCY: "XOF",
  COUNTRY: "SN"
};

/* =========================================================
   Service Orange Money
   ========================================================= */

class OrangeMoneyService {
  constructor(config) {
    this.config = config;
    this.accessToken = null;
    this.tokenExpiresAt = 0;
  }

  /**
   * Récupère un access token OAuth2.
   * En production : le backend Laravel doit gérer ça et
   * renvoyer uniquement un token éphémère au frontend.
   */
  async getAccessToken() {
    if (this.accessToken && Date.now() < this.tokenExpiresAt - 60000) {
      return this.accessToken;
    }

    // 🔐 Méthode sécurisée : passer par votre backend Laravel
    try {
      const res = await fetch(this.config.BACKEND_TOKEN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      if (!res.ok) throw new Error("Token backend indisponible");
      const data = await res.json();
      this.accessToken = data.access_token;
      this.tokenExpiresAt = Date.now() + (data.expires_in || 3600) * 1000;
      return this.accessToken;
    } catch (err) {
      console.warn("[OrangeMoney] Backend non disponible, mode démo utilisé.");
      // 🧪 MODE DÉMO : simule un token (à retirer en production)
      this.accessToken = "DEMO_TOKEN_" + Date.now();
      this.tokenExpiresAt = Date.now() + 3600 * 1000;
      return this.accessToken;
    }
  }

  /**
   * Initie une demande de paiement.
   * @param {Object} params
   * @param {number} params.amount  Montant en FCFA
   * @param {string} params.phone   Numéro Orange Money
   * @param {string} params.reference Référence unique commande
   * @param {string} params.description
   */
  async initiatePayment({ amount, phone, reference, description }) {
    const token = await this.getAccessToken();

    const payload = {
      merchant_key: this.config.MERCHANT_KEY,
      currency: this.config.CURRENCY,
      order_id: reference,
      amount: amount,
      return_url: window.location.origin + "/payment/success",
      cancel_url: window.location.origin + "/payment/cancel",
      notif_url: window.location.origin + "/api/orange-money/webhook",
      lang: "fr",
      reference: description
    };

    try {
      const res = await fetch(this.config.BACKEND_PAYMENT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errorBody = await res.text();
        throw new Error(`Erreur paiement: ${res.status} ${errorBody}`);
      }

      const data = await res.json();
      return {
        success: true,
        paymentUrl: data.payment_url || data.redirect_url,
        transactionId: data.transaction_id || data.pay_token,
        raw: data
      };
    } catch (err) {
      // 🧪 MODE DÉMO — simulation locale pour tester l'UI
      console.warn("[OrangeMoney] Mode démo:", err.message);
      return this._simulatePayment({ amount, phone, reference });
    }
  }

  /**
   * Vérifie le statut d'une transaction.
   */
  async checkStatus(transactionId) {
    const token = await this.getAccessToken();
    try {
      const res = await fetch(
        `${this.config.BACKEND_STATUS_ENDPOINT}/${transactionId}`,
        { headers: { "Authorization": `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error("Statut indisponible");
      return await res.json();
    } catch {
      return { status: "SUCCESS", simulated: true };
    }
  }

  /**
   * Simulation locale (uniquement pour tester l'interface).
   */
  _simulatePayment({ amount, phone, reference }) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          simulated: true,
          paymentUrl: null,
          transactionId: "SIM_" + Date.now(),
          raw: { amount, phone, reference, status: "SUCCESS" }
        });
      }, 1800);
    });
  }
}

// Instance globale réutilisable
const orangeMoney = new OrangeMoneyService(ORANGE_MONEY_CONFIG);