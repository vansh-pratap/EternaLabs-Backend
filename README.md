# Real-Time Token Data Aggregator

This project is a high-performance, real-time data pipeline for aggregating token and pair data from multiple decentralized exchanges (DEXs) like DexScreener and GeckoTerminal. It's built with Node.js, TypeScript, Redis, and WebSockets.

**Public URL:** `https://token-aggregrator.onrender.com/`
**Live Demo URL:** `https://youtu.be/9mPCwtwXwyk`

* **API Endpoint:** `GET /api/tokens`
* **Health Check:** `GET /health`

---

## 🚀 Key Features

* **Multi-Source Aggregation:** Fetches data from DexScreener and GeckoTerminal.
* **Intelligent Caching:** Uses Redis with a background-refresh (cron job) strategy for sub-second API response times.
* **Real-Time Updates:** Pushes live data changes (diffs) to clients via WebSockets.
* **Robust API:** Provides a paginated, filterable, and sortable REST endpoint for all aggregated data.
* **Production-Ready:** Built with TypeScript, includes a full test suite (Jest), and is ready for deployment.

---

## 🏛️ Design Decisions

This project's architecture was designed for performance, reliability, and real-time responsiveness.



### 1. Decoupled Data Fetching (node-cron)

Instead of fetching data when a user hits the API (a "pull" model), a `node-cron` job runs every 25 seconds in the background.

* **Why?** This ensures that the user's API request (`GET /api/tokens`) is *always* just a fast read from the Redis cache. It never has to wait for a slow, multi-second network fetch. This also prevents "dog-piling," where multiple simultaneous API requests would all try to fetch the same data at once.

### 2. Caching & Refresh Strategy

The core of the app is its cache-aside logic.

* **Cron Job (Writer):** Runs every **25 seconds**. It fetches data from all sources, merges it, and writes the *full* dataset to a Redis key (`tokens:all`) with a **30-second TTL**.
* **API (Reader):** The `GET /api/tokens` endpoint *only* reads from the `tokens:all` Redis key.
* **Why?** This "writer/reader" separation guarantees that data is always fresh (refreshed 5 seconds before it expires) and that the API is incredibly fast.

### 3. Merge & De-duplication Logic (Map)

Data from DexScreener and GeckoTerminal is merged using a JavaScript `Map`.

* **Why?** Using `Map<string, TokenData>` with the `tokenAddress` as the key provides automatic, O(1) de-duplication. As we iterate through all fetched tokens, `map.set(token.tokenAddress, token)` simply overwrites any existing entry for that token. This is the simplest and most efficient way to ensure the final list has only one entry per token.

---

## API Documentation

### `GET /api/tokens`

Retrieves a paginated and sorted list of all aggregated tokens.

**Query Parameters:**

| Parameter | Description | Options | Default |
| :--- | :--- | :--- | :--- |
| `limit` | The number of tokens to return per page. (Max 100) | `Number` | `20` |
| `sortBy` | The field to sort the tokens by. | `volumeSol` <br/> `marketCapSol` <br/> `price1hrChange` <br/> `transactionCount` | `volumeSol` |
| `cursor` | The `tokenAddress` of the last item from the previous page. Used for pagination. | `String` | `null` |

**Success Response (200 OK):**

```json
{
  "data": [
    {
      "tokenAddress": "PIPE1111...",
      "tokenName": "PIPE",
      "tokenTicker": "PIPE",
      "priceSol": 0.000004414,
      "marketCapSol": 2.997,
      "volumeSol": 8.98,
      "liquiditySol": 149.35,
      "transactionCount": 2205,
      "price1hrChange": 120.61,
      "protocol": "raydium",
      "lastUpdated": 1678886400,
      "source": "dexscreener"
    },
    ...
  ],
  "nextCursor": "A1b2c3d4..."
}
