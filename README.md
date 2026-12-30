![Sports Feed Cursor Sync, Orbistats developer examples](assets/banner.svg)

# Sports Feed Cursor Synchronization Examples

[About](#about) · [How it works](#how-synchronization-works) · [Run](#running-the-examples) · [Consistency](#consistency-and-recovery) · [Resources](#resources)

## About
Examples for keeping a local copy of sports data in step with the [Orbistats Sports Data API](https://orbistats.com/api/sports-data-api.html): initial sync, incremental updates, duplicate protection and recovery. These are educational samples, not an official SDK.

## What is cursor synchronization?
Each response carries a `cursor`, a bookmark in the feed. Send it back as `since` to receive only what came after it.

## Architecture
```mermaid
sequenceDiagram
  participant C as Your client
  participant O as Orbistats feed
  participant S as Local state
  C->>S: Load cursor (0 on first run)
  loop Sync
    C->>O: GET /api/customer/provider-data?since=cursor
    O-->>C: messages + new cursor
    C->>C: Drop duplicate and stale messages
    C->>S: Save records and cursor together
  end
```

## How synchronization works
1. **Initial sync:** start at `since=0` and keep paging while a full page of 1000 arrives.
2. **Incremental updates:** poll every 5 seconds from the saved cursor.
3. **Duplicates and ordering:** a record is replaced only by a higher `version` (or message `id`).
4. **Recovery:** after a restart, continue from the saved cursor. Errors back off (JavaScript and Python).

## Running the examples
Authentication uses the `X-Customer-Key` header. Export the variables in `.env.example`, using a key from [request access](https://orbistats.com/request-access.html).

| Language | Command | Without a key | Status |
| --- | --- | --- | --- |
| JavaScript (Node 18+) | `node javascript/sync.js` | Demo | Unit and demo run |
| Python 3.8+ | `python python/sync.py` | Demo | Demo run |
| C# (.NET 8) | `dotnet run --project dotnet` | Needs key | Not yet compiled or tested |

None has been run against the live feed. Test with `node --test`. Run one client per `state.json`.

## Consistency and recovery
- Data and cursor live in one file, replaced by rename, so the cursor does not get ahead of the data.
- In production, commit both in one database transaction.
- How much history the feed keeps after a long outage is not verified here. Confirm it, and plan a full resync.
- For push delivery, see the [WebSocket Sports Data API](https://orbistats.com/api/websocket-api.html).

## Troubleshooting
| Symptom | Check |
| --- | --- |
| 401 or 403 | Key, header name and plan access |
| No new messages | Whether matches on your plan are live |
| State file will not parse | Delete `state.json` to resync |

## Security
Keep the key on a server, never in browser code or Git.

## Resources
- [Orbistats API Documentation](https://docs.orbistats.com/) · [API reference](https://docs.orbistats.com/api-reference/live-scores.html)
- [Live Sports Scores API](https://orbistats.com/api/live-scores-api.html) · [Sports Odds API](https://orbistats.com/api/odds-api.html)
- [Pricing](https://orbistats.com/pricing.html)

## Contributing and license
Open an issue before large changes. Code is MIT; sample data is synthetic. Feed data follows [Orbistats data licensing](https://orbistats.com/data-licensing.html).
