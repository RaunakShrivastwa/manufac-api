import pRetry, { AbortError } from "p-retry";
import { config } from "./index";

interface PricingResult {
  markup: number;
  taxRate: number;
}

async function fetchPricing(): Promise<PricingResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.pricing.timeoutMs);

  let res: Response;
  try {
    res = await fetch(
      "https://www.randomnumberapi.com/api/v1.0/random?min=0&max=100&count=1",
      { signal: controller.signal }
    );
  } catch {
    clearTimeout(timer);
    throw new Error("pricing_timeout");
  }
  clearTimeout(timer);

  if (!res.ok) {
    const status = res.status;
    if (status >= 400 && status < 500) {
      throw new AbortError(`pricing_client_error:${status}`);
    }
    throw new Error(`pricing_upstream_error:${status}`);
  }

  const json = (await res.json()) as number[];
  const num = json[0];

  // Simulate latency proportional to the random number (0-150ms)
  await new Promise((r) => setTimeout(r, (num / 100) * 150));

  if (num < config.pricing.failureThreshold) {
    throw new Error(`pricing_flaky_failure:${num}`);
  }

  return {
    markup: config.pricing.markup,
    taxRate: config.pricing.taxRate,
  };
}

export async function computeFinalPrice(baseCost: number): Promise<number> {
  const { minRetryDelay, maxRetryDelay, retries } = config.pricing;

  const pricing = await pRetry(fetchPricing, {
    retries: retries - 1,
    onFailedAttempt: (error) => {
      console.warn(
        `Pricing attempt ${error.attemptNumber} failed: ${error.message}. ` +
          `Retries left: ${error.retriesLeft}`
      );
    },
    randomize: true,
    minTimeout: minRetryDelay,
    maxTimeout: maxRetryDelay,
    factor: 2,
  });

  const finalPrice = baseCost * pricing.markup * (1 + pricing.taxRate);
  return Math.round(finalPrice * 100) / 100;
}
