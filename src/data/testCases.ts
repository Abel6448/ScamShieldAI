import type { TestCase } from "../types";

export const TEST_CASES: TestCase[] = [
  {
    id: "test-1",
    title: "Fake lottery / reward scam",
    inputType: "message",
    content:
      "Congratulations! You have been selected for a ₹50,000 cash reward. Claim immediately by clicking http://reward-claim-bonus.xyz/verify and provide your OTP to confirm your identity.",
    expectedCategory: "Phishing",
    expectedLevel: "CRITICAL",
  },
  {
    id: "test-2",
    title: "Fake job offer requesting registration fee",
    inputType: "job",
    content:
      "Dear candidate, you have been selected for a work-from-home position earning ₹45,000 per month. Pay a refundable registration fee of ₹2,500 to complete verification. Limited vacancies, no interview required.",
    expectedCategory: "Fake Job Offer",
    expectedLevel: "HIGH",
  },
  {
    id: "test-3",
    title: "UPI payment scam",
    inputType: "payment",
    content:
      "Dear customer, a payment of ₹1 is pending on your UPI account. Complete it immediately by entering your UPI PIN or your account will be blocked within 10 minutes.",
    expectedCategory: "Payment / UPI Fraud",
    expectedLevel: "CRITICAL",
  },
  {
    id: "test-4",
    title: "Bank phishing message requesting OTP",
    inputType: "message",
    content:
      "Your bank account will be blocked today. Verify your account immediately by clicking this link and entering your OTP to prevent permanent suspension.",
    expectedCategory: "Phishing",
    expectedLevel: "CRITICAL",
  },
  {
    id: "test-5",
    title: "Normal legitimate message",
    inputType: "message",
    content: "Hey, I'll be about 10 minutes late — traffic on the highway. See you at the cafe!",
    expectedCategory: "Uncategorized / Likely Legitimate",
    expectedLevel: "LOW",
  },
  {
    id: "test-6",
    title: "Suspicious URL",
    inputType: "url",
    content: "http://secure-paypal-verify.account-update.top/login",
    expectedCategory: "Malicious Link",
    expectedLevel: "HIGH",
  },
];
