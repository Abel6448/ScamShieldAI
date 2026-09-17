import type { IndicatorSeverity } from "../types";

export interface IndicatorRule {
  id: string;
  title: string;
  severity: IndicatorSeverity;
  weight: number;
  explanation: string;
  patterns: RegExp[];
}

/**
 * Each rule is a weighted regex-based detector. Weights are additive and then
 * passed through a saturating curve in the scoring engine, so several
 * medium-weight hits compound the way a real multi-signal scam message would.
 */
export const INDICATOR_RULES: IndicatorRule[] = [
  // --- Credential harvesting (highest weight: irreversible, immediate harm) ---
  {
    id: "credential-otp",
    title: "OTP / Verification Code Request",
    severity: "HIGH",
    weight: 30,
    explanation:
      "Asks the recipient to share a one-time password or verification code. Legitimate organizations never ask you to share an OTP with anyone.",
    patterns: [/\botp\b/i, /verification code/i, /one[\s-]?time password/i, /security code/i],
  },
  {
    id: "credential-pin-cvv",
    title: "PIN / CVV / Password Request",
    severity: "HIGH",
    weight: 32,
    explanation:
      "Requests a PIN, CVV, password, or login credentials directly — a hallmark of credential-phishing attacks.",
    patterns: [/\bpin\b/i, /\bcvv\b/i, /\bpassword\b/i, /login credentials?/i, /\batm\s*pin\b/i],
  },

  // --- Financial requests ---
  {
    id: "financial-transfer",
    title: "Money Transfer / Payment Request",
    severity: "HIGH",
    weight: 22,
    explanation:
      "Asks for money to be sent, transferred, or paid, often before any service or reward is actually delivered.",
    patterns: [/send money/i, /transfer (the )?(amount|funds|money)/i, /\bupi\b/i, /pay(ment)? of ₹?\$?\d/i, /processing (fee|charge)/i, /registration fee/i, /security deposit/i, /refundable fee/i],
  },
  {
    id: "financial-bank",
    title: "Bank Account / Refund Reference",
    severity: "MEDIUM",
    weight: 12,
    explanation:
      "References a bank account, refund, or financial action, which scammers frequently use as a pretext.",
    patterns: [/bank account/i, /\brefund\b/i, /account (will be|has been) (blocked|suspended|frozen)/i, /debited/i],
  },

  // --- Urgency / pressure ---
  {
    id: "urgency-time",
    title: "Urgency / Time Pressure",
    severity: "MEDIUM",
    weight: 14,
    explanation:
      "Creates artificial time pressure ('immediately', 'within X minutes') to stop the recipient from thinking it through or verifying independently.",
    patterns: [/immediately/i, /act now/i, /\burgent(ly)?\b/i, /within \d+\s*(minutes?|hours?|hrs?)/i, /right away/i, /expires? (today|soon|in)/i, /last chance/i],
  },
  {
    id: "urgency-threat",
    title: "Threat of Negative Consequence",
    severity: "HIGH",
    weight: 20,
    explanation:
      "Threatens a negative consequence (blocked account, legal action, penalty) to pressure quick, unverified action — classic social-engineering fear tactic.",
    patterns: [/will be blocked/i, /account (will be )?(suspended|terminated|deactivated)/i, /legal action/i, /penalty/i, /suspend(ed)? permanently/i, /failure to comply/i],
  },

  // --- Reward / lottery ---
  {
    id: "reward-prize",
    title: "Unrealistic Reward / Prize",
    severity: "MEDIUM",
    weight: 18,
    explanation:
      "Announces an unexpected prize, lottery win, or cashback that the recipient never entered for — a common lure to obtain excitement-driven compliance.",
    patterns: [/congratulations/i, /you('| ha)ve (been selected|won)/i, /\blottery\b/i, /\bjackpot\b/i, /cash(back)? (reward|prize)/i, /free gift/i, /guaranteed (income|returns?)/i, /claim your (reward|prize)/i],
  },

  // --- Job scam indicators ---
  {
    id: "job-wfh",
    title: "Unverified Work-From-Home Offer",
    severity: "MEDIUM",
    weight: 22,
    explanation:
      "Advertises easy, high-paying work-from-home work with little to no vetting — a frequent setup for advance-fee job scams.",
    patterns: [/work[\s-]from[\s-]home/i, /easy money/i, /earn (up to )?₹?\$?\d/i, /no interview/i, /guaranteed salary/i, /limited vacanc(y|ies)/i, /part[\s-]time job/i],
  },

  // --- Impersonation ---
  {
    id: "impersonation-authority",
    title: "Authority / Organization Impersonation",
    severity: "MEDIUM",
    weight: 10,
    explanation:
      "Invokes a bank, government body, courier, or support team to borrow their authority and make the request seem legitimate.",
    patterns: [/\b(bank|police|income tax|government|customs|courier|customer (support|care)|account department)\b/i],
  },

  // --- Link / click pressure ---
  {
    id: "link-click",
    title: "Suspicious Link / Click Request",
    severity: "HIGH",
    weight: 18,
    explanation:
      "Directs the recipient to click a link, frequently paired with urgency or a credential request — the standard phishing delivery mechanism.",
    patterns: [/\bclick(ing)?\b/i, /https?:\/\/\S+/i, /\bbit\.ly\b|\btinyurl\b|\bt\.co\b/i],
  },

  // --- Secrecy / manipulation ---
  {
    id: "social-secrecy",
    title: "Secrecy / Isolation Pressure",
    severity: "MEDIUM",
    weight: 10,
    explanation:
      "Asks the recipient to keep the matter confidential or act without telling anyone else — reduces the chance someone else spots the scam.",
    patterns: [/do not (tell|share|inform)/i, /keep this (confidential|secret|between us)/i, /don't discuss this with/i],
  },
];

export const IP_ADDRESS_PATTERN = /^(\d{1,3}\.){3}\d{1,3}/;
export const SUSPICIOUS_TLDS = ["zip", "xyz", "top", "click", "gq", "tk", "ml", "cf", "work", "loan", "men", "date", "review"];
export const URL_SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rebrand.ly", "cutt.ly"];
export const MISLEADING_KEYWORDS = ["paypal", "amazon", "bank", "verify", "secure", "account", "login", "update", "gov", "irs"];
