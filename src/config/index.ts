export const config = {
  port: parseInt(process.env.PORT || "3000", 10),
  databaseUrl: process.env.DATABASE_URL || "",

  // Pricing service settings
  pricing: {
    markup: 1.1,
    taxRate: 0.2,
    failureThreshold: 40,     // random number < 40 = failure
    timeoutMs: 1500,          // treat as failure if no response in 1.5s
    retries: 5,               // max 5 total attempts
    minRetryDelay: 200,       // 200ms base delay
    maxRetryDelay: 2000,      // cap at 2s
  },
};
