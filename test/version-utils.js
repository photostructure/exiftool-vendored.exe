const assert = require("node:assert/strict");
const {
  fetchWithRetry,
  getLatestExifToolVersion,
} = require("../lib/version-utils");

describe("ExifTool version lookup", () => {
  it("keeps retry and fallback diagnostics out of captured stdout", async () => {
    const stdout = [];
    const stderr = [];
    const originalLog = console.log;
    const originalError = console.error;
    console.log = (...args) => stdout.push(args);
    console.error = (...args) => stderr.push(args);

    try {
      const version = await getLatestExifToolVersion({
        fetchImpl: async (url) => {
          if (url.includes("api.github.com")) {
            throw new Error("simulated GitHub failure");
          }
          return {
            ok: true,
            text: async () => `
              <rss><channel><item>
                <title>ExifTool 13.60 is now available</title>
              </item></channel></rss>
            `,
          };
        },
        retryDelayMs: 0,
        timeoutMs: 50,
      });

      assert.strictEqual(version, "13.60");
      assert.deepStrictEqual(stdout, []);
      assert(stderr.length > 0);
    } finally {
      console.log = originalLog;
      console.error = originalError;
    }
  });
});

describe("fetchWithRetry", () => {
  it("rejects an HTTP error response instead of returning its body", async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      await assert.rejects(
        fetchWithRetry(
          "https://example.com/exiftool-13.69_64.zip",
          {},
          {
            fetchImpl: async () => ({
              ok: false,
              status: 404,
              statusText: "Not Found",
            }),
            retryDelayMs: 0,
          },
        ),
        /HTTP 404 Not Found.*exiftool-13\.69_64\.zip/,
      );
    } finally {
      console.error = originalError;
    }
  });
});
