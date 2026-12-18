/**
 * Node preload for the HelpTab backend (TEST ENVIRONMENTS ONLY).
 * Redirects fetch() calls for https://api.razorpay.com to the local Razorpay mock.
 * Usage: NODE_OPTIONS='--require "<abs path>/preload.cjs"' nest start
 * Does not modify any backend source file.
 */
const target = process.env.RAZORPAY_MOCK_URL || 'http://localhost:4010';
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url && url.startsWith('https://api.razorpay.com')) {
    return realFetch(url.replace('https://api.razorpay.com', target), init);
  }
  return realFetch(input, init);
};
console.log(`[razorpay-mock preload] api.razorpay.com -> ${target}`);
