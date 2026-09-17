import type { InputType } from "../types";

export interface SampleExample {
  label: string;
  inputType: InputType;
  content: string;
}

export const SAMPLE_EXAMPLES: SampleExample[] = [
  {
    label: "Try a phishing example",
    inputType: "message",
    content:
      "Congratulations! You have been selected for a ₹50,000 cash reward. Claim immediately by clicking http://reward-claim-bonus.xyz/verify and provide your OTP to confirm your identity.",
  },
  {
    label: "Try a fake job example",
    inputType: "job",
    content:
      "Dear candidate, you have been selected for a work-from-home data entry position earning ₹45,000 per month. No interview required. Pay a refundable registration fee of ₹2,500 to complete your onboarding and receive your starter kit.",
  },
  {
    label: "Try a payment scam example",
    inputType: "payment",
    content:
      "Your electricity bill payment has failed and your connection will be disconnected today. Complete the pending UPI payment of ₹9 immediately by clicking the link and entering your PIN to avoid disconnection.",
  },
];

export const URL_EXAMPLE = "http://secure-paypal-verify.account-update.top/login";

export const LEGITIMATE_EXAMPLE =
  "Hey, I'll be about 10 minutes late — traffic on the highway. See you at the cafe!";
